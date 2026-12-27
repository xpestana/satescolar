import { callRpc } from "@/lib/rpc";

export interface NewStudent {
  id: string;
  schoolId: string;
  familyId: string;
  documentId: string | null;
  photoUrl: string | null;
  formData: Record<string, unknown>;
}

/** Saves a student together with the link to the school: both, or nothing at all. */
export async function createStudent(student: NewStudent): Promise<void> {
  const { error } = await callRpc<string>("create_student", {
    _id: student.id,
    _school_id: student.schoolId,
    _family_id: student.familyId,
    _document_id: student.documentId,
    _photo_url: student.photoUrl,
    _form_data: student.formData,
  });
  if (error) throw error;
}
