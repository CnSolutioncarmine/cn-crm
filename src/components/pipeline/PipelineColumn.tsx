import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { OpportunityCard } from "./OpportunityCard";
import { PipelineStage } from "@/hooks/usePipelines";
import { OpportunityWithRelations } from "@/hooks/useOpportunities";
import { cn } from "@/lib/utils";
import { Trophy, XCircle } from "lucide-react";

interface PipelineColumnProps {
  stage: PipelineStage;
  opportunities: OpportunityWithRelations[];
  onOpportunityClick: (id: string) => void;
}

export function PipelineColumn({ stage, opportunities, onOpportunityClick }: PipelineColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage.id,
  });

  const totalValue = opportunities.reduce((sum, o) => sum + (Number(o.estimated_value) || 0), 0);
  const formattedValue = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(totalValue);

  return (
    <div className="flex flex-col min-w-[300px] max-w-[300px]">
      {/* Column Header */}
      <div 
        className="flex items-center justify-between px-3 py-2 rounded-t-lg"
        style={{ backgroundColor: `${stage.color}20` }}
      >
        <div className="flex items-center gap-2">
          <div 
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: stage.color || '#6B7280' }}
          />
          <span className="font-medium text-sm">{stage.name}</span>
          {stage.is_won_stage && <Trophy className="w-3 h-3 text-green-500" />}
          {stage.is_lost_stage && <XCircle className="w-3 h-3 text-red-500" />}
          <span className="text-xs text-muted-foreground bg-background px-1.5 py-0.5 rounded">
            {opportunities.length}
          </span>
        </div>
        <span className="text-xs font-medium">{formattedValue}</span>
      </div>

      {/* Column Content */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 min-h-[400px] p-2 space-y-2 bg-muted/30 rounded-b-lg border border-t-0 transition-colors",
          isOver && "bg-muted/50 border-primary/50"
        )}
      >
        <SortableContext
          items={opportunities.map(o => o.id)}
          strategy={verticalListSortingStrategy}
        >
          {opportunities.map((opportunity) => (
            <OpportunityCard
              key={opportunity.id}
              opportunity={opportunity}
              onClick={() => onOpportunityClick(opportunity.id)}
            />
          ))}
        </SortableContext>

        {opportunities.length === 0 && (
          <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
            Nessuna opportunità
          </div>
        )}
      </div>
    </div>
  );
}
