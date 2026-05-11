import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Lightbulb,
  TrendingUp,
  RefreshCw,
  FileText,
  Check,
  X,
  Clock,
  DollarSign,
  ChevronRight,
} from "lucide-react";
import { useDecisionSuggestions, useUpdateSuggestionStatus, DecisionSuggestion } from "@/hooks/useSystemAlerts";
import { cn } from "@/lib/utils";

const suggestionTypeConfig: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  replace_machine: { icon: RefreshCw, label: "Sostituzione Macchina", color: "text-orange-500" },
  renegotiate_contract: { icon: FileText, label: "Rinegozia Contratto", color: "text-blue-500" },
  increase_maintenance: { icon: TrendingUp, label: "Aumenta Manutenzione", color: "text-green-500" },
  reduce_sla: { icon: Clock, label: "Rivedi SLA", color: "text-yellow-500" },
  upsell_opportunity: { icon: DollarSign, label: "Opportunità Upsell", color: "text-purple-500" },
};

interface DecisionSupportPanelProps {
  entityType?: string;
  entityId?: string;
  compact?: boolean;
}

export function DecisionSupportPanel({ entityType, entityId, compact = false }: DecisionSupportPanelProps) {
  const { data: suggestions, isLoading } = useDecisionSuggestions({ status: "pending" });
  const updateStatus = useUpdateSuggestionStatus();

  const filteredSuggestions = entityType && entityId
    ? (suggestions || []).filter(s => s.entity_type === entityType && s.entity_id === entityId)
    : suggestions || [];

  const displaySuggestions = compact ? filteredSuggestions.slice(0, 3) : filteredSuggestions;

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-4 w-4" />
            Suggerimenti
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (displaySuggestions.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Lightbulb className="h-4 w-4" />
            Suggerimenti AI
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 text-muted-foreground">
            <Lightbulb className="h-6 w-6 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nessun suggerimento attivo</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-yellow-500" />
            Suggerimenti AI
          </div>
          <Badge variant="secondary">{filteredSuggestions.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className={compact ? "h-auto" : "h-[350px]"}>
          <div className="space-y-3">
            {displaySuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                onAccept={() => updateStatus.mutate({ id: suggestion.id, status: "accepted" })}
                onReject={() => updateStatus.mutate({ id: suggestion.id, status: "rejected" })}
                onDefer={() => updateStatus.mutate({ id: suggestion.id, status: "deferred" })}
                isUpdating={updateStatus.isPending}
              />
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

interface SuggestionCardProps {
  suggestion: DecisionSuggestion;
  onAccept: () => void;
  onReject: () => void;
  onDefer: () => void;
  isUpdating: boolean;
}

function SuggestionCard({ suggestion, onAccept, onReject, onDefer, isUpdating }: SuggestionCardProps) {
  const typeConfig = suggestionTypeConfig[suggestion.suggestion_type] || {
    icon: Lightbulb,
    label: suggestion.suggestion_type,
    color: "text-gray-500",
  };
  const Icon = typeConfig.icon;

  const priorityColors: Record<number, string> = {
    1: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    2: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    3: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    4: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    5: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
  };

  return (
    <div className="border rounded-lg p-4 bg-card hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        <div className={cn("p-2 rounded-lg bg-muted shrink-0", typeConfig.color)}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h4 className="font-medium text-sm">{suggestion.title}</h4>
            <Badge className={cn("text-xs", priorityColors[suggestion.priority] || priorityColors[5])}>
              P{suggestion.priority}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mb-2">{typeConfig.label}</p>
          
          {suggestion.rationale && (
            <p className="text-sm text-muted-foreground mb-3">{suggestion.rationale}</p>
          )}

          {suggestion.expected_impact && (
            <div className="bg-muted rounded-lg p-2 mb-3">
              <p className="text-xs font-medium mb-1">Impatto previsto:</p>
              <div className="grid grid-cols-2 gap-1 text-xs">
                {Object.entries(suggestion.expected_impact).map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground capitalize">{key.replace(/_/g, " ")}:</span>
                    <span className="font-medium">{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={onAccept}
              disabled={isUpdating}
              className="h-7 text-xs"
            >
              <Check className="h-3 w-3 mr-1" />
              Accetta
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={onDefer}
              disabled={isUpdating}
              className="h-7 text-xs"
            >
              <Clock className="h-3 w-3 mr-1" />
              Rimanda
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onReject}
              disabled={isUpdating}
              className="h-7 text-xs text-muted-foreground"
            >
              <X className="h-3 w-3 mr-1" />
              Ignora
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
