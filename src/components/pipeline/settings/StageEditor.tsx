import { useState } from "react";
import { usePipelineDetails, useUpdatePipeline } from "@/hooks/usePipelines";
import { usePipelineStages, useReorderStages } from "@/hooks/usePipelineStages";
import { StageList } from "./StageList";
import { StageFormDialog } from "./StageFormDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Plus, Save } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useForm } from "react-hook-form";
import { useEffect } from "react";

interface StageEditorProps {
  pipelineId: string;
  onBack: () => void;
}

export function StageEditor({ pipelineId, onBack }: StageEditorProps) {
  const { data: pipeline, isLoading } = usePipelineDetails(pipelineId);
  const { data: stages } = usePipelineStages(pipelineId);
  const updatePipeline = useUpdatePipeline();
  const reorderStages = useReorderStages();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: {
      name: "",
      description: "",
      is_default: false,
    },
  });

  useEffect(() => {
    if (pipeline) {
      reset({
        name: pipeline.name,
        description: pipeline.description || "",
        is_default: pipeline.is_default || false,
      });
    }
  }, [pipeline, reset]);

  const onSave = async (data: { name: string; description: string; is_default: boolean }) => {
    await updatePipeline.mutateAsync({
      id: pipelineId,
      name: data.name,
      description: data.description || undefined,
      is_default: data.is_default,
    });
  };

  const handleReorder = (reorderedStages: { id: string; position: number }[]) => {
    reorderStages.mutate({
      pipeline_id: pipelineId,
      stages: reorderedStages,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!pipeline) {
    return <div>Pipeline non trovata</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold">Modifica Pipeline</h2>
          <p className="text-sm text-muted-foreground">{pipeline.name}</p>
        </div>
      </div>

      {/* Pipeline Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dettagli Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSave)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome *</Label>
                <Input id="name" {...register("name")} />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="is_default">Pipeline Predefinita</Label>
                <Switch
                  id="is_default"
                  checked={watch("is_default")}
                  onCheckedChange={(checked) => reset({ ...watch(), is_default: checked })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Descrizione</Label>
              <Textarea id="description" rows={2} {...register("description")} />
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={updatePipeline.isPending}>
                <Save className="w-4 h-4 mr-2" />
                {updatePipeline.isPending ? "Salvataggio..." : "Salva Modifiche"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Stages */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Stati della Pipeline</CardTitle>
            <Button size="sm" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi Stato
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <StageList
            pipelineId={pipelineId}
            stages={stages || []}
            onReorder={handleReorder}
          />
          <p className="text-xs text-muted-foreground mt-4">
            💡 Trascina gli stati per riordinarli. Deve esserci almeno uno stato "Vinto" e uno "Perso".
          </p>
        </CardContent>
      </Card>

      {/* Create Stage Dialog */}
      <StageFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        pipelineId={pipelineId}
        nextPosition={(stages?.length || 0)}
      />
    </div>
  );
}
