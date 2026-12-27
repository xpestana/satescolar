import { FileDown, FileSpreadsheet, FileText, SlidersHorizontal } from "lucide-react";
import { ColumnChecklist } from "@/components/tables/ColumnChecklist";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { useAdvancedSearchColumns } from "@/hooks/advancedSearch/useAdvancedSearchColumns";
import type { ExportFormat } from "@/hooks/advancedSearch/useAdvancedSearchExport";

interface SearchColumnMenusProps {
  columns: ReturnType<typeof useAdvancedSearchColumns>;
  onExport: (format: ExportFormat) => void;
}

const EXPORT_BUTTONS = [
  { format: "csv", label: "CSV", Icon: FileText },
  { format: "excel", label: "Excel", Icon: FileSpreadsheet },
  { format: "pdf", label: "PDF", Icon: FileText },
] as const;

/** "Columnas" and "Exportar" menus of the advanced search. */
export function SearchColumnMenus({ columns, onExport }: SearchColumnMenusProps) {
  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <SlidersHorizontal className="h-4 w-4 mr-2" />
            Columnas
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 max-h-80 overflow-y-auto bg-background z-50" align="end">
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-2 border-b gap-1">
              <span className="text-sm font-medium">Columnas visibles</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={columns.hideAllColumns} className="text-xs h-7">
                  Ninguna
                </Button>
                <Button variant="ghost" size="sm" onClick={columns.resetColumns} className="text-xs h-7">
                  Todas
                </Button>
              </div>
            </div>
            <ColumnChecklist
              columns={columns.allColumns}
              isChecked={(key) => columns.activeKeys.includes(key)}
              onToggle={columns.toggleColumn}
            />
          </div>
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <FileDown className="h-4 w-4 mr-2" />
            Exportar
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 bg-background z-50" align="end">
          <div className="space-y-2">
            <div className="flex gap-2 pb-2 border-b">
              {EXPORT_BUTTONS.map(({ format, label, Icon }) => (
                <Button
                  key={format}
                  size="sm"
                  variant="outline"
                  onClick={() => onExport(format)}
                  className="flex-1 text-xs"
                >
                  <Icon className="h-3 w-3 mr-1" /> {label}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between pb-1 gap-1">
              <span className="text-xs font-medium text-muted-foreground">Columnas a exportar</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={columns.clearExportColumns} className="text-xs h-6 px-2">
                  Ninguna
                </Button>
                <Button variant="ghost" size="sm" onClick={columns.resetExportColumns} className="text-xs h-6 px-2">
                  Todas
                </Button>
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto">
              <ColumnChecklist
                columns={columns.exportableColumns}
                isChecked={(key) => columns.exportKeys.includes(key)}
                onToggle={columns.toggleExportColumn}
              />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
