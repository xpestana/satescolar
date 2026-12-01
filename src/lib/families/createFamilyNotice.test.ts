import { describe, expect, it } from "vitest";
import { createFamilyNotice } from "./createFamilyNotice";

describe("createFamilyNotice", () => {
  it("short notice when the welcome email went out", () => {
    const notice = createFamilyNotice({ message: "ok", existing_user: false, email_sent: true });
    expect(notice).toEqual({ title: "Familia creada", description: "ok", duration: 10_000 });
  });

  it("long notice when the school turned the email off", () => {
    const notice = createFamilyNotice({ message: "pwd", email_sent: false, email_skipped: true });
    expect(notice.title).toBe("Familia creada sin correo");
    expect(notice.duration).toBe(30_000);
  });

  it("long notice when the email failed", () => {
    const notice = createFamilyNotice({ message: "err", existing_user: false, email_sent: false });
    expect(notice.title).toBe("Familia creada, correo no enviado");
    expect(notice.duration).toBe(30_000);
  });

  it("short notice for an existing account (no email, keeps its password)", () => {
    const notice = createFamilyNotice({ message: "asociada", existing_user: true, email_sent: false });
    expect(notice.title).toBe("Familia creada");
    expect(notice.duration).toBe(10_000);
  });
});
