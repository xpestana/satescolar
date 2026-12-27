import { KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";

/** dnd-kit props of a table whose columns are reordered by dragging their header. */
export function useColumnDrag(onMove: (fromKey: string, toKey: string) => void) {
  const sensors = useSensors(
    // A few pixels first, so a click on the header is not a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onMove(String(active.id), String(over.id));
  };
  return { sensors, onDragEnd };
}
