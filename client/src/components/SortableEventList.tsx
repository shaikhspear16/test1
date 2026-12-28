import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Edit, GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Event } from "@shared/schema";

interface ActionProps {
  onEdit: (event: Event) => void;
  onDelete: (id: number) => void;
  deleteDisabled: boolean;
}

function SortableEvent({
  event,
  reorderDisabled,
  onEdit,
  onDelete,
  deleteDisabled,
}: ActionProps & { event: Event; reorderDisabled: boolean }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: event.id, disabled: reorderDisabled });
  const name = event.title || "Untitled Event";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={isDragging ? "relative z-10" : undefined}
      data-testid={`row-event-${event.id}`}
    >
      <Card className={`overflow-hidden ${isDragging ? "shadow-lg border-primary/40" : ""}`}>
        <CardContent className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-3 sm:p-4">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            data-testid={`handle-drag-event-${event.id}`}
            aria-label={`Drag to reorder ${name}`}
            className="shrink-0 h-20 min-w-11 -ml-2 sm:ml-0 flex items-center justify-center rounded-md touch-none select-none cursor-grab active:cursor-grabbing text-muted-foreground hover:text-primary"
          >
            <GripVertical className="h-5 w-5" />
          </button>
          <div className="h-20 w-16 rounded-md overflow-hidden shrink-0">
            <img
              src={event.imageUrl}
              alt={name}
              className="w-full h-full object-cover"
              width={64}
              height={80}
              loading="lazy"
              draggable={false}
            />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold line-clamp-2 break-words">{name}</h3>
            {event.description && (
              <p className="text-sm text-muted-foreground line-clamp-1">{event.description}</p>
            )}
            {event.registrationLink && (
              <p className="text-xs text-primary truncate mt-1">{event.registrationLink}</p>
            )}
          </div>
          <div className="flex gap-2 basis-full sm:basis-auto shrink-0">
            <Button
              data-testid={`button-edit-event-${event.id}`}
              variant="outline"
              size="sm"
              className="flex-1 min-h-11 sm:min-h-8 sm:flex-none"
              onClick={() => onEdit(event)}
            >
              <Edit className="mr-1 h-3 w-3" /> Edit
            </Button>
            <Button
              data-testid={`button-delete-event-${event.id}`}
              variant="destructive"
              size="sm"
              className="min-h-11 min-w-11 sm:min-h-8 sm:min-w-8"
              aria-label={`Delete ${name}`}
              onClick={() => onDelete(event.id)}
              disabled={deleteDisabled}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function SortableEventList({
  events,
  onReorder,
  reorderDisabled,
  ...actions
}: ActionProps & {
  events: Event[];
  onReorder: (events: Event[]) => void;
  reorderDisabled: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = events.findIndex((e) => e.id === active.id);
    const to = events.findIndex((e) => e.id === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(events, from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={events.map((e) => e.id)} strategy={verticalListSortingStrategy}>
        <p className="text-sm text-muted-foreground mb-3">Drag the handle to reorder flyers.</p>
        <div className="space-y-3">
          {events.map((event) => (
            <SortableEvent key={event.id} event={event} reorderDisabled={reorderDisabled} {...actions} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
