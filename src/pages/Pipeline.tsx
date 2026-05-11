import { useState, useEffect } from "react";
import { usePipelines, useDefaultPipeline } from "@/hooks/usePipelines";
import { useOpportunities, usePipelineStats } from "@/hooks/useOpportunities";
import { PipelineBoard } from "@/components/pipeline/PipelineBoard";
import { PipelineStats } from "@/components/pipeline/PipelineStats";
import { PipelineSelector } from "@/components/pipeline/PipelineSelector";
import { OpportunityDialog } from "@/components/pipeline/OpportunityDialog";
import { OpportunityDetailSheet } from "@/components/pipeline/OpportunityDetailSheet";
import { Button } from "@/components/ui/button";
import { Plus, Settings } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useUserRole } from "@/hooks/useUserRole";
import { Skeleton } from "@/components/ui/skeleton";

export default function Pipeline() {
  const navigate = useNavigate();
  const { isAdmin } = useUserRole();
  const { data: pipelines, isLoading: pipelinesLoading } = usePipelines();
  const { data: defaultPipeline } = useDefaultPipeline();
  
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  // Set default pipeline when loaded
  useEffect(() => {
    if (!selectedPipelineId && defaultPipeline) {
      setSelectedPipelineId(defaultPipeline.id);
    } else if (!selectedPipelineId && pipelines?.length) {
      setSelectedPipelineId(pipelines[0].id);
    }
  }, [defaultPipeline, pipelines, selectedPipelineId]);

  const { data: opportunities, isLoading: opportunitiesLoading } = useOpportunities(selectedPipelineId);
  const { data: stats } = usePipelineStats(selectedPipelineId);

  const selectedPipeline = pipelines?.find(p => p.id === selectedPipelineId);

  const handleOpportunityClick = (opportunityId: string) => {
    setSelectedOpportunityId(opportunityId);
    setDetailSheetOpen(true);
  };

  if (pipelinesLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-[500px]" />
      </div>
    );
  }

  if (!pipelines?.length) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <p className="text-muted-foreground text-lg">Nessuna pipeline configurata</p>
        {isAdmin && (
          <Button onClick={() => navigate('/pipeline/settings')}>
            <Settings className="w-4 h-4 mr-2" />
            Configura Pipeline
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <PipelineSelector
            pipelines={pipelines}
            selectedId={selectedPipelineId}
            onSelect={setSelectedPipelineId}
          />
          {isAdmin && (
            <Button variant="ghost" size="icon" onClick={() => navigate('/pipeline/settings')}>
              <Settings className="w-4 h-4" />
            </Button>
          )}
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nuova Opportunità
        </Button>
      </div>

      {/* Stats */}
      {stats && <PipelineStats stats={stats} />}

      {/* Kanban Board */}
      {selectedPipeline && (
        <PipelineBoard
          pipeline={selectedPipeline}
          opportunities={opportunities || []}
          isLoading={opportunitiesLoading}
          onOpportunityClick={handleOpportunityClick}
        />
      )}

      {/* Create Dialog */}
      {selectedPipelineId && (
        <OpportunityDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          pipelineId={selectedPipelineId}
        />
      )}

      {/* Detail Sheet */}
      <OpportunityDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        opportunityId={selectedOpportunityId}
      />
    </div>
  );
}
