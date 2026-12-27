import { closestCenter, DndContext } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { SearchRowActions, type SearchRowHandlers } from "@/components/search/SearchRowActions";
import { SortableColumnHead } from "@/components/tables/SortableColumnHead";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableSkeleton } from "@/components/ui/loading-skeletons";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useColumnDrag } from "@/hooks/useColumnDrag";
import { PHOTO_COLUMN, searchCellText, type SearchColumn, type SearchFormType } from "@/lib/advancedSearch/columns";
import type { SearchPerson } from "@/lib/advancedSearch/searchPage";

interface AdvancedSearchTableProps {
  formType: SearchFormType;
  columns: SearchColumn[];
  people: SearchPerson[];
  geoNames: Record<string, string>;
  isLoading: boolean;
  isError: boolean;
  onMoveColumn: (fromKey: string, toKey: string) => void;
  handlers: SearchRowHandlers;
}

/** Results of the advanced search; the columns can be dragged to reorder them. */
export function AdvancedSearchTable({
  formType,
  columns,
  people,
  geoNames,
  isLoading,
  isError,
  onMoveColumn,
  handlers,
}: AdvancedSearchTableProps) {
  const { sensors, onDragEnd } = useColumnDrag(onMoveColumn);

  if (isLoading) {
    return (
      <div className="rounded-md border">
        <Table>
          <TableBody>
            <TableSkeleton rows={6} columns={6} />
          </TableBody>
        </Table>
      </div>
    );
  }

  const cell = (person: SearchPerson, column: SearchColumn) =>
    column.key === PHOTO_COLUMN ? (
      <Avatar className="h-8 w-8">
        <AvatarImage src={person.photo_url || ""} />
        <AvatarFallback className="text-xs">{(person.document_id || "?").charAt(0)}</AvatarFallback>
      </Avatar>
    ) : (
      searchCellText(person, column, geoNames) || "—"
    );

  return (
    <div className="rounded-md border overflow-x-auto">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="whitespace-nowrap w-[100px] sticky left-0 bg-background z-10">Acciones</TableHead>
              <SortableContext items={columns.map((c) => c.key)} strategy={horizontalListSortingStrategy}>
                {columns.map((col) => (
                  <SortableColumnHead key={col.key} id={col.key} label={col.label} />
                ))}
              </SortableContext>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={(columns.length || 1) + 1}
                  className={`text-center py-8 ${isError ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {isError ? "No se pudo cargar la lista. Recargue la página." : "No se encontraron registros"}
                </TableCell>
              </TableRow>
            )}
            {people.map((person) => (
              <TableRow key={person.id}>
                <TableCell className="sticky left-0 bg-background z-10">
                  <SearchRowActions person={person} formType={formType} handlers={handlers} />
                </TableCell>
                {columns.map((col) => (
                  <TableCell key={col.key}>{cell(person, col)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DndContext>
    </div>
  );
}
