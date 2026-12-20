// Correos de nómina de ejemplo para los videos de «Correos enviados»: el colegio demo de dev no
// tiene ninguno. Solo responde en el navegador de grabación; la base no se toca. Todo es inventado.

const PEOPLE = [
  ["ANDREA SOFIA MEDINA ROJAS", "teacher"], ["CARLOS EDUARDO RIVAS PEREZ", "teacher"],
  ["LUCIA VALENTINA SALAZAR MORA", "admin"], ["PEDRO JOSE CAMPOS LUGO", "worker"],
  ["MARIANA ISABEL TORRES GIL", "teacher"], ["JAVIER ANTONIO FARIAS LEON", "admin"],
  ["DISTRIBUIDORA ARAGUA, C.A.", "supplier"], ["ELENA PATRICIA BELLO RUIZ", "teacher"],
  ["SERGIO MANUEL OCHOA VERA", "worker"], ["PAPELERIA EL ESTUDIANTE, C.A.", "supplier"],
];
const mail = (name) => `${name.split(/[\s,]+/)[0].toLowerCase()}.${name.split(/[\s,]+/).at(-2)?.toLowerCase() ?? "x"}@correo.com`;

function buildRows() {
  const rows = [];
  let n = 0;
  const add = (day, hour, kind, status, person, extra = {}) => {
    const [name, category] = person ?? [null, null];
    const id = `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
    const recipients = status === "skipped" ? [] : [person ? mail(name) : "direccion@colegiodemo.com"];
    const subject =
      kind === "payment_receipt" ? `Recibo de pago - ${day <= 15 ? "1ra" : "2da"} quincena ${day <= 15 ? "diciembre" : "noviembre"} 2026`
      : kind === "withholding_voucher" ? `Comprobante de retencion ${extra.voucher}`
      : "Reporte mensual de nomina - Noviembre 2026";
    rows.push({
      id,
      created_at: new Date(Date.UTC(2026, 11, day, hour + 4, 12 + n, 0)).toISOString(),
      kind, status,
      error: status === "failed" ? "El servidor de correo rechazó el mensaje (buzón lleno)." : status === "skipped" ? "El beneficiario no tiene correo registrado." : null,
      recipients, bcc: kind === "monthly_report" ? [] : ["administracion@colegiodemo.com"],
      sender: "U. E. Colegio Demo <notificaciones@satescolar.com>",
      subject,
      attachments: kind === "monthly_report" ? [] : [{ filename: kind === "payment_receipt" ? "recibo-de-pago.pdf" : `comprobante-${extra.voucher}.pdf`, content_type: "application/pdf", size_bytes: 48213 + n * 731 }],
      beneficiary_id: null, beneficiary_name: name, beneficiary_category: category,
      payment_id: null, withholding_id: null,
      reference: kind === "withholding_voucher" ? extra.voucher : kind === "monthly_report" ? "2026-11" : (day <= 15 ? "1ra quincena diciembre 2026" : "2da quincena noviembre 2026"),
      sent_by: null, sent_by_name: kind === "monthly_report" ? null : "ADMINISTRACION",
      trigger: kind === "monthly_report" ? "cron" : "manual",
      duration_ms: 900 + n * 37,
      metadata: kind === "payment_receipt" ? { neto: "195.446,35 VES" } : kind === "withholding_voucher" ? { impuesto: "IVA", retenido: "2.404.608,53 VES" } : { pagos: 26 },
      html_body: `<div style="font-family:sans-serif"><p>Buen día${name ? `, ${name}` : ""}:</p><p>${kind === "monthly_report" ? "Le enviamos el resumen de la nómina de noviembre." : "Le enviamos adjunto su " + (kind === "payment_receipt" ? "recibo de pago" : "comprobante de retención") + "."}</p><p>Saludos,<br>U. E. Colegio Demo</p></div>`,
    });
  };
  add(1, 9, "monthly_report", "sent", null);
  PEOPLE.slice(0, 6).forEach((p, i) => add(16, 8 + i, "payment_receipt", i === 3 ? "skipped" : "sent", p));
  add(16, 15, "withholding_voucher", "sent", PEOPLE[6], { voucher: "20261200000005" });
  add(17, 10, "payment_receipt", "failed", PEOPLE[7]);
  add(18, 11, "payment_receipt", "sent", PEOPLE[7]);
  add(18, 12, "payment_receipt", "sent", PEOPLE[8]);
  add(19, 9, "withholding_voucher", "sent", PEOPLE[9], { voucher: "20261200000006" });
  rows.forEach((r) => { r.search_text = [r.beneficiary_name, ...r.recipients, r.subject, r.reference].join(" ").toLowerCase(); });
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Responde las consultas a payroll_email_log con los correos de ejemplo (filtros básicos incluidos). */
export async function fakeEmailLog(context, { ref }) {
  const all = buildRows();
  await context.route(`https://${ref}.supabase.co/rest/v1/payroll_email_log**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    let rows = all;
    for (const [k, raw] of url.searchParams) {
      const [op, ...rest] = raw.split(".");
      const val = rest.join(".");
      if (["kind", "status", "beneficiary_category", "trigger", "id"].includes(k) && op === "eq") rows = rows.filter((r) => r[k] === val);
      if (k === "search_text" && op === "ilike") { const t = val.replace(/[%*]/g, "").toLowerCase(); rows = rows.filter((r) => r.search_text.includes(t)); }
      if (k === "created_at" && op === "gte") rows = rows.filter((r) => r.created_at >= val);
      if (k === "created_at" && op === "lt") rows = rows.filter((r) => r.created_at < val);
    }
    const total = rows.length;
    const offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = Number(url.searchParams.get("limit") ?? 1000);
    rows = rows.slice(offset, offset + limit);
    const cols = (url.searchParams.get("select") ?? "*").split(",").map((c) => c.trim());
    const pick = (r) => (cols.includes("*") ? r : Object.fromEntries(cols.map((c) => [c, r[c]])));
    const single = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const body = single ? pick(rows[0] ?? {}) : rows.map(pick);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*", "content-range": total ? `${offset}-${offset + rows.length - 1}/${total}` : `*/${total}`, "access-control-expose-headers": "content-range" },
      body: JSON.stringify(body),
    });
  });
}
