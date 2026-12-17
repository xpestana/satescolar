import { describe, expect, it } from "vitest";
import { receiptEmailNotice } from "./receiptEmailNotice";

describe("receiptEmailNotice", () => {
  it("lists who received the receipt", () => {
    const notice = receiptEmailNotice({ status: "sent", recipients: ["a@x.com", "b@x.com"] });
    expect(notice.title).toBe("Recibo enviado por correo");
    expect(notice.description).toBe("Se envió a a@x.com, b@x.com.");
    expect(notice.variant).toBeUndefined();
  });

  it("explains a family without email", () => {
    const notice = receiptEmailNotice({ status: "no-email" });
    expect(notice.variant).toBe("destructive");
    expect(notice.description).toContain("no tiene correo");
  });

  it("shows the server's message on failure", () => {
    const notice = receiptEmailNotice({ status: "error", message: "SMTP caído" });
    expect(notice.description).toBe("SMTP caído. Puede reenviarlo desde el Reporte de Pagos.");
  });
});
