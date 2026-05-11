import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PipelineStage } from "@/hooks/usePipelines";
import { useDeleteStage } from "@/hooks/usePipelineStages";
import { StageFormDialog } from "./StageFormDialog";
import { GripVertical, Edit, Trash2, Trophy, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface StageListProps {
  pipelineId: string;
  stages: PipelineStage[];
  onReorder: (stages: { id: string; position: number }[]) => void;
}

interface SortableStageItemProps {
  stage: PipelineStage;
  pipelineId: string;
  onEdit: () => void;
  onDelete: () => void;
}

function SortableStageItem({ stage, onEdit, onDelete }: SortableStageItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stage.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center justify-between p-3 rounded-lg border bg-card",
        isDragging && "opacity-50 shadow-lg"
      )}
    >
      <div className="flex items-center gap-3">
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        <div
          className="w-4 h-4 rounded-full"
          style={{ backgroundColor: stage.color || '#6B7280' }}
        />

        <span className="font-medium">{stage.name}</span>

        {stage.is_won_stage && (
          <Badge variant="secondary" className="gap-1 text-green-600">
            <Trophy className="w-3 h-3" />
            Vittoria
          </Badge>
        )}
        {stage.is_lost_stage && (
          <Badge variant="secondary" className="gap-1 text-red-600">
            <XCircle className="w-3 h-3" />
            Perdita
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
          <Edit className="w-4 h-4" />
        </Button>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8 text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

export function StageList({ pipelineId, stages, onReorder }: StageListProps) {
  const deleteStage = useDeleteStage();
  const [editingStage, setEditingStage] = useState<PipelineStage | null>(null);
  const [deleteStageId, setDeleteStageId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = stages.findIndex((s) => s.id === active.id);
      const newIndex = stages.findIndex((s) => s.id === over.id);
      const reordered = arrayMove(stages, oldIndex, newIndex);
      
      onReorder(reordered.map((s, i) => ({ id: s.id, position: i })));
    }
  };

  const handleDelete = async () => {
    if (deleteStageId) {
      await deleteStage.mutateAsync({ id: deleteStageId, pipeline_id: pipelineId });
      setDeleteStageId(null);
    }
  };

  if (!stages.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nessuno stato configurato
      </div>
    );
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={stages.map(s => s.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {stages.map((stage) => (
              <SortableStageItem
                key={stage.id}
                stage={stage}
                pipelineId={pipelineId}
                onEdit={() => setEditingStage(stage)}
                onDelete={() => setDeleteStageId(stage.id)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Edit Stage Dialog */}
      <StageFormDialog
        open={!!editingStage}
        onOpenChange={(open) => !open && setEditingStage(null)}
        pipelineId={pipelineId}
        stage={editingStage}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteStageId} onOpenChange={() => setDeleteStageId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare stato?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. Lo stato verrà eliminato dalla pipeline.
              Non è possibile eliminare stati con opportunità collegate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
