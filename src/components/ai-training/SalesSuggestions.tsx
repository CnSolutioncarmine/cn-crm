import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Lightbulb,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Edit2,
  Loader2,
  TrendingUp,
  Settings2,
  Zap,
} from "lucide-react";
import {
  usePendingSuggestions,
  useGenerateSuggestions,
  useApplySuggestion,
  useDismissSuggestion,
  SalesStrategySuggestion,
} from "@/hooks/useSalesStrategySuggestions";
import { TRAINING_TYPES } from "@/hooks/useAISalesTraining";
import { AutoApplySettings } from "./AutoApplySettings";
import { SalesTrainingFormDialog } from "./SalesTrainingFormDialog";
import { CreateSalesTrainingInput } from "@/hooks/useAISalesTraining";
import { useCreateSalesTraining } from "@/hooks/useAISalesTraining";

interface SalesSuggestionsProps {
  onApplied?: () => void;
}

export function SalesSuggestions({ onApplied }: SalesSuggestionsProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [editSuggestion, setEditSuggestion] = useState<SalesStrategySuggestion | null>(null);

  const { data: suggestions, isLoading: loadingSuggestions } = usePendingSuggestions();
  const generateMutation = useGenerateSuggestions();
  const applyMutation = useApplySuggestion();
  const dismissMutation = useDismissSuggestion();
  const createTrainingMutation = useCreateSalesTraining();

  const handleApply = async (suggestion: SalesStrategySuggestion) => {
    await applyMutation.mutateAsync(suggestion.id);
    onApplied?.();
  };

  const handleDismiss = async (suggestion: SalesStrategySuggestion) => {
    await dismissMutation.mutateAsync(suggestion.id);
  };

  const handleEditAndApply = (suggestion: SalesStrategySuggestion) => {
    setEditSuggestion(suggestion);
  };

  const handleSubmitEdit = async (data: CreateSalesTrainingInput) => {
    if (editSuggestion) {
      await createTrainingMutation.mutateAsync(data);
      await dismissMutation.mutateAsync(editSuggestion.id);
      setEditSuggestion(null);
      onApplied?.();
    }
  };

  const getTypeInfo = (type: string) => {
    return TRAINING_TYPES.find(t => t.value === type) || TRAINING_TYPES[0];
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 85) return "bg-success/10 text-success border-success/30";
    if (score >= 70) return "bg-warning/10 text-warning border-warning/30";
    return "bg-muted text-muted-foreground";
  };

  const pendingCount = suggestions?.length || 0;

  return (
    <>
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Lightbulb className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      Suggerimenti AI
                      {pendingCount > 0 && (
                        <Badge variant="secondary" className="bg-primary/10 text-primary">
                          {pendingCount} nuovi
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription>
                      L'AI analizza le tue conversazioni e propone nuove strategie
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSettings(!showSettings);
                    }}
                  >
                    <Settings2 className="h-4 w-4 mr-1" />
                    Auto
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      generateMutation.mutate();
                    }}
                    disabled={generateMutation.isPending}
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4 mr-1" />
                    )}
                    Genera
                  </Button>
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="space-y-4">
              {showSettings && (
                <AutoApplySettings onClose={() => setShowSettings(false)} />
              )}

              {loadingSuggestions ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : pendingCount === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">
                    Nessun suggerimento disponibile.
                    <br />
                    Clicca "Genera" per analizzare le conversazioni.
                  </p>
                </div>
              ) : (
                <ScrollArea className="max-h-[400px]">
                  <div className="space-y-3 pr-4">
                    {suggestions?.map((suggestion) => {
                      const typeInfo = getTypeInfo(suggestion.suggestion_type);
                      return (
                        <Card key={suggestion.id} className="border-muted">
                          <CardContent className="p-4">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="outline" className="text-xs">
                                    {typeInfo.icon} {typeInfo.label}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className={`text-xs ${getConfidenceColor(suggestion.confidence_score)}`}
                                  >
                                    <TrendingUp className="h-3 w-3 mr-1" />
                                    {suggestion.confidence_score}%
                                  </Badge>
                                </div>
                                <h4 className="font-medium mb-1">{suggestion.name}</h4>
                                <p className="text-sm text-muted-foreground mb-2">
                                  {suggestion.description}
                                </p>
                                {suggestion.trigger_keywords?.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mb-2">
                                    {suggestion.trigger_keywords.slice(0, 5).map((kw, i) => (
                                      <Badge key={i} variant="secondary" className="text-xs">
                                        {kw}
                                      </Badge>
                                    ))}
                                  </div>
                                )}
                                {suggestion.source_insight && (
                                  <p className="text-xs text-muted-foreground italic">
                                    💡 {suggestion.source_insight}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-col gap-1">
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => handleApply(suggestion)}
                                  disabled={applyMutation.isPending}
                                  className="w-full"
                                >
                                  {applyMutation.isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <>
                                      <Check className="h-4 w-4 mr-1" />
                                      Applica
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleEditAndApply(suggestion)}
                                >
                                  <Edit2 className="h-4 w-4 mr-1" />
                                  Modifica
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDismiss(suggestion)}
                                  disabled={dismissMutation.isPending}
                                >
                                  <X className="h-4 w-4 mr-1" />
                                  Ignora
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Edit Dialog */}
      {editSuggestion && (
        <SalesTrainingFormDialog
          open={!!editSuggestion}
          onOpenChange={(open) => !open && setEditSuggestion(null)}
          training={{
            id: '',
            name: editSuggestion.name,
            description: editSuggestion.description,
            training_type: editSuggestion.suggestion_type,
            trigger_keywords: editSuggestion.trigger_keywords,
            response_template: editSuggestion.response_template,
            products_to_suggest: editSuggestion.products_to_suggest,
            is_active: true,
            priority: 50,
          } as any}
          onSubmit={handleSubmitEdit}
          isLoading={createTrainingMutation.isPending}
        />
      )}
    </>
  );
}
