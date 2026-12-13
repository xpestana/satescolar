import type { CertificateFormat, GradeCertificateDocument, GradeCertificateSchoolConfig } from "@/lib/grade-certificate";
import { generateGradeCertificate31059Docx } from "@/lib/grade-certificate-31059-docx";
import { buildCertificate31059PrintModel } from "@/lib/grade-certificate-31059-print";
import { generateGradeCertificate31060Docx } from "@/lib/grade-certificate-31060-docx";
import { buildCertificate31060PrintModel } from "@/lib/grade-certificate-31060-print";
import type { CertificateStudentIdentity } from "@/lib/grade-certificate-identity";
import type { SchoolHeader } from "@/hooks/usePlanillasConfig";

export interface GradeCertificateDocxSource {
  document: GradeCertificateDocument;
  identity: CertificateStudentIdentity;
  schoolHeader: SchoolHeader;
  schoolConfig: GradeCertificateSchoolConfig;
  /** ISO date used when the certificate has no fecha de expedición. */
  today: string;
}

/**
 * Generates the Word of the chosen format. Like the Resumen Final, each format has its own print
 * model and builder; this only picks one.
 */
export async function generateGradeCertificateDocx(
  format: CertificateFormat,
  source: GradeCertificateDocxSource,
): Promise<{ blob: Blob; fileName: string }> {
  if (format === "31060") {
    const model = buildCertificate31060PrintModel(source);
    return { blob: await generateGradeCertificate31060Docx(model), fileName: model.fileName };
  }
  const model = buildCertificate31059PrintModel(source);
  return { blob: await generateGradeCertificate31059Docx(model), fileName: model.fileName };
}
