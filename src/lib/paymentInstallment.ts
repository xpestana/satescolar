// Montos por cuota en los modales de pago (registrar, por familia y editar) y el reparto de un pago
// menor que lo seleccionado como abono (docs/desc/12-pagos.md, "Abonos").

/**
 * Lo que queda en el campo «Monto a pagar» mientras se escribe: el texto tal cual (para no mover el
 * cursor ni pegar decimales en cada tecla), salvo que pase el pendiente de la cuota o sea negativo.
 */
export function typedConceptAmount(raw: string, max: number): string {
  if (raw.trim() === "") return "";
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n > max) return Math.max(0, max).toFixed(2);
  return raw;
}

/** Al salir del campo: número con 2 decimales entre 0 y el pendiente. */
export function settledConceptAmount(raw: string, max: number): string {
  const n = parseFloat(raw);
  const safe = Number.isFinite(n) ? n : 0;
  return Math.min(Math.max(safe, 0), Math.max(0, max)).toFixed(2);
}

export interface InstallmentConcept {
  id: string;
  /** Monto a pagar elegido hoy para la cuota (VES). */
  amount: number;
  /** Cuota con descuento: su monto no se toca (el descuento la cierra completa). */
  locked: boolean;
}

export type InstallmentResult =
  | { ok: true; amounts: Record<string, string>; partialId: string | null; removed: string[]; reason?: undefined }
  | { ok: false; reason: string; amounts?: undefined };

const CENT = 0.005;

/**
 * Reparte lo pagado entre las cuotas seleccionadas para registrarlo como abono: las cuotas con
 * descuento se pagan completas, las demás se cubren en orden y la última que alcance queda parcial.
 * Las que no reciben nada salen de la selección (no se guarda un renglón en cero). `targetId`
 * elige qué cuota recibe el abono: se cubre de última.
 */
export function distributeAsInstallment(
  concepts: InstallmentConcept[],
  paid: number,
  targetId?: string | null,
): InstallmentResult {
  const total = concepts.reduce((s, c) => s + c.amount, 0);
  if (!(paid > 0)) return { ok: false, reason: "Escriba primero el monto pagado en las formas de pago." };
  if (paid >= total - CENT) return { ok: false, reason: "El monto pagado ya cubre las cuotas seleccionadas." };

  const locked = concepts.filter((c) => c.locked);
  const open = concepts.filter((c) => !c.locked);
  const lockedTotal = locked.reduce((s, c) => s + c.amount, 0);
  let budget = paid - lockedTotal;
  if (open.length === 0 || budget <= CENT) {
    return {
      ok: false,
      reason: "Lo pagado no alcanza para las cuotas con descuento. Quite el descuento o desmarque alguna cuota.",
    };
  }

  const order = targetId && open.some((c) => c.id === targetId)
    ? [...open.filter((c) => c.id !== targetId), open.find((c) => c.id === targetId)!]
    : open;

  const amounts: Record<string, string> = {};
  for (const c of locked) amounts[c.id] = c.amount.toFixed(2);
  const removed: string[] = [];
  let partialId: string | null = null;
  for (const c of order) {
    if (budget <= CENT) {
      removed.push(c.id);
      continue;
    }
    const give = Math.min(c.amount, budget);
    amounts[c.id] = give.toFixed(2);
    if (give < c.amount - CENT) partialId = c.id;
    budget -= give;
  }
  return { ok: true, amounts, partialId, removed };
}
