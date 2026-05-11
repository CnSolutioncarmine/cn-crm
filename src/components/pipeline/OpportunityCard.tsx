import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OpportunityWithRelations } from "@/hooks/useOpportunities";
import { cn } from "@/lib/utils";
import { Calendar, Building2, GripVertical, FileText } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useOpportunityQuotes } from "@/hooks/useOpportunityQuotes";

interface OpportunityCardProps {
  opportunity: OpportunityWithRelations;
  onClick: () => void;
  isDragging?: boolean;
}

export function OpportunityCard({ opportunity, onClick, isDragging }: OpportunityCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: opportunity.id });

  const { data: linkedQuotes } = useOpportunityQuotes(opportunity.id);
  const hasLinkedQuotes = linkedQuotes && linkedQuotes.length > 0;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const getProbabilityColor = (prob: number) => {
    if (prob >= 70) return "bg-green-500/10 text-green-700 border-green-200";
    if (prob >= 40) return "bg-yellow-500/10 text-yellow-700 border-yellow-200";
    return "bg-red-500/10 text-red-700 border-red-200";
  };

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "cursor-pointer hover:shadow-md transition-all",
        (isDragging || isSortableDragging) && "opacity-50 shadow-lg rotate-2"
      )}
      onClick={onClick}
    >
      <CardContent className="p-3">
        <div className="flex items-start gap-2">
          {/* Drag Handle */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            {/* Title */}
            <p className="font-medium text-sm truncate">{opportunity.title}</p>

            {/* Client */}
            {opportunity.clients && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Building2 className="w-3 h-3" />
                <span className="truncate">{opportunity.clients.company_name}</span>
              </div>
            )}

            {/* Value & Probability */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">
                {formatCurrency(Number(opportunity.estimated_value) || 0)}
              </span>
              <Badge 
                variant="outline" 
                className={cn("text-xs", getProbabilityColor(opportunity.probability || 50))}
              >
                {opportunity.probability || 50}%
              </Badge>
            </div>

            {/* Expected Close Date */}
            {opportunity.expected_close_date && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="w-3 h-3" />
                <span>
                  {format(new Date(opportunity.expected_close_date), "d MMM yyyy", { locale: it })}
                </span>
              </div>
            )}

            {/* Source & Documents Badges */}
            <div className="flex items-center gap-1 flex-wrap">
              {opportunity.source && (
                <Badge variant="secondary" className="text-xs">
                  {opportunity.source}
                </Badge>
              )}
              {hasLinkedQuotes && (
                <Badge variant="outline" className="text-xs flex items-center gap-1">
                  <FileText className="w-3 h-3" />
                  {linkedQuotes.length}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
