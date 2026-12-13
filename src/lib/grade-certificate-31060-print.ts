import {
  type CertificateGradeRow,
  type CertificateInnovation,
  type GradeCertificateDocument,
  type GradeCertificateSchoolConfig,
  MAX_CERTIFICATE_INSTITUTIONS,
  institutionNumber,
  toCertificateText,
} from "@/lib/grade-certificate";
import { type CertificateStudentIdentity, formatCertificateDate } from "@/lib/grade-certificate-identity";
import { gradeInWords } from "@/lib/grade-in-words";
import { PLANILLA_EMPTY, orPlanillaEmpty } from "@/lib/resumen-final-text";

/**
 * Formato 31060 (con mención). Everything its Certificación de Calificaciones prints, already
 * resolved to text: empty cells carry their asterisks, a year without grades carries the default
 * áreas, grades are in words. The .docx builder (`grade-certificate-31060-docx.ts`) only lays this
 * out. It shares the data of the certificate with the 31059 but none of its print code: a change
 * here does not touch the 31059.
 */

export const CERTIFICATE_31060_DEFAULT_TITLE = "CERTIFICACIÓN DE CALIFICACIONES EMGCT";
export const CERTIFICATE_31060_DEFAULT_PLAN_NAME = "EDUCACIÓN MEDIA GENERAL MENCIÓN CIENCIA Y TECNOLOGÍA";
export const CERTIFICATE_31060_PLAN_CODE = "31060";

/** Áreas de formación of the componente general shown for a year with no grades, in the order of the form. */
export const CERTIFICATE_31060_DEFAULT_SUBJECTS = [
  "LENGUA Y LITERATURA",
  "IDIOMAS",
  "MATEMÁTICA",
  "EDUCACIÓN FÍSICA",
  "BIOLOGÍA, AMBIENTE Y TECNOLOGÍA",
  "FÍSICA",
  "QUÍMICA",
  "GEOGRAFÍA, HISTORIA Y SOBERANÍA NACIONAL",
] as const;

/** Fillers of the official form for what was not captured, by the width of each box. */
export const CERTIFICATE_31060_EMPTY = {
  institution: "********",
  literal: "**********",
  cell: PLANILLA_EMPTY.nota,
} as const;

const YEAR_TITLES = ["PRIMER AÑO", "SEGUNDO AÑO", "TERCER AÑO", "CUARTO AÑO", "QUINTO AÑO"] as const;

export interface Print31060Institution {
  number: number;
  name: string;
  locality: string;
  federalEntity: string;
}

export interface Print31060GradeRow {
  subjectName: string;
  grade: string;
  gradeInWords: string;
  evaluationType: string;
  month: string;
  year: string;
  /** N° of the institution where the área was studied. */
  institution: string;
}

export interface Print31060Year {
  title: string;
  rows: Print31060GradeRow[];
}

/** Innovación Tecnológica y Productiva of one year (componente de formación científica, tecnológica y productiva). */
export interface Print31060Innovation {
  yearLabel: string;
  grade: string;
  gradeInWords: string;
  evaluationType: string;
  month: string;
  year: string;
  institution: string;
}

export interface Certificate31060PrintModel {
  title: string;
  planName: string;
  planCode: string;
  /** "MÉRIDA, 10 DE OCTUBRE 2026". */
  issueLine: string;
  school: {
    code: string;
    name: string;
    address: string;
    phone: string;
    municipality: string;
    federalEntity: string;
    /** Zona Educativa of Planillas → Datos comunes ("N° 14"). */
    educationZone: string;
  };
  student: CertificateStudentIdentity;
  /** Always five rows; the ones not captured carry asterisks. */
  institutions: Print31060Institution[];
  /** Always the five years of the componente general. */
  years: Print31060Year[];
  /** Always the five years. */
  innovation: Print31060Innovation[];
  /** Orientación Vocacional: literal per year (the same literal the 31059 prints as Orientación y Convivencia). */
  vocationalGuidance: Array<{ yearLabel: string; literal: string }>;
  observations: string[];
  director: { name: string; documentId: string };
  /** Director(a) of the Zona Educativa: section VIII. */
  zoneDirector: { name: string; documentId: string };
  fileName: string;
}

/** The fields of Planillas → Datos comunes the 31060 prints. */
export interface Certificate31060SchoolHeader {
  codigo_plantel?: string;
  nombre_plantel?: string;
  direccion_plantel?: string;
  telefono_plantel?: string;
  municipio_plantel?: string;
  entidad_federal?: string;
  zona_educativa?: string;
  director?: string;
  cedula_director?: string;
}

export interface Certificate31060PrintSource {
  document: GradeCertificateDocument;
  identity: CertificateStudentIdentity;
  schoolHeader: Certificate31060SchoolHeader;
  schoolConfig: GradeCertificateSchoolConfig;
  /** ISO date used when the certificate has no fecha de expedición. */
  today: string;
}

const EMPTY = CERTIFICATE_31060_EMPTY.cell;

function hasGradeData(row: CertificateGradeRow): boolean {
  return [row.subjectName, row.grade, row.evaluationType, row.month, row.year].some((v) => v.trim() !== "");
}

function institutionText(document: GradeCertificateDocument, institutionId: string | null): string {
  const number = institutionNumber(document.institutions, institutionId);
  return number ? String(number) : EMPTY;
}

function printGradeRow(row: CertificateGradeRow, document: GradeCertificateDocument): Print31060GradeRow {
  return {
    subjectName: toCertificateText(row.subjectName),
    grade: orPlanillaEmpty(row.grade, EMPTY),
    gradeInWords: orPlanillaEmpty(gradeInWords(row.grade), EMPTY),
    evaluationType: orPlanillaEmpty(row.evaluationType, EMPTY),
    month: orPlanillaEmpty(row.month, EMPTY),
    year: orPlanillaEmpty(row.year, EMPTY),
    institution: institutionText(document, row.institutionId),
  };
}

function emptyGradeRow(subjectName: string): Print31060GradeRow {
  return { subjectName, grade: EMPTY, gradeInWords: EMPTY, evaluationType: EMPTY, month: EMPTY, year: EMPTY, institution: EMPTY };
}

function printInnovation(
  yearLevel: number,
  innovation: CertificateInnovation,
  document: GradeCertificateDocument,
): Print31060Innovation {
  return {
    yearLabel: `${yearLevel}°`,
    grade: orPlanillaEmpty(innovation.grade, EMPTY),
    gradeInWords: orPlanillaEmpty(gradeInWords(innovation.grade), EMPTY),
    evaluationType: orPlanillaEmpty(innovation.evaluationType, EMPTY),
    month: orPlanillaEmpty(innovation.month, EMPTY),
    year: orPlanillaEmpty(innovation.year, EMPTY),
    institution: institutionText(document, innovation.institutionId),
  };
}

/** "Corina de los Ángeles" → "CORINA_DE_LOS_ANGELES": safe for a file name. */
function fileNamePart(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();
}

export function buildCertificate31060PrintModel(source: Certificate31060PrintSource): Certificate31060PrintModel {
  const { document, identity, schoolHeader, schoolConfig } = source;
  const federalEntity = toCertificateText(schoolHeader.entidad_federal);
  const issuePlace = toCertificateText(schoolConfig.issue_place) || federalEntity;
  const issueDate = formatCertificateDate(document.issueDate) || formatCertificateDate(source.today);

  const institutions: Print31060Institution[] = Array.from({ length: MAX_CERTIFICATE_INSTITUTIONS }, (_, index) => {
    const institution = document.institutions[index];
    return {
      number: index + 1,
      name: orPlanillaEmpty(toCertificateText(institution?.name), CERTIFICATE_31060_EMPTY.institution),
      locality: orPlanillaEmpty(toCertificateText(institution?.locality), CERTIFICATE_31060_EMPTY.institution),
      federalEntity: orPlanillaEmpty(toCertificateText(institution?.federalEntity), CERTIFICATE_31060_EMPTY.institution),
    };
  });

  const years: Print31060Year[] = document.yearRecords.map((year) => {
    const captured = year.grades.filter(hasGradeData);
    return {
      title: YEAR_TITLES[year.yearLevel - 1],
      rows: captured.length > 0
        ? captured.map((row) => printGradeRow(row, document))
        : CERTIFICATE_31060_DEFAULT_SUBJECTS.map(emptyGradeRow),
    };
  });

  const fileName = [
    "Certificacion_de_Notas",
    CERTIFICATE_31060_PLAN_CODE,
    fileNamePart(identity.lastNames),
    fileNamePart(identity.firstNames),
    fileNamePart(identity.documentId),
  ]
    .filter(Boolean)
    .join("_");

  return {
    title: toCertificateText(schoolConfig.title_31060) || CERTIFICATE_31060_DEFAULT_TITLE,
    planName: toCertificateText(schoolConfig.plan_name_31060) || CERTIFICATE_31060_DEFAULT_PLAN_NAME,
    planCode: CERTIFICATE_31060_PLAN_CODE,
    issueLine: [issuePlace, issueDate].filter(Boolean).join(", "),
    school: {
      code: toCertificateText(schoolHeader.codigo_plantel),
      name: toCertificateText(schoolHeader.nombre_plantel),
      address: toCertificateText(schoolHeader.direccion_plantel),
      phone: String(schoolHeader.telefono_plantel ?? "").trim(),
      municipality: toCertificateText(schoolHeader.municipio_plantel),
      federalEntity,
      educationZone: toCertificateText(schoolHeader.zona_educativa),
    },
    student: identity,
    institutions,
    years,
    innovation: document.yearRecords.map((year) => printInnovation(year.yearLevel, year.innovation, document)),
    vocationalGuidance: document.yearRecords.map((year) => ({
      yearLabel: `${year.yearLevel}°`,
      literal: orPlanillaEmpty(year.orientationLiteral, CERTIFICATE_31060_EMPTY.literal),
    })),
    observations: document.observations.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    director: {
      name: toCertificateText(schoolHeader.director),
      documentId: String(schoolHeader.cedula_director ?? "").trim().toUpperCase(),
    },
    zoneDirector: {
      name: toCertificateText(schoolConfig.cdcee_director_name),
      documentId: schoolConfig.cdcee_director_document.trim().toUpperCase(),
    },
    fileName: `${fileName}.docx`,
  };
}
