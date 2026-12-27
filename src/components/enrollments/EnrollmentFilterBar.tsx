import { Columns, Download, FileDown, FileSpreadsheet, Search } from "lucide-react";
import { GradeSectionFilter } from "@/components/filters/GradeSectionFilter";
import { ColumnChecklist } from "@/components/tables/ColumnChecklist";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { EnrollmentListColumns } from "@/hooks/enrollments/useEnrollmentListColumns";
import { useSchoolSections } from "@/hooks/useSchoolSections";
import { useSchoolYears } from "@/hooks/useSchoolYears";
import type { GradeSectionFilterValue } from "@/lib/gradeSectionFilter";
import type { EnrollmentStatusFilter } from "@/lib/studentLists/enrollmentListPage";

export interface EnrollmentFilterState {
  search: string;
  status: EnrollmentStatusFilter;
  /** School year id, or "active". */
  yearId: string;
  gradeSection: GradeSectionFilterValue;
}

interface EnrollmentFilterBarProps {
  schoolId: string | null | undefined;
  value: EnrollmentFilterState;
  onChange: (changes: Partial<EnrollmentFilterState>) => void;
  columns: EnrollmentListColumns;
  onExport: (format: "PDF" | "Excel") => void;
}

/** Search, filters, visible columns and export of the Inscripciones list. */
export function EnrollmentFilterBar({ schoolId, value, onChange, columns, onExport }: EnrollmentFilterBarProps) {
  const { data: schoolYears = [] } = useSchoolYears(schoolId);
  const { data: sections = [] } = useSchoolSections(schoolId);
  const activeYear = schoolYears.find((y) => y.is_active);

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="relative flex-1 min-w-[200px] max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre, cédula o familia..."
          value={value.search}
          onChange={(e) => onChange({ search: e.target.value })}
          className="pl-9"
        />
      </div>

      <Select value={value.status} onValueChange={(status) => onChange({ status: status as EnrollmentStatusFilter })}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Estado" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          <SelectItem value="enrolled">Inscritos</SelectItem>
          <SelectItem value="pending">Pendientes</SelectItem>
        </SelectContent>
      </Select>

      {schoolYears.length > 0 && (
        <Select value={value.yearId} onValueChange={(yearId) => onChange({ yearId })}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Año escolar" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">Año activo{activeYear ? ` (${activeYear.year_range})` : ""}</SelectItem>
            {schoolYears.map((y) => (
              <SelectItem key={y.id} value={y.id}>
                {y.year_range}{y.is_active ? " ★" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <GradeSectionFilter
        sections={sections}
        value={value.gradeSection}
        onChange={(gradeSection) => onChange({ gradeSection })}
      />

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
            <Button variant="outline" size="sm" className="text-xs h-7 flex-1" onClick={columns.showAll}>
              Seleccionar todo
            </Button>
            <Button variant="outline" size="sm" className="text-xs h-7 flex-1" onClick={columns.hideAll}>
              Deseleccionar todo
            </Button>
          </div>
          <ColumnChecklist columns={columns.allColumns} isChecked={columns.isVisible} onToggle={columns.toggleColumn} />
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Download className="h-4 w-4" />
            Exportar
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onExport("PDF")}>
            <FileDown className="h-4 w-4 mr-2" />
            Exportar PDF
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onExport("Excel")}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Exportar Excel
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
