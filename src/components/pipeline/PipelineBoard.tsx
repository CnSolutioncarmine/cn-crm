import { useMemo } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
} from "@dnd-kit/core";
import { useState } from "react";
import { PipelineColumn } from "./PipelineColumn";
import { OpportunityCard } from "./OpportunityCard";
import { useMoveOpportunity, OpportunityWithRelations } from "@/hooks/useOpportunities";
import { PipelineWithStages } from "@/hooks/usePipelines";
import { Skeleton } from "@/components/ui/skeleton";

interface PipelineBoardProps {
  pipeline: PipelineWithStages;
  opportunities: OpportunityWithRelations[];
  isLoading: boolean;
  onOpportunityClick: (id: string) => void;
}

export function PipelineBoard({
  pipeline,
  opportunities,
  isLoading,
  onOpportunityClick,
}: PipelineBoardProps) {
  const [activeOpportunity, setActiveOpportunity] = useState<OpportunityWithRelations | null>(null);
  const moveOpportunity = useMoveOpportunity();

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Sort stages by position
  const stages = useMemo(() => {
    return [...(pipeline.pipeline_stages || [])].sort((a, b) => a.position - b.position);
  }, [pipeline.pipeline_stages]);

  // Group opportunities by stage
  const opportunitiesByStage = useMemo(() => {
    const grouped: Record<string, OpportunityWithRelations[]> = {};
    
    stages.forEach(stage => {
      grouped[stage.id] = opportunities
        .filter(o => o.stage_id === stage.id)
        .sort((a, b) => (a.position || 0) - (b.position || 0));
    });
    
    return grouped;
  }, [opportunities, stages]);

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const opportunity = opportunities.find(o => o.id === active.id);
    if (opportunity) {
      setActiveOpportunity(opportunity);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    // Can be used for visual feedback during drag
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveOpportunity(null);

    if (!over) return;

    const opportunityId = active.id as string;
    const overId = over.id as string;

    // Find which stage the item was dropped into
    const targetStage = stages.find(s => s.id === overId);
    
    if (targetStage) {
      const stageOpportunities = opportunitiesByStage[targetStage.id] || [];
      const newPosition = stageOpportunities.length;
      
      moveOpportunity.mutate({
        id: opportunityId,
        stage_id: targetStage.id,
        position: newPosition,
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="min-w-[300px]">
            <Skeleton className="h-8 w-full mb-2" />
            <div className="space-y-2">
              {[...Array(3)].map((_, j) => (
                <Skeleton key={j} className="h-24 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <PipelineColumn
            key={stage.id}
            stage={stage}
            opportunities={opportunitiesByStage[stage.id] || []}
            onOpportunityClick={onOpportunityClick}
          />
        ))}
      </div>

      <DragOverlay>
        {activeOpportunity && (
          <OpportunityCard
            opportunity={activeOpportunity}
            onClick={() => {}}
            isDragging
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}
