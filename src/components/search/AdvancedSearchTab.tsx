import { useMemo, useState } from "react";
import { ViewFamilyModal } from "@/components/families/ViewFamilyModal";
import { AdvancedSearchFilterBar, type SearchFilterState } from "@/components/search/AdvancedSearchFilterBar";
import { AdvancedSearchTable } from "@/components/search/AdvancedSearchTable";
import { SearchColumnMenus } from "@/components/search/SearchColumnMenus";
import { ViewTeacherModal } from "@/components/search/ViewTeacherModal";
import { Pagination } from "@/components/ui/data-pagination";
import { useAdvancedSearchColumns } from "@/hooks/advancedSearch/useAdvancedSearchColumns";
import { useAdvancedSearchExport } from "@/hooks/advancedSearch/useAdvancedSearchExport";
import { useAdvancedSearchPage } from "@/hooks/advancedSearch/useAdvancedSearchPage";
import { usePersonCarnet } from "@/hooks/advancedSearch/usePersonCarnet";
import { useSetPrimaryRepresentative } from "@/hooks/advancedSearch/useSetPrimaryRepresentative";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useGeoNames } from "@/hooks/useGeoNames";
import { useLastPageFallback } from "@/hooks/useLastPageFallback";
import { usePageForFilters } from "@/hooks/usePageForFilters";
import { useSchoolId } from "@/hooks/useSchoolId";
import { useStudentGradeBlock } from "@/hooks/useStudentGradeBlock";
import { searchCellText, type SearchFormType } from "@/lib/advancedSearch/columns";
import type { AdvancedSearchFilters, SearchPerson } from "@/lib/advancedSearch/searchPage";
import { EMPTY_GRADE_SECTION_FILTER, toGradeSectionArgs } from "@/lib/gradeSectionFilter";

const PAGE_SIZE = 10;

function editUrl(person: SearchPerson, formType: SearchFormType): string {
  if (formType === "teacher") return `/registros/docentes/${person.id}/editar`;
  const kind = formType === "student" ? "estudiante" : "representante";
  return `/registros/familias/${person.family_id}/${kind}/${person.id}/editar`;
}

/** "Búsqueda avanzada" tab of the Centro de Consultas: every student/representative/teacher field. */
export function AdvancedSearchTab() {
  const { schoolId, isLoading: schoolLoading } = useSchoolId();
  const [formType, setFormType] = useState<SearchFormType>("student");
  const [filterState, setFilterState] = useState<SearchFilterState>({
    search: "",
    year: "all",
    gradeSection: EMPTY_GRADE_SECTION_FILTER,
    isPrimary: null,
  });
  const [viewTeacher, setViewTeacher] = useState<SearchPerson | null>(null);
  const [viewFamilyId, setViewFamilyId] = useState<string | null>(null);

  const search = useDebouncedValue(filterState.search);
  const filters = useMemo<AdvancedSearchFilters>(
    () => ({
      search,
      schoolYearId: filterState.year === "all" ? null : filterState.year,
      ...toGradeSectionArgs(filterState.gradeSection),
      isPrimary: filterState.isPrimary,
    }),
    [search, filterState.year, filterState.gradeSection, filterState.isPrimary],
  );

  // Back to page 1 in the same render a filter changes (no request for the old page)
  const [currentPage, setCurrentPage] = usePageForFilters(JSON.stringify([formType, filters]));
  const { data: page, isLoading, isError, isPlaceholderData } = useAdvancedSearchPage(
    formType, schoolId, filters, currentPage, PAGE_SIZE,
  );
  const people = useMemo(() => page?.rows ?? [], [page]);
  const totalItems = page?.total ?? 0;
  useLastPageFallback(currentPage, setCurrentPage, isPlaceholderData ? undefined : page?.total, PAGE_SIZE);

  const geoNames = useGeoNames();
  const columns = useAdvancedSearchColumns(schoolId, formType);
  const exportResults = useAdvancedSearchExport(
    schoolId, formType, filters, columns.exportableColumns.filter((c) => columns.exportKeys.includes(c.key)),
  );
  const downloadCarnet = usePersonCarnet(schoolId);
  const setPrimary = useSetPrimaryRepresentative(schoolId);

  // Grade access only exists for students, and is read for the page on screen
  const pageStudentIds = useMemo(() => (formType === "student" ? people.map((p) => p.id) : []), [formType, people]);
  const gradeBlock = useStudentGradeBlock(schoolId, pageStudentIds);

  return (
    <>
      <div className="space-y-4">
        <AdvancedSearchFilterBar
          schoolId={schoolId}
          formType={formType}
          onFormTypeChange={setFormType}
          value={filterState}
          onChange={(changes) => setFilterState((prev) => ({ ...prev, ...changes }))}
        >
          <SearchColumnMenus columns={columns} onExport={exportResults} />
        </AdvancedSearchFilterBar>

        <AdvancedSearchTable
          formType={formType}
          columns={columns.orderedColumns}
          people={people}
          geoNames={geoNames}
          isLoading={schoolLoading || isLoading}
          isError={isError}
          onMoveColumn={columns.moveColumn}
          handlers={{
            onView: (person) => (formType === "teacher" ? setViewTeacher(person) : setViewFamilyId(person.family_id ?? null)),
            onEdit: (person) => { window.location.href = editUrl(person, formType); },
            onDownloadCarnet: (person) => void downloadCarnet(person, formType),
            isGradeAccessBlocked: gradeBlock.isBlocked,
            gradeAccessPending: gradeBlock.setBlocked.isPending,
            onToggleGradeAccess: (studentId, blocked) => gradeBlock.setBlocked.mutate({ studentId, blocked }),
            setPrimaryPending: setPrimary.isPending,
            onSetPrimary: (person) => person.family_id && setPrimary.mutate({ id: person.id, familyId: person.family_id }),
          }}
        />

        {!schoolLoading && !isLoading && (
          <Pagination
            currentPage={currentPage}
            totalPages={Math.max(1, Math.ceil(totalItems / PAGE_SIZE))}
            onPageChange={setCurrentPage}
            totalItems={totalItems}
            itemsPerPage={PAGE_SIZE}
          />
        )}
      </div>

      {formType !== "teacher" ? (
        <ViewFamilyModal
          open={!!viewFamilyId}
          onClose={() => setViewFamilyId(null)}
          familyId={viewFamilyId || ""}
          schoolId={schoolId || ""}
          onSuspendToggle={() => {}}
        />
      ) : (
        <ViewTeacherModal
          open={!!viewTeacher}
          onClose={() => setViewTeacher(null)}
          record={viewTeacher}
          columns={columns.orderedColumns}
          getTextValue={(person, column) => searchCellText(person, column, geoNames)}
        />
      )}
    </>
  );
}
