import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { PipelineWithStages, useDeletePipeline, useDuplicatePipeline, useUpdatePipeline } from "@/hooks/usePipelines";
import { MoreVertical, Star, Copy, Trash2, Edit } from "lucide-react";
import { useState } from "react";

interface PipelineListProps {
  pipelines: PipelineWithStages[];
  onEdit: (id: string) => void;
}

export function PipelineList({ pipelines, onEdit }: PipelineListProps) {
  const deletePipeline = useDeletePipeline();
  const duplicatePipeline = useDuplicatePipeline();
  const updatePipeline = useUpdatePipeline();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDelete = async () => {
    if (deleteId) {
      await deletePipeline.mutateAsync(deleteId);
      setDeleteId(null);
    }
  };

  if (!pipelines.length) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Nessuna pipeline configurata. Crea la tua prima pipeline per iniziare.
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {pipelines.map((pipeline) => {
          const stages = [...(pipeline.pipeline_stages || [])].sort((a, b) => a.position - b.position);
          
          return (
            <Card key={pipeline.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{pipeline.name}</CardTitle>
                      {pipeline.is_default && (
                        <Badge variant="secondary" className="gap-1">
                          <Star className="w-3 h-3" />
                          Default
                        </Badge>
                      )}
                    </div>
                    {pipeline.description && (
                      <p className="text-sm text-muted-foreground">{pipeline.description}</p>
                    )}
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onEdit(pipeline.id)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Modifica Stati
                      </DropdownMenuItem>
                      {!pipeline.is_default && (
                        <DropdownMenuItem 
                          onClick={() => updatePipeline.mutate({ id: pipeline.id, is_default: true })}
                        >
                          <Star className="w-4 h-4 mr-2" />
                          Imposta Default
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => duplicatePipeline.mutate(pipeline.id)}>
                        <Copy className="w-4 h-4 mr-2" />
                        Duplica
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        className="text-destructive"
                        onClick={() => setDeleteId(pipeline.id)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Elimina
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                {/* Stage Preview */}
                <div className="flex items-center gap-2 flex-wrap">
                  {stages.map((stage, index) => (
                    <div key={stage.id} className="flex items-center gap-1">
                      <Badge
                        variant="outline"
                        style={{
                          backgroundColor: `${stage.color}20`,
                          borderColor: stage.color || undefined,
                        }}
                      >
                        <div
                          className="w-2 h-2 rounded-full mr-1"
                          style={{ backgroundColor: stage.color || '#6B7280' }}
                        />
                        {stage.name}
                        {stage.is_won_stage && " ✓"}
                        {stage.is_lost_stage && " ✗"}
                      </Badge>
                      {index < stages.length - 1 && (
                        <span className="text-muted-foreground">→</span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex justify-end">
                  <Button variant="outline" size="sm" onClick={() => onEdit(pipeline.id)}>
                    <Edit className="w-4 h-4 mr-2" />
                    Modifica
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare pipeline?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La pipeline e tutti i suoi stati verranno eliminati.
              Le opportunità collegate non potranno essere eliminate.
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
