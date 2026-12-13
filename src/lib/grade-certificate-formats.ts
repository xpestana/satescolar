import type { CertificateFormat } from "@/lib/grade-certificate";
import {
  CERTIFICATE_31059_DEFAULT_PLAN_NAME,
  CERTIFICATE_31059_DEFAULT_SUBJECTS,
  CERTIFICATE_31059_DEFAULT_TITLE,
} from "@/lib/grade-certificate-31059-print";
import {
  CERTIFICATE_31060_DEFAULT_PLAN_NAME,
  CERTIFICATE_31060_DEFAULT_SUBJECTS,
  CERTIFICATE_31060_DEFAULT_TITLE,
} from "@/lib/grade-certificate-31060-print";

/** What the screen needs to know of each format; the printing lives in each format's own files. */
export interface CertificateFormatInfo {
  code: CertificateFormat;
  label: string;
  defaultTitle: string;
  defaultPlanName: string;
  /** Áreas shown for a year with no grades. */
  defaultSubjects: readonly string[];
}

export const CERTIFICATE_FORMAT_INFO: Record<CertificateFormat, CertificateFormatInfo> = {
  "31059": {
    code: "31059",
    label: "Sin mención",
    defaultTitle: CERTIFICATE_31059_DEFAULT_TITLE,
    defaultPlanName: CERTIFICATE_31059_DEFAULT_PLAN_NAME,
    defaultSubjects: CERTIFICATE_31059_DEFAULT_SUBJECTS,
  },
  "31060": {
    code: "31060",
    label: "Con mención",
    defaultTitle: CERTIFICATE_31060_DEFAULT_TITLE,
    defaultPlanName: CERTIFICATE_31060_DEFAULT_PLAN_NAME,
    defaultSubjects: CERTIFICATE_31060_DEFAULT_SUBJECTS,
  },
};
