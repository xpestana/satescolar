import { beforeEach, describe, expect, it, vi } from "vitest";
import { callRpc } from "@/lib/rpc";
import { createStudent } from "./createStudent";

vi.mock("@/lib/rpc", () => ({ callRpc: vi.fn() }));

const student = {
  id: "s1",
  schoolId: "school",
  familyId: "family",
  documentId: "V-1",
  photoUrl: null,
  formData: { primer_nombre: "Ana" },
};

describe("createStudent", () => {
  beforeEach(() => vi.mocked(callRpc).mockReset());

  it("saves the student and the school link in one call", async () => {
    vi.mocked(callRpc).mockResolvedValue({ data: "s1", error: null } as never);
    await createStudent(student);
    expect(callRpc).toHaveBeenCalledTimes(1);
    expect(callRpc).toHaveBeenCalledWith("create_student", {
      _id: "s1",
      _school_id: "school",
      _family_id: "family",
      _document_id: "V-1",
      _photo_url: null,
      _form_data: { primer_nombre: "Ana" },
    });
  });

  it("throws what the database answers, so the form shows it", async () => {
    vi.mocked(callRpc).mockResolvedValue({ data: null, error: new Error("La familia no pertenece") } as never);
    await expect(createStudent(student)).rejects.toThrow("La familia no pertenece");
  });
});
