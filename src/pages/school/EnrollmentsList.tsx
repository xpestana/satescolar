import { useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolId } from "@/hooks/useSchoolId";
import { Search, ClipboardCheck, CheckCircle, MoreHorizontal, UserPen, Users, GraduationCap, Columns, FileDown, FileSpreadsheet, GripVertical, Download, Trash2 } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EnrollStudentModal } from "@/components/enrollments/EnrollStudentModal";
import { Pagination } from "@/components/ui/data-pagination";
import {
  checkStudentCompleteness,
  enrollmentRowStatus,
  ENROLLMENT_CUSTOM_FIELDS,
  type EnrollmentRowStatus,
} from "@/lib/enrollment-completeness";
import { useEnrollmentFormFields } from "@/hooks/useEnrollmentFormFields";
import { buildGeoCacheFromFormData, resolveGeoDisplayValue } from "@/lib/geo-resolve";
import { downloadPlanillaInscripcion, downloadPDF, downloadExcel, PdfSchoolInfo, PdfHeaderConfig, PdfFooterConfig } from "@/lib/export-utils";
import { toast } from "sonner";
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove, SortableContext, horizontalListSortingStrategy, useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GradeSectionFilter } from "@/components/filters/GradeSectionFilter";
import {
  EMPTY_GRADE_SECTION_FILTER, toGradeSectionArgs, type GradeSectionFilterValue,
} from "@/lib/gradeSectionFilter";
import type { EnrollmentListFilters, EnrollmentStatusFilter, StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";
import {
  fetchEnrollmentFamilyContext, fetchEnrollmentListPage, useEnrollmentFamilyContext, useEnrollmentListPage,
} from "@/hooks/useEnrollmentListPage";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { usePageForFilters } from "@/hooks/usePageForFilters";

const GRADE_LEVEL_LABELS: Record<string, string> = {
  pre_maternal: "Pre-Maternal", maternal: "Maternal", inicial: "Inicial", primaria: "Primaria",
  media_general: "Media General", media_tecnica: "Media Técnica",
  i_nivel: "I Nivel", ii_nivel: "II Nivel", iii_nivel: "III Nivel",
  "1_grado": "1er Grado", "2_grado": "2do Grado", "3_grado": "3er Grado",
  "4_grado": "4to Grado", "5_grado": "5to Grado", "6_grado": "6to Grado",
  "1_ano": "1er Año", "2_ano": "2do Año", "3_ano": "3er Año",
  "4_ano": "4to Año", "5_ano": "5to Año", "6_ano": "6to Año",
};

// Sortable column header component
function SortableColumnHeader({ id, label }: { id: string; label: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: "grab",
  };
  return (
    <TableHead ref={setNodeRef} style={style} className="select-none">
      <div className="flex items-center gap-1" {...attributes} {...listeners}>
        <GripVertical className="h-3 w-3 text-muted-foreground flex-shrink-0" />
        <span>{label}</span>
      </div>
    </TableHead>
  );
}

/** Row background for each state of the legend. */
const ROW_STATUS_CLASSES: Record<EnrollmentRowStatus, string> = {
  complete: "bg-green-50/60 hover:bg-green-100/60",
  action: "bg-amber-50/60 hover:bg-amber-100/60",
  pending: "bg-red-50/60 hover:bg-red-100/60",
};

export default function EnrollmentsList() {
  const { toast: uiToast } = useToast();
  const queryClient = useQueryClient();
  const { schoolId } = useSchoolId();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<StudentWithEnrollment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<StudentWithEnrollment | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const pageSize = 20;

  // Filters
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatusFilter>("all");
  const [selectedYearId, setSelectedYearId] = useState<string>("active");
  const [gradeSection, setGradeSection] = useState<GradeSectionFilterValue>(EMPTY_GRADE_SECTION_FILTER);
  const debouncedSearch = useDebouncedValue(searchTerm);

  // Fetch school data for planilla download
  const { data: school } = useQuery({
    queryKey: ["school-data", schoolId],
    queryFn: async () => {
      if (!schoolId) return null;
      const { data, error } = await supabase.from("schools").select("*").eq("id", schoolId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fetch all school years
  const { data: schoolYears = [] } = useQuery({
    queryKey: ["school-years-all", schoolId],
    queryFn: async () => {
      if (!schoolId) return [];
      const { data, error } = await supabase
        .from("school_years")
        .select("*")
        .eq("school_id", schoolId)
        .order("year_range", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fetch active school year
  const { data: activeYear, isFetched: activeYearFetched } = useQuery({
    queryKey: ["active-school-year", schoolId],
    queryFn: async () => {
      if (!schoolId) return null;
      const { data, error } = await supabase
        .from("school_years")
        .select("*")
        .eq("school_id", schoolId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Resolved year: either selected or active
  const resolvedYear = useMemo(() => {
    if (selectedYearId === "active") return activeYear;
    return schoolYears.find(y => y.id === selectedYearId) || activeYear;
  }, [selectedYearId, activeYear, schoolYears]);

  // Fetch sections
  const { data: sections = [] } = useQuery({
    queryKey: ["sections", schoolId],
    queryFn: async () => {
      if (!schoolId) return [];
      const { data, error } = await supabase
        .from("sections")
        .select("*")
        .eq("school_id", schoolId)
        .order("grade_level")
        .order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fetch planilla config for PDF header/footer
  const { data: planillaConfig } = useQuery({
    queryKey: ["planilla-general-config", schoolId, "branding"],
    queryFn: async () => {
      if (!schoolId) return null;
      const { data, error } = await supabase
        .from("planilla_general_config")
        .select("header_config, footer_config")
        .eq("school_id", schoolId)
        .maybeSingle();
      if (error && error.code !== "PGRST116") throw error;
      return data as { header_config: PdfHeaderConfig; footer_config: PdfFooterConfig } | null;
    },
    enabled: !!schoolId,
  });

  // Fetch planilla sections for the dynamic columns
  const { data: planillaSections = [] } = useQuery({
    queryKey: ["enrollment-planilla-sections", schoolId],
    queryFn: async () => {
      if (!schoolId) return [];
      const { data, error } = await supabase
        .from("enrollment_planilla_sections")
        .select("*")
        .eq("school_id", schoolId)
        .order("display_order");
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fetch student form fields for labels
  const { data: studentFormFields = [] } = useQuery({
    queryKey: ["student-form-fields-all", schoolId, "labels"],
    queryFn: async () => {
      if (!schoolId) return [];
      const { data, error } = await supabase
        .from("form_fields")
        .select("field_name, field_label")
        .eq("school_id", schoolId)
        .eq("form_type", "student")
        .order("field_order");
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fetch representative form fields for labels
  const { data: repFormFields = [] } = useQuery({
    queryKey: ["representative-form-fields-all", schoolId, "labels"],
    queryFn: async () => {
      if (!schoolId) return [];
      const { data, error } = await supabase
        .from("form_fields")
        .select("field_name, field_label")
        .eq("school_id", schoolId)
        .eq("form_type", "representative")
        .order("field_order");
      if (error) throw error;
      return data;
    },
    enabled: !!schoolId,
  });

  // Fixed columns that can be toggled (except Acciones and Foto which always show)
  const FIXED_COLUMNS: { key: string; label: string }[] = [
    { key: "_estado", label: "Estado inscripción" },
    { key: "_nombre", label: "Nombre" },
    { key: "_cedula", label: "Cédula" },
    { key: "_familia", label: "Familia" },
    { key: "_grado", label: "Grado" },
  ];

  // Build dynamic column definitions from planilla sections
  const baseDynamicColumns = useMemo(() => {
    const cols: { key: string; label: string }[] = [];
    const seen = new Set<string>();
    planillaSections.forEach(s => {
      if (s.section_type !== "fields") return;
      const fieldNames = Array.isArray(s.field_names) ? (s.field_names as string[]) : [];
      fieldNames.forEach(f => {
        if (ENROLLMENT_CUSTOM_FIELDS.includes(f) || f.endsWith(":_edad") || seen.has(f)) return;
        seen.add(f);
        const [type, ...rest] = f.split(":");
        const name = rest.join(":");
        let label = name;
        if (type === "student") {
          label = studentFormFields.find(ff => ff.field_name === name)?.field_label || name;
        } else if (type === "representative") {
          label = repFormFields.find(ff => ff.field_name === name)?.field_label || name;
        } else if (type === "family") {
          label = name.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        } else if (type === "custom") {
          label = name.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
        }
        cols.push({ key: f, label });
      });
    });
    return cols;
  }, [planillaSections, studentFormFields, repFormFields]);

  // All toggleable columns = fixed + dynamic
  const allToggleableColumns = useMemo(() => [...FIXED_COLUMNS, ...baseDynamicColumns], [baseDynamicColumns]);

  // Column order state for drag and drop
  const [columnOrder, setColumnOrder] = useState<string[] | null>(null);

  const dynamicColumns = useMemo(() => {
    if (!columnOrder) return baseDynamicColumns;
    const map = new Map(baseDynamicColumns.map(c => [c.key, c]));
    const ordered = columnOrder.filter(k => map.has(k)).map(k => map.get(k)!);
    // Append any new columns not in the order
    baseDynamicColumns.forEach(c => {
      if (!columnOrder.includes(c.key)) ordered.push(c);
    });
    return ordered;
  }, [baseDynamicColumns, columnOrder]);

  // Column visibility state — all visible by default
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());

  const visibleDynamicColumns = dynamicColumns.filter(c => !hiddenColumns.has(c.key));
  const isColVisible = (key: string) => !hiddenColumns.has(key);

  const toggleColumn = (key: string) => {
    setHiddenColumns(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const currentOrder = columnOrder || dynamicColumns.map(c => c.key);
    const oldIndex = currentOrder.indexOf(active.id as string);
    const newIndex = currentOrder.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    setColumnOrder(arrayMove(currentOrder, oldIndex, newIndex));
  }, [columnOrder, dynamicColumns]);

  // One page of active students with their enrollment: the database filters, pages and counts
  const listFilters = useMemo<EnrollmentListFilters>(() => ({
    search: debouncedSearch,
    status: statusFilter,
    ...toGradeSectionArgs(gradeSection),
  }), [debouncedSearch, statusFilter, gradeSection]);

  const yearReady = selectedYearId !== "active" || activeYearFetched;
  // Back to page 1 in the same render a filter changes (no request for the old page)
  const [currentPage, setCurrentPage] = usePageForFilters(JSON.stringify([resolvedYear?.id ?? null, listFilters]));
  const { data: listPage, isLoading: listLoading } = useEnrollmentListPage(
    schoolId, resolvedYear, listFilters, currentPage, pageSize, yearReady,
  );
  const isLoading = listLoading || !yearReady;
  const paginated = useMemo(() => listPage?.rows ?? [], [listPage]);
  const totalItems = listPage?.total ?? 0;
  const enrolledCount = listPage?.enrolled ?? 0;
  const pendingCount = listPage?.pending ?? 0;
  const totalPages = Math.ceil(totalItems / pageSize);

  // Required fields of the school's forms: the row colors use the same rule as the enroll modal
  const { data: enrollmentFormFields = [], isFetched: formFieldsFetched } = useEnrollmentFormFields(schoolId);

  // Primary representatives and families of the page (completeness colors and dynamic columns)
  const pageFamilyIds = useMemo(() => [...new Set(paginated.map(s => s.family_id))], [paginated]);
  const { data: familyContext, isPlaceholderData: familyContextStale } = useEnrollmentFamilyContext(pageFamilyIds);
  const representatives = useMemo(() => familyContext?.representatives ?? [], [familyContext]);
  const familiesData = useMemo(() => familyContext?.families ?? [], [familyContext]);

  const repMap = useMemo(() => new Map(representatives.map(r => [r.family_id, r.form_data])), [representatives]);
  const primaryRepMap = useMemo(() => new Map(representatives.map(r => [r.family_id, r])), [representatives]);
  const repIdMap = useMemo(() => new Map(representatives.map(r => [r.family_id, r.id])), [representatives]);
  const familyDataMap = useMemo(() => new Map(familiesData.map(f => [f.id as string, f])), [familiesData]);

  const getCompleteness = (student: StudentWithEnrollment) => {
    const rep = primaryRepMap.get(student.family_id);
    return checkStudentCompleteness(
      enrollmentFormFields,
      { form_data: student.form_data, photo_url: student.photo_url },
      rep ? { form_data: rep.form_data, photo_url: rep.photo_url } : null,
    );
  };

  const getStudentName = (formData: Record<string, string> | null) => {
    if (!formData) return "Sin nombre";
    const parts = [formData.primer_nombre, formData.segundo_nombre, formData.primer_apellido, formData.segundo_apellido].filter(Boolean);
    return parts.length > 0 ? parts.join(" ") : "Sin nombre";
  };

  const collectFormDataForGeo = useCallback((
    studentList: StudentWithEnrollment[],
    reps: Map<string, Record<string, string> | null>,
    families: Map<string, Record<string, unknown>>,
  ) => {
    const formDataList: Record<string, unknown>[] = [];
    for (const s of studentList) {
      if (s.form_data) formDataList.push(s.form_data);
      const rep = reps.get(s.family_id);
      if (rep) formDataList.push(rep as Record<string, unknown>);
      const fam = families.get(s.family_id);
      if (fam) formDataList.push(fam);
    }
    return formDataList;
  }, []);

  // Geographic names of the page; the key changes when the page or its families arrive
  const pageGeoKey = useMemo(
    () => [paginated.map(s => s.id).join(","), representatives.length, familiesData.length].join("|"),
    [paginated, representatives, familiesData],
  );

  const { data: geoCache = {} } = useQuery({
    queryKey: ["enrollment-geo-cache", pageGeoKey],
    queryFn: () => buildGeoCacheFromFormData(collectFormDataForGeo(paginated, repMap, familyDataMap)),
    enabled: paginated.length > 0,
  });

  const getDynamicValue = useCallback((student: StudentWithEnrollment, fieldKey: string): string => {
    const [type, ...rest] = fieldKey.split(":");
    const name = rest.join(":");
    if (type === "student") return resolveGeoDisplayValue(student.form_data?.[name], geoCache);
    if (type === "representative") {
      const repData = repMap.get(student.family_id);
      return resolveGeoDisplayValue((repData as Record<string, unknown> | undefined)?.[name], geoCache);
    }
    if (type === "family") {
      const fam = familyDataMap.get(student.family_id);
      const val = fam?.[name];
      return resolveGeoDisplayValue(val, geoCache);
    }
    if (type === "custom") return resolveGeoDisplayValue(student.form_data?.[name], geoCache);
    return "—";
  }, [geoCache, repMap, familyDataMap]);

  // School geo data for exports
  const { data: schoolGeo } = useQuery({
    queryKey: ["school-geo", school?.state_id, school?.municipality_id, school?.city_id, school?.parish_id],
    queryFn: async () => {
      const [stateRes, muniRes, cityRes, parishRes] = await Promise.all([
        school?.state_id ? supabase.from("states").select("name").eq("id", school.state_id).single() : null,
        school?.municipality_id ? supabase.from("municipalities").select("name").eq("id", school.municipality_id).single() : null,
        school?.city_id ? supabase.from("cities").select("name").eq("id", school.city_id).single() : null,
        school?.parish_id ? supabase.from("parishes").select("name").eq("id", school.parish_id).single() : null,
      ]);
      return {
        state: stateRes?.data?.name || "",
        municipality: muniRes?.data?.name || "",
        city: cityRes?.data?.name || "",
        parish: parishRes?.data?.name || "",
      };
    },
    enabled: !!school,
  });

  const buildExportDataAsync = useCallback(async () => {
    // Export every match, not only the page: the database returns them all in one request
    const { rows: allRows } = await fetchEnrollmentListPage(schoolId!, resolvedYear, listFilters, null);
    const context = await fetchEnrollmentFamilyContext([...new Set(allRows.map(s => s.family_id))]);
    const exportRepMap = new Map(context.representatives.map(r => [r.family_id, r.form_data]));
    const exportFamilyMap = new Map(context.families.map(f => [f.id as string, f]));
    const exportGeoCache = await buildGeoCacheFromFormData(collectFormDataForGeo(allRows, exportRepMap, exportFamilyMap));

    const resolveExportValue = (student: StudentWithEnrollment, fieldKey: string): string => {
      const [type, ...rest] = fieldKey.split(":");
      const name = rest.join(":");
      if (type === "student") return resolveGeoDisplayValue(student.form_data?.[name], exportGeoCache);
      if (type === "representative") {
        const repData = exportRepMap.get(student.family_id);
        return resolveGeoDisplayValue((repData as Record<string, unknown> | undefined)?.[name], exportGeoCache);
      }
      if (type === "family") {
        const fam = exportFamilyMap.get(student.family_id);
        return resolveGeoDisplayValue(fam?.[name], exportGeoCache);
      }
      if (type === "custom") return resolveGeoDisplayValue(student.form_data?.[name], exportGeoCache);
      return "—";
    };

    const columns: { key: string; label: string }[] = [];
    if (isColVisible("_estado")) columns.push({ key: "estado_inscripcion", label: "Estado inscripción" });
    if (isColVisible("_nombre")) columns.push({ key: "nombre", label: "Nombre" });
    if (isColVisible("_cedula")) columns.push({ key: "cedula", label: "Cédula" });
    if (isColVisible("_familia")) columns.push({ key: "familia", label: "Familia" });
    visibleDynamicColumns.forEach(c => columns.push({ key: c.key, label: c.label }));
    if (isColVisible("_grado")) columns.push({ key: "grado", label: "Grado" });

    const rows = allRows.map(s => {
      const row: Record<string, string> = {
        estado_inscripcion: s.isEnrolled
          ? `Inscrito - ${GRADE_LEVEL_LABELS[s.enrollmentGradeLevel || ""] || s.enrollmentGradeLevel} / ${s.enrollmentSection}`
          : "Pendiente",
        nombre: getStudentName(s.form_data),
        cedula: s.document_id || "—",
        familia: s.familyName,
        grado: s.form_data?.grado || "—",
      };
      visibleDynamicColumns.forEach(col => {
        row[col.key] = resolveExportValue(s, col.key);
      });
      return row;
    });

    return { columns, rows };
  }, [schoolId, resolvedYear, listFilters, visibleDynamicColumns, hiddenColumns, collectFormDataForGeo]);

  const handleExportPDF = async () => {
    try {
      toast.info("Generando PDF...");
      const { columns, rows } = await buildExportDataAsync();
      const schoolInfo: PdfSchoolInfo | undefined = school && schoolGeo ? {
        name: school.name,
        deaCode: school.dea_code,
        statisticalCode: school.statistical_code,
        address: school.address,
        state: schoolGeo.state,
        municipality: schoolGeo.municipality,
        city: schoolGeo.city,
        parish: schoolGeo.parish,
        logoUrl: school.logo_url || undefined,
        phone: school.phone,
        rif: school.rif,
      } : undefined;
      await downloadPDF(
        columns,
        rows,
        "Inscripciones",
        schoolInfo,
        planillaConfig?.header_config,
        planillaConfig?.footer_config
      );
      toast.success("PDF generado correctamente");
    } catch (err) {
      console.error("Error exporting PDF:", err);
      toast.error("Error al generar el PDF");
    }
  };

  const handleExportExcel = async () => {
    try {
      toast.info("Generando Excel...");
      const { columns, rows } = await buildExportDataAsync();
      downloadExcel(columns, rows, "Inscripciones");
      toast.success("Excel generado correctamente");
    } catch (err) {
      console.error("Error exporting Excel:", err);
      toast.error("Error al generar el Excel");
    }
  };

  const handleDownloadPlanilla = async (student: StudentWithEnrollment) => {
    if (!school || !schoolId) return;
    try {
      toast.info("Generando planilla...");

      const [familyRes, repRes, sectionsRes, configRes, enrollmentRes, geoRes, formFieldsRes, blocksRes] = await Promise.all([
        supabase.from("families").select("*").eq("id", student.family_id).single(),
        supabase.from("representatives").select("*").eq("family_id", student.family_id).eq("is_primary", true).limit(1).maybeSingle(),
        supabase.from("enrollment_planilla_sections").select("*").eq("school_id", schoolId).order("display_order"),
        supabase.from("planilla_general_config").select("*").eq("school_id", schoolId).maybeSingle(),
        resolvedYear?.id 
          ? supabase.from("enrollments").select("*, sections(*)").eq("student_id", student.id).eq("school_id", schoolId).eq("school_year_id", resolvedYear.id).maybeSingle()
          : supabase.from("enrollments").select("*, sections(*)").eq("student_id", student.id).eq("school_id", schoolId).limit(1).maybeSingle(),
        Promise.all([
          school.state_id ? supabase.from("states").select("name").eq("id", school.state_id).single() : null,
          school.municipality_id ? supabase.from("municipalities").select("name").eq("id", school.municipality_id).single() : null,
          school.city_id ? supabase.from("cities").select("name").eq("id", school.city_id).single() : null,
          school.parish_id ? supabase.from("parishes").select("name").eq("id", school.parish_id).single() : null,
        ]),
        supabase.from("form_fields").select("field_name, field_label, form_type").eq("school_id", schoolId).in("form_type", ["student", "representative"]),
        supabase.from("planilla_signature_blocks" as any).select("*").eq("school_id", schoolId).order("display_order"),
      ]);

      let representative = repRes.data;
      if (!representative) {
        const { data: fallbackRep } = await supabase.from("representatives").select("*").eq("family_id", student.family_id).order("created_at").limit(1).maybeSingle();
        representative = fallbackRep;
      }

      const familyGeoPromises = await Promise.all([
        familyRes.data?.state_id ? supabase.from("states").select("name").eq("id", familyRes.data.state_id).single() : null,
        familyRes.data?.municipality_id ? supabase.from("municipalities").select("name").eq("id", familyRes.data.municipality_id).single() : null,
        familyRes.data?.city_id ? supabase.from("cities").select("name").eq("id", familyRes.data.city_id).single() : null,
        familyRes.data?.parish_id ? supabase.from("parishes").select("name").eq("id", familyRes.data.parish_id).single() : null,
      ]);

      const [stateRes, muniRes, cityRes, parishRes] = geoRes;
      const planillaSchoolGeo = {
        state: familyGeoPromises[0]?.data?.name || stateRes?.data?.name,
        municipality: familyGeoPromises[1]?.data?.name || muniRes?.data?.name,
        city: familyGeoPromises[2]?.data?.name || cityRes?.data?.name,
        parish: familyGeoPromises[3]?.data?.name || parishRes?.data?.name,
      };

      const studentFullData = {
        ...student,
        form_data: student.form_data || {},
      };

      const geoCache = await buildGeoCacheFromFormData([
        student.form_data || {},
        (representative?.form_data || {}) as Record<string, unknown>,
        (familyRes.data || {}) as Record<string, unknown>,
      ]);

      await downloadPlanillaInscripcion({
        student: studentFullData,
        representative,
        family: familyRes.data,
        school,
        schoolGeo: planillaSchoolGeo,
        sections: sectionsRes.data || [],
        generalConfig: configRes.data,
        schoolYear: resolvedYear?.year_range || "2024-2025",
        enrollment: enrollmentRes.data,
        enrollmentSection: enrollmentRes.data?.sections,
        formFields: formFieldsRes.data || [],
        geoCache,
        signatureBlocks: (blocksRes as any).data || [],
      });
    } catch (err) {
      console.error("Error generating planilla:", err);
      toast.error("Error al generar la planilla");
    }
  };

  const handleEnroll = (student: StudentWithEnrollment) => {
    if (!resolvedYear) {
      uiToast({ variant: "destructive", title: "Error", description: "No hay un año escolar activo configurado." });
      return;
    }
    setSelectedStudent(student);
    setIsModalOpen(true);
  };

  const handleConfirmDelete = (student: StudentWithEnrollment) => {
    setStudentToDelete(student);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteEnrollment = async () => {
    if (!studentToDelete?.enrollmentId) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from("enrollments")
        .delete()
        .eq("id", studentToDelete.enrollmentId);
      if (error) throw error;
      toast.success(`Inscripción de ${getStudentName(studentToDelete.form_data)} eliminada correctamente.`);
      queryClient.invalidateQueries({ queryKey: ["enrollment-students"] });
      setIsDeleteModalOpen(false);
      setStudentToDelete(null);
    } catch (err) {
      console.error("Error deleting enrollment:", err);
      toast.error("Error al eliminar la inscripción. Intente nuevamente.");
    } finally {
      setIsDeleting(false);
    }
  };

  const totalColSpan = 2 + visibleDynamicColumns.length + (isColVisible("_estado") ? 1 : 0) + (isColVisible("_nombre") ? 1 : 0) + (isColVisible("_cedula") ? 1 : 0) + (isColVisible("_familia") ? 1 : 0) + (isColVisible("_grado") ? 1 : 0);

  const breadcrumbs = [
    { label: "Dashboard", href: "/school/dashboard" },
    { label: "Inscripciones" },
  ];

  return (
    <DashboardLayout>
      <PageHeader title="Inscripciones" breadcrumbs={breadcrumbs} />

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-8 w-8 text-primary" />
              <div>
                <p className="text-2xl font-bold">{totalItems}</p>
                <p className="text-sm text-muted-foreground">Total Estudiantes Activos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div>
                <p className="text-2xl font-bold">{enrolledCount}</p>
                <p className="text-sm text-muted-foreground">Inscritos</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-8 w-8 text-orange-500" />
              <div>
                <p className="text-2xl font-bold">{pendingCount}</p>
                <p className="text-sm text-muted-foreground">Pendientes por Inscribir</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active year info */}
      {activeYear && (
        <div className="mb-4 p-3 bg-primary/10 rounded-lg flex items-center gap-2">
          <Badge variant="default">Año Escolar Activo</Badge>
          <span className="font-semibold">{activeYear.year_range}</span>
        </div>
      )}
      {!activeYear && !isLoading && (
        <div className="mb-4 p-3 bg-destructive/10 rounded-lg text-destructive text-sm">
          ⚠️ No hay un año escolar activo. Configúralo en Ajustes → Año escolar y secciones.
        </div>
      )}

      <Card>
        <CardContent className="pt-6">
          {/* Filters row */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nombre, cédula o familia..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Status filter */}
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as EnrollmentStatusFilter)}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="enrolled">Inscritos</SelectItem>
                <SelectItem value="pending">Pendientes</SelectItem>
              </SelectContent>
            </Select>

            {/* School year filter */}
            {schoolYears.length > 0 && (
              <Select value={selectedYearId} onValueChange={setSelectedYearId}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Año escolar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Año activo{activeYear ? ` (${activeYear.year_range})` : ""}</SelectItem>
                  {schoolYears.map(y => (
                    <SelectItem key={y.id} value={y.id}>
                      {y.year_range}{y.is_active ? " ★" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* Grade filter and, once a grade is picked, its sections */}
            <GradeSectionFilter
              sections={sections}
              value={gradeSection}
              onChange={setGradeSection}
            />

            {/* Column toggle */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Columns className="h-4 w-4" />
                  Columnas
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 max-h-80 overflow-y-auto" align="end">
                <p className="text-sm font-medium mb-2">Columnas visibles</p>
                <div className="flex gap-2 mb-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs h-7 flex-1"
                    onClick={() => setHiddenColumns(new Set())}
                  >
                    Seleccionar todo
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-xs h-7 flex-1"
                    onClick={() => setHiddenColumns(new Set(allToggleableColumns.map(c => c.key)))}
                  >
                    Deseleccionar todo
                  </Button>
                </div>
                <div className="space-y-2">
                  {allToggleableColumns.map(col => (
                    <label key={col.key} className="flex items-center gap-2 cursor-pointer text-sm">
                      <Checkbox
                        checked={!hiddenColumns.has(col.key)}
                        onCheckedChange={() => toggleColumn(col.key)}
                      />
                      {col.label}
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>

            {/* Export buttons */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <Download className="h-4 w-4" />
                  Exportar
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportPDF}>
                  <FileDown className="h-4 w-4 mr-2" />
                  Exportar PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportExcel}>
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Exportar Excel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Leyenda de colores de fila */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3 px-3 py-2 rounded-md border bg-muted/30 text-xs">
            <span className="font-medium text-muted-foreground">Leyenda:</span>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm border border-green-300 bg-green-100" />
              <span>Inscrito y datos completos</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm border border-amber-300 bg-amber-100" />
              <span>Falta una acción (inscribir o completar datos)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-3 rounded-sm border border-red-300 bg-red-100" />
              <span>Pendiente y datos incompletos</span>
            </div>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Acciones</TableHead>
                  {isColVisible("_estado") && <TableHead className="text-center">Estado inscripción</TableHead>}
                  <TableHead>Foto</TableHead>
                  {isColVisible("_nombre") && <TableHead>Nombre</TableHead>}
                  {isColVisible("_cedula") && <TableHead>Cédula</TableHead>}
                  {isColVisible("_familia") && <TableHead>Familia</TableHead>}
                  <SortableContext items={visibleDynamicColumns.map(c => c.key)} strategy={horizontalListSortingStrategy}>
                    {visibleDynamicColumns.map(col => (
                      <SortableColumnHeader key={col.key} id={col.key} label={col.label} />
                    ))}
                  </SortableContext>
                  {isColVisible("_grado") && <TableHead>Grado</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={totalColSpan} className="text-center py-8 text-muted-foreground">Cargando...</TableCell>
                  </TableRow>
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={totalColSpan} className="text-center py-8 text-muted-foreground">No hay estudiantes activos.</TableCell>
                  </TableRow>
                ) : paginated.map(student => {
                  // Until the page's families load, a representative would look absent: wait for them
                  const contextReady = formFieldsFetched && (!student.family_id || (familyContext !== undefined && !familyContextStale));
                  const completeness = contextReady ? getCompleteness(student) : null;
                  const rowBg = completeness
                    ? ROW_STATUS_CLASSES[enrollmentRowStatus(student.isEnrolled, completeness.isComplete)]
                    : "";

                  return (
                    <TableRow key={student.id} className={rowBg}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant={student.isEnrolled ? "outline" : "default"}
                            onClick={() => handleEnroll(student)}
                            className="gap-1"
                          >
                            <ClipboardCheck className="h-4 w-4" />
                            {student.isEnrolled ? "Cambiar" : "Inscribir"}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start">
                              <DropdownMenuItem onClick={() => { window.location.href = `/registros/familias/${student.family_id}/estudiante/${student.id}/editar`; }}>
                                <GraduationCap className="h-4 w-4 mr-2" />
                                Editar Estudiante
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => { window.location.href = `/registros/familias/${student.family_id}/editar`; }}>
                                <Users className="h-4 w-4 mr-2" />
                                Editar Familia
                              </DropdownMenuItem>
                              {repIdMap.get(student.family_id) && (
                                <DropdownMenuItem onClick={() => { window.location.href = `/registros/familias/${student.family_id}/representante/${repIdMap.get(student.family_id)}/editar`; }}>
                                  <UserPen className="h-4 w-4 mr-2" />
                                  Editar Representante Principal
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => handleDownloadPlanilla(student)}>
                                <FileDown className="h-4 w-4 mr-2" />
                                Descargar Planilla
                              </DropdownMenuItem>
                              {student.isEnrolled && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => handleConfirmDelete(student)}
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    Eliminar Inscripción
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    {isColVisible("_estado") && (
                      <TableCell className="text-center">
                        {student.isEnrolled ? (
                          <div className="flex flex-col items-center gap-0.5">
                            <Badge className="bg-green-100 text-green-800 text-[10px] leading-tight px-2 py-1">
                              Inscrito - {GRADE_LEVEL_LABELS[student.enrollmentGradeLevel || ""] || student.enrollmentGradeLevel} / {student.enrollmentSection}
                            </Badge>
                            {student.enrollmentType && (
                              <span className="text-[9px] text-muted-foreground">{student.enrollmentType}</span>
                            )}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-orange-600 border-orange-300 text-[10px]">Pendiente</Badge>
                        )}
                      </TableCell>
                    )}
                      <TableCell>
                        {student.photo_url ? (
                          <img src={student.photo_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-xs font-medium text-muted-foreground">
                            {getStudentName(student.form_data).charAt(0)}
                          </div>
                        )}
                      </TableCell>
                      {isColVisible("_nombre") && <TableCell className="font-medium">{getStudentName(student.form_data)}</TableCell>}
                      {isColVisible("_cedula") && <TableCell>{student.document_id || "—"}</TableCell>}
                      {isColVisible("_familia") && <TableCell>{student.familyName}</TableCell>}
                      {visibleDynamicColumns.map(col => (
                        <TableCell key={col.key} className="text-sm">{getDynamicValue(student, col.key)}</TableCell>
                      ))}
                      {isColVisible("_grado") && <TableCell>{student.form_data?.nivel_grado || student.form_data?.grado || "—"}</TableCell>}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </DndContext>

          {totalItems > 0 && (
            <div className="mt-4">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                totalItems={totalItems}
                itemsPerPage={pageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {selectedStudent && resolvedYear && (
        <EnrollStudentModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          student={selectedStudent}
          activeYear={resolvedYear}
          sections={sections}
          schoolId={schoolId!}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["enrollment-students"] });
            setIsModalOpen(false);
            setSelectedStudent(null);
          }}
        />
      )}

      <AlertDialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar inscripción?</AlertDialogTitle>
            <AlertDialogDescription>
              Estás a punto de eliminar la inscripción de{" "}
              <span className="font-semibold text-foreground">
                {getStudentName(studentToDelete?.form_data ?? null)}
              </span>
              {studentToDelete?.enrollmentGradeLevel && (
                <>
                  {" "}en{" "}
                  <span className="font-semibold text-foreground">
                    {GRADE_LEVEL_LABELS[studentToDelete.enrollmentGradeLevel] || studentToDelete.enrollmentGradeLevel}
                    {studentToDelete.enrollmentSection ? ` / ${studentToDelete.enrollmentSection}` : ""}
                  </span>
                </>
              )}
              {" "}del año escolar{" "}
              <span className="font-semibold text-foreground">{resolvedYear?.year_range}</span>.
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteEnrollment}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Sí, eliminar inscripción"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
