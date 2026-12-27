import type { ReactNode } from "react";
import { Search, Star, Users } from "lucide-react";
import { GradeSectionFilter } from "@/components/filters/GradeSectionFilter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSchoolSections } from "@/hooks/useSchoolSections";
import { useSchoolYears } from "@/hooks/useSchoolYears";
import { SEARCH_TYPE_LABELS, type SearchFormType } from "@/lib/advancedSearch/columns";
import type { GradeSectionFilterValue } from "@/lib/gradeSectionFilter";

export interface SearchFilterState {
  search: string;
  /** School year id, or "all". */
  year: string;
  gradeSection: GradeSectionFilterValue;
  isPrimary: boolean | null;
}

interface AdvancedSearchFilterBarProps {
  schoolId: string | null | undefined;
  formType: SearchFormType;
  onFormTypeChange: (formType: SearchFormType) => void;
  value: SearchFilterState;
  onChange: (changes: Partial<SearchFilterState>) => void;
  /** Menus at the end of the row. */
  children: ReactNode;
}

const PRIMARY_FILTERS = [
  { isPrimary: true, label: "Principales", Icon: Star },
  { isPrimary: false, label: "No principales", Icon: Users },
];

/** Tabs, search box and the filters of each tab. */
export function AdvancedSearchFilterBar({
  schoolId,
  formType,
  onFormTypeChange,
  value,
  onChange,
  children,
}: AdvancedSearchFilterBarProps) {
  const { data: schoolYears = [] } = useSchoolYears(schoolId);
  const { data: sections = [] } = useSchoolSections(schoolId);

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 flex-wrap">
      <Tabs value={formType} onValueChange={(v) => onFormTypeChange(v as SearchFormType)}>
        <TabsList>
          {Object.entries(SEARCH_TYPE_LABELS).map(([type, label]) => (
            <TabsTrigger key={type} value={type}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex-1 relative w-full sm:w-auto min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar en todos los campos..."
          value={value.search}
          onChange={(e) => onChange({ search: e.target.value })}
          className="pl-9"
        />
      </div>

      {formType === "representative" && (
        <div className="flex items-center gap-1">
          {PRIMARY_FILTERS.map(({ isPrimary, label, Icon }) => (
            <Button
              key={label}
              variant={value.isPrimary === isPrimary ? "default" : "outline"}
              size="sm"
              onClick={() => onChange({ isPrimary: value.isPrimary === isPrimary ? null : isPrimary })}
            >
              <Icon className="h-4 w-4 mr-1" />
              {label}
            </Button>
          ))}
        </div>
      )}

      {formType === "student" && (
        <>
          <Select value={value.year} onValueChange={(year) => onChange({ year })}>
            <SelectTrigger className="h-9 w-[190px]">
              <SelectValue placeholder="Año escolar" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los años escolares</SelectItem>
              {schoolYears.map((y) => (
                <SelectItem key={y.id} value={y.id}>
                  {y.year_range}{y.is_active ? " (activo)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <GradeSectionFilter
            sections={sections}
            value={value.gradeSection}
            onChange={(gradeSection) => onChange({ gradeSection })}
            allGradesLabel="Todos los niveles"
          />
        </>
      )}

      {children}
    </div>
  );
}
