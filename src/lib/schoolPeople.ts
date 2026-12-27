/** Reading single fields of a person's `form_data`, so the whole form does not travel. */

/** What `fetchAllRows` expects of a page; used to type embedded selects. */
export type PageOf<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export const STUDENT_NAME_FIELDS = ["primer_nombre", "segundo_nombre", "primer_apellido", "segundo_apellido"];

/** PostgREST columns that read single fields of `form_data` instead of the whole form. */
export function formFieldColumns(fields: readonly string[]): string {
  return fields.map((f) => `fd_${f}:form_data->>${f}`).join(", ");
}

/** Puts the columns of `formFieldColumns` back in `form_data`, without the empty ones. */
export function withFormData<T extends object>(
  row: T,
  fields: readonly string[],
): Omit<T, `fd_${string}`> & { form_data: Record<string, unknown> } {
  const rest = { ...row } as Record<string, unknown>;
  const formData: Record<string, unknown> = {};
  for (const field of fields) {
    const value = rest[`fd_${field}`];
    delete rest[`fd_${field}`];
    if (value !== null && value !== undefined) formData[field] = value;
  }
  return { ...rest, form_data: formData } as Omit<T, `fd_${string}`> & { form_data: Record<string, unknown> };
}
