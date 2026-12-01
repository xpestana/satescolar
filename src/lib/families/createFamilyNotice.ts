export interface CreateFamilyResult {
  message: string;
  existing_user?: boolean;
  email_sent?: boolean;
  email_skipped?: boolean;
}

export interface CreateFamilyNotice {
  title: string;
  description: string;
  duration: number;
}

const SHORT_MS = 10_000;
/** Long enough to copy the temporary password shown in the message. */
const LONG_MS = 30_000;

/** Toast shown after `create-family` answers successfully. */
export function createFamilyNotice(result: CreateFamilyResult): CreateFamilyNotice {
  if (result.existing_user) {
    return { title: "Familia creada", description: result.message, duration: SHORT_MS };
  }
  if (result.email_skipped) {
    return { title: "Familia creada sin correo", description: result.message, duration: LONG_MS };
  }
  if (result.email_sent === false) {
    return { title: "Familia creada, correo no enviado", description: result.message, duration: LONG_MS };
  }
  return { title: "Familia creada", description: result.message, duration: SHORT_MS };
}
