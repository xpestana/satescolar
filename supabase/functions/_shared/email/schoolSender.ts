import type { TemplateReader } from "./schoolTemplates.ts";

/**
 * The school's name, to show as the sender of an email sent on its behalf (`fromName`).
 * Undefined when there is no school or it can't be read: the email then goes out as SAT Escolar.
 * Never throws.
 */
export async function schoolSenderName(client: TemplateReader, schoolId: string | null | undefined): Promise<string | undefined> {
  if (!schoolId) return undefined;
  try {
    const { data } = await client.from("schools").select("name").eq("id", schoolId).maybeSingle();
    const name = typeof data?.name === "string" ? data.name.trim() : "";
    return name || undefined;
  } catch {
    return undefined;
  }
}
