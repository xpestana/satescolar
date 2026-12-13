import { describe, expect, it } from "vitest";
import { Packer } from "docx";
import * as XLSX from "xlsx";
import {
  EMPTY_GRADE_CERTIFICATE_SCHOOL_CONFIG,
  addInstitution,
  createGradeRow,
  emptyGradeCertificate,
  updateYearRecord,
} from "./grade-certificate";
import { buildGradeCertificate31060Document, certificate31060DataRowHeight } from "./grade-certificate-31060-docx";
import {
  type Certificate31060PrintSource,
  type Print31060Year,
  buildCertificate31060PrintModel,
} from "./grade-certificate-31060-print";
import type { CertificateStudentIdentity } from "./grade-certificate-identity";

const IDENTITY: CertificateStudentIdentity = {
  documentId: "V33842293",
  lastNames: "MÁRQUEZ SUBERO",
  firstNames: "CORINA DE LOS ÁNGELES",
  birthDate: "18 DE JULIO 2012",
  birthCountry: "VENEZUELA",
  birthState: "MÉRIDA",
  birthMunicipality: "LIBERTADOR",
};

const HEADER = {
  codigo_plantel: "pd15921412",
  nombre_plantel: "Unidad Educativa Colegio Martin Luther King",
  direccion_plantel: "Av 2 Lora",
  telefono_plantel: "",
  municipio_plantel: "Libertador",
  entidad_federal: "Mérida",
  zona_educativa: "N° 14",
  director: "Labrador Barreto Karin Josefina",
  cedula_director: "v-12226032",
};

function source(overrides: Partial<Certificate31060PrintSource> = {}): Certificate31060PrintSource {
  return {
    document: emptyGradeCertificate(),
    identity: IDENTITY,
    schoolHeader: HEADER,
    schoolConfig: EMPTY_GRADE_CERTIFICATE_SCHOOL_CONFIG,
    today: "2026-12-13",
    ...overrides,
  };
}

describe("buildCertificate31060PrintModel", () => {
  it("una certificación vacía sale con las 8 áreas de la 31060 y asteriscos", () => {
    const model = buildCertificate31060PrintModel(source());
    expect(model).toMatchObject({
      title: "CERTIFICACIÓN DE CALIFICACIONES EMGCT",
      planName: "EDUCACIÓN MEDIA GENERAL MENCIÓN CIENCIA Y TECNOLOGÍA",
      planCode: "31060",
      issueLine: "MÉRIDA, 13 DE DICIEMBRE 2026",
    });
    expect(model.years.every((y) => y.rows.length === 8)).toBe(true);
    expect(model.years[0].rows.map((r) => r.subjectName)).toEqual([
      "LENGUA Y LITERATURA", "IDIOMAS", "MATEMÁTICA", "EDUCACIÓN FÍSICA", "BIOLOGÍA, AMBIENTE Y TECNOLOGÍA",
      "FÍSICA", "QUÍMICA", "GEOGRAFÍA, HISTORIA Y SOBERANÍA NACIONAL",
    ]);
    expect(model.innovation[4]).toEqual({
      yearLabel: "5°", grade: "**", gradeInWords: "**", evaluationType: "**", month: "**", year: "**", institution: "**",
    });
    expect(model.vocationalGuidance[0]).toEqual({ yearLabel: "1°", literal: "**********" });
  });

  it("toma la Zona Educativa y el director de Datos comunes; el de la zona, de la certificación", () => {
    const model = buildCertificate31060PrintModel(source({
      schoolConfig: { ...EMPTY_GRADE_CERTIFICATE_SCHOOL_CONFIG, cdcee_director_name: "Ana Pérez", cdcee_director_document: "v 1" },
    }));
    expect(model.school).toMatchObject({ code: "PD15921412", federalEntity: "MÉRIDA", educationZone: "N° 14" });
    expect(model.director).toEqual({ name: "LABRADOR BARRETO KARIN JOSEFINA", documentId: "V-12226032" });
    expect(model.zoneDirector).toEqual({ name: "ANA PÉREZ", documentId: "V 1" });
  });

  it("título y plan propios de la 31060, sin tocar los de la 31059", () => {
    const model = buildCertificate31060PrintModel(source({
      schoolConfig: { ...EMPTY_GRADE_CERTIFICATE_SCHOOL_CONFIG, title_31059: "OTRO", title_31060: "Título 60", plan_name_31060: "Mención agro" },
    }));
    expect(model).toMatchObject({ title: "TÍTULO 60", planName: "MENCIÓN AGRO" });
  });

  it("imprime innovación y orientación del año con su institución", () => {
    let document = addInstitution(emptyGradeCertificate(), { name: "U.E. MLK", locality: "Mérida", federalEntity: "ME", isOwnSchool: true });
    const own = document.institutions[0].id;
    document = updateYearRecord(document, 2, (y) => ({
      ...y,
      grades: [createGradeRow({ subjectName: "Lengua y Literatura", grade: "15", evaluationType: "F", month: "07", year: "2024", institutionId: own })],
      orientationLiteral: "B",
      innovation: { grade: "18", evaluationType: "F", month: "07", year: "2024", institutionId: own, sourceSubjectId: "s-g1" },
    }));
    const model = buildCertificate31060PrintModel(source({ document }));
    expect(model.years[1].rows).toEqual([
      { subjectName: "LENGUA Y LITERATURA", grade: "15", gradeInWords: "QUINCE", evaluationType: "F", month: "07", year: "2024", institution: "1" },
    ]);
    expect(model.innovation[1]).toEqual({
      yearLabel: "2°", grade: "18", gradeInWords: "DIECIOCHO", evaluationType: "F", month: "07", year: "2024", institution: "1",
    });
    expect(model.vocationalGuidance[1].literal).toBe("B");
    expect(model.fileName).toBe("Certificacion_de_Notas_31060_MARQUEZ_SUBERO_CORINA_DE_LOS_ANGELES_V33842293.docx");
  });
});

const yearsWith = (...counts: number[]): Print31060Year[] =>
  counts.map((count, index) => ({
    title: `AÑO ${index + 1}`,
    rows: Array.from({ length: count }, () => ({
      subjectName: "ÁREA", grade: "**", gradeInWords: "**", evaluationType: "**", month: "**", year: "**", institution: "**",
    })),
  }));

describe("certificate31060DataRowHeight", () => {
  it("con las 8 áreas del formato achica las filas para que quepa en una hoja", () => {
    const eight = certificate31060DataRowHeight(yearsWith(8, 8, 8, 8, 8));
    expect(eight).toBeLessThan(373);
    expect(eight).toBeGreaterThan(236);
    expect(certificate31060DataRowHeight(yearsWith(6, 6, 6, 6, 6))).toBe(373);
    expect(certificate31060DataRowHeight(yearsWith(20, 20, 20, 20, 20))).toBe(236);
  });
});

describe("buildGradeCertificate31060Document", () => {
  it("genera un .docx con la forma de la 31060", async () => {
    const model = buildCertificate31060PrintModel(source({
      document: { ...emptyGradeCertificate(), observations: "Observación de prueba" },
    }));
    const buffer = await Packer.toBuffer(buildGradeCertificate31060Document(model, null));
    const entry = XLSX.CFB.find(XLSX.CFB.read(buffer, { type: "buffer" }), "/word/document.xml");
    const xml = new TextDecoder().decode(new Uint8Array(entry!.content as ArrayLike<number>));

    for (const text of [
      "CERTIFICACIÓN DE CALIFICACIONES EMGCT", "31060", "Zona Educativa:", "N° 14", "COMPONENTE GENERAL",
      "COMPONENTE FORMACIÓN CIENTÍFICA, TECNOLÓGICA Y PRODUCTIVA", "INNOVACIÓN TECNOLÓGICA Y", "ORIENTACIÓN VOCACIONAL",
      "VIII. Zona Educativa", "SELLO DE LA ZONA EDUCATIVA", "Observación de prueba", "Timbre fiscal",
    ]) {
      expect(xml).toContain(text);
    }
    // Ni CDCEE ni grupos de la 31059.
    expect(xml).not.toContain("CDCEE");
    expect(xml).not.toContain("PARTICIPACIÓN EN GRUPOS");
    expect(xml.match(/GEOGRAFÍA, HISTORIA Y SOBERANÍA NACIONAL/g)).toHaveLength(5);
  });
});
