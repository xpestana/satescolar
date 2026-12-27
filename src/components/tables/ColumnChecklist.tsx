import { Checkbox } from "@/components/ui/checkbox";

interface ColumnChecklistProps {
  columns: readonly { key: string; label: string }[];
  isChecked: (key: string) => boolean;
  onToggle: (key: string) => void;
}

/** Checkbox per column, to choose which ones a table shows or exports. */
export function ColumnChecklist({ columns, isChecked, onToggle }: ColumnChecklistProps) {
  return (
    <div className="space-y-2">
      {columns.map((col) => (
        <label key={col.key} className="flex items-center gap-2 text-sm cursor-pointer">
          <Checkbox checked={isChecked(col.key)} onCheckedChange={() => onToggle(col.key)} />
          {col.label}
        </label>
      ))}
    </div>
  );
}
