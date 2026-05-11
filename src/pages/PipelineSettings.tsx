import { useState } from "react";
import { usePipelines } from "@/hooks/usePipelines";
import { PipelineList } from "@/components/pipeline/settings/PipelineList";
import { PipelineFormDialog } from "@/components/pipeline/settings/PipelineFormDialog";
import { StageEditor } from "@/components/pipeline/settings/StageEditor";
import { Button } from "@/components/ui/button";
import { Plus, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";

export default function PipelineSettings() {
  const navigate = useNavigate();
  const { data: pipelines, isLoading } = usePipelines();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingPipelineId, setEditingPipelineId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  // If editing a specific pipeline, show stage editor
  if (editingPipelineId) {
    return (
      <StageEditor
        pipelineId={editingPipelineId}
        onBack={() => setEditingPipelineId(null)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/pipeline')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold">Gestione Pipeline</h2>
            <p className="text-sm text-muted-foreground">
              Configura le pipeline e i loro stati
            </p>
          </div>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Pipeline
        </Button>
      </div>

      {/* Pipeline List */}
      <PipelineList
        pipelines={pipelines || []}
        onEdit={(id) => setEditingPipelineId(id)}
      />

      {/* Create Dialog */}
      <PipelineFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
