import { useMemo, useState } from "react";
import { toast } from "sonner";
import { DeleteEnrollmentDialog } from "@/components/enrollments/DeleteEnrollmentDialog";
import { EnrollmentFilterBar, type EnrollmentFilterState } from "@/components/enrollments/EnrollmentFilterBar";
import { EnrollmentLegend } from "@/components/enrollments/EnrollmentLegend";
import { EnrollmentStats } from "@/components/enrollments/EnrollmentStats";
import { EnrollmentsTable } from "@/components/enrollments/EnrollmentsTable";
import { EnrollStudentModal } from "@/components/enrollments/EnrollStudentModal";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Pagination } from "@/components/ui/data-pagination";
import { useEnrollmentExport } from "@/hooks/enrollments/useEnrollmentExport";
import { useEnrollmentListColumns } from "@/hooks/enrollments/useEnrollmentListColumns";
import { useEnrollmentPageContext } from "@/hooks/enrollments/useEnrollmentPageContext";
import { usePlanillaDownload } from "@/hooks/enrollments/usePlanillaDownload";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useEnrollmentFormFields } from "@/hooks/useEnrollmentFormFields";
import { useEnrollmentListPage } from "@/hooks/useEnrollmentListPage";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useSchoolSections } from "@/hooks/useSchoolSections";
import { useSchoolYears } from "@/hooks/useSchoolYears";
import { EMPTY_GRADE_SECTION_FILTER, toGradeSectionArgs } from "@/lib/gradeSectionFilter";
import type { EnrollmentListFilters, StudentWithEnrollment } from "@/lib/studentLists/enrollmentListPage";

const PAGE_SIZE = 20;

const BREADCRUMBS = [{ label: "Dashboard", href: "/school/dashboard" }, { label: "Inscripciones" }];

export default function EnrollmentsList() {
  const { schoolId } = useSchoolId();
  const [filterState, setFilterState] = useState<EnrollmentFilterState>({
    search: "",
    status: "all",
    yearId: "active",
    gradeSection: EMPTY_GRADE_SECTION_FILTER,
  });
  const [studentToEnroll, setStudentToEnroll] = useState<StudentWithEnrollment | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<StudentWithEnrollment | null>(null);

  const { data: schoolYears = [], isFetched: yearsFetched } = useSchoolYears(schoolId);
  const { data: sections = [] } = useSchoolSections(schoolId);
  const activeYear = schoolYears.find((y) => y.is_active) ?? null;
  const year = schoolYears.find((y) => y.id === filterState.yearId) ?? activeYear;

  const search = useDebouncedValue(filterState.search);
  const filters = useMemo<EnrollmentListFilters>(
    () => ({ search, status: filterState.status, ...toGradeSectionArgs(filterState.gradeSection) }),
    [search, filterState.status, filterState.gradeSection],
  );

  // Back to page 1 in the same render a filter changes (no request for the old page)
  const [currentPage, setCurrentPage] = usePageForFilters(JSON.stringify([year?.id ?? null, filters]));
  const yearReady = filterState.yearId !== "active" || yearsFetched;
  const { data: page, isLoading: pageLoading, isError, isPlaceholderData } = useEnrollmentListPage(
    schoolId, year, filters, currentPage, PAGE_SIZE, yearReady,
  );
  const isLoading = pageLoading || !yearReady;
  const students = useMemo(() => page?.rows ?? [], [page]);
  const totalItems = page?.total ?? 0;
  useLastPageFallback(currentPage, setCurrentPage, isPlaceholderData ? undefined : page?.total, PAGE_SIZE);

  // Labels of the planilla columns, and the required fields that decide the row colors
  const { data: formFields } = useEnrollmentFormFields(schoolId);
  const columns = useEnrollmentListColumns(schoolId, formFields);
  const context = useEnrollmentPageContext(students, formFields);
  const exportList = useEnrollmentExport(schoolId, year, filters, columns);
  const downloadPlanilla = usePlanillaDownload(schoolId, year);

  const handleEnroll = (student: StudentWithEnrollment) => {
    if (year) setStudentToEnroll(student);
    else toast.error("No hay un año escolar activo configurado.");
  };

  return (
    <DashboardLayout>
      <PageHeader title="Inscripciones" breadcrumbs={BREADCRUMBS} />

      <EnrollmentStats total={totalItems} enrolled={page?.enrolled ?? 0} pending={page?.pending ?? 0} />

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
          <EnrollmentFilterBar
            schoolId={schoolId}
            value={filterState}
            onChange={(changes) => setFilterState((prev) => ({ ...prev, ...changes }))}
            columns={columns}
            onExport={exportList}
          />
          <EnrollmentLegend />
          <EnrollmentsTable
            students={students}
            isLoading={isLoading}
            isError={isError}
            columns={columns}
            context={context}
            handlers={{
              onEnroll: handleEnroll,
              onDelete: setStudentToDelete,
              onDownloadPlanilla: (student) => void downloadPlanilla(student),
            }}
          />
          {totalItems > 0 && (
            <div className="mt-4">
              <Pagination
                currentPage={currentPage}
                totalPages={Math.ceil(totalItems / PAGE_SIZE)}
                onPageChange={setCurrentPage}
                totalItems={totalItems}
                itemsPerPage={PAGE_SIZE}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {studentToEnroll && year && schoolId && (
        <EnrollStudentModal
          student={studentToEnroll}
          activeYear={year}
          sections={sections}
          schoolId={schoolId}
          onClose={() => setStudentToEnroll(null)}
        />
      )}

      <DeleteEnrollmentDialog
        student={studentToDelete}
        yearRange={year?.year_range}
        onClose={() => setStudentToDelete(null)}
      />
    </DashboardLayout>
  );
}
