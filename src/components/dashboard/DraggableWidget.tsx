import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import { GripVertical, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DraggableWidgetProps {
  id: string;
  children: React.ReactNode;
  isEditing: boolean;
  onRemove?: () => void;
  onSettings?: () => void;
  title?: string;
}

export function DraggableWidget({
  id,
  children,
  isEditing,
  onRemove,
  onSettings,
  title,
}: DraggableWidgetProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative",
        isDragging && "opacity-50 z-50",
        isEditing && "ring-2 ring-primary/20 rounded-lg"
      )}
    >
      {isEditing && (
        <div className="absolute -top-3 left-0 right-0 flex items-center justify-between bg-primary/10 backdrop-blur-sm px-2 py-1 rounded-t-lg z-10">
          <div
            {...attributes}
            {...listeners}
            className="flex items-center gap-2 cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="w-4 h-4 text-muted-foreground" />
            {title && (
              <span className="text-xs font-medium text-muted-foreground">
                {title}
              </span>
            )}
          </div>
          <div className="flex gap-1">
            {onSettings && (
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                onClick={onSettings}
              >
                <Settings className="w-3 h-3" />
              </Button>
            )}
            {onRemove && (
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6 hover:text-destructive"
                onClick={onRemove}
              >
                <X className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
      )}
      <div className={cn(isEditing && "mt-4")}>{children}</div>
    </div>
  );
}
