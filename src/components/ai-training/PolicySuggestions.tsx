import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Lightbulb, Plus, RefreshCw, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { POLICY_TYPE_LABELS, AIPolicyType } from "@/hooks/useAIPolicies";

interface PolicySuggestion {
  name: string;
  description: string;
  policy_type: AIPolicyType;
  suggested_content: string;
  applies_to_contract_types?: string[];
  reason: string;
}

interface PolicySuggestionsProps {
  companyId: string | null;
  onUseSuggestion: (suggestion: PolicySuggestion) => void;
}

export function PolicySuggestions({ companyId, onUseSuggestion }: PolicySuggestionsProps) {
  const [suggestions, setSuggestions] = useState<PolicySuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadSuggestions = async () => {
    if (!companyId) {
      toast.error("Company ID non disponibile");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-policy-assistant', {
        body: { action: 'suggest', companyId }
      });

      if (error) throw error;

      setSuggestions(data.suggestions || []);
      setHasLoaded(true);

      if (data.suggestions?.length === 0) {
        toast.info("Nessun suggerimento disponibile al momento");
      }
    } catch (error) {
      console.error("Error loading suggestions:", error);
      toast.error("Errore nel caricamento dei suggerimenti");
    } finally {
      setIsLoading(false);
    }
  };

  if (!hasLoaded) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-8">
          <Lightbulb className="h-10 w-10 text-muted-foreground mb-4" />
          <h3 className="font-medium mb-2">Suggerimenti Policy AI</h3>
          <p className="text-sm text-muted-foreground text-center mb-4 max-w-md">
            L'AI analizzerà le conversazioni passate e suggerirà nuove policy 
            per migliorare le risposte dell'assistente
          </p>
          <Button onClick={loadSuggestions} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Analisi in corso...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Genera Suggerimenti
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="h-5 w-5 text-primary" />
              Suggerimenti Policy
            </CardTitle>
            <CardDescription>
              Policy consigliate basate sull'analisi delle conversazioni
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={loadSuggestions} disabled={isLoading}>
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {suggestions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun suggerimento disponibile. Le policy esistenti coprono già gli scenari comuni.
          </p>
        ) : (
          suggestions.map((suggestion, index) => {
            const typeInfo = POLICY_TYPE_LABELS[suggestion.policy_type];
            return (
              <div 
                key={index} 
                className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span>{typeInfo?.icon || '📝'}</span>
                      <h4 className="font-medium text-sm">{suggestion.name}</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-2">
                      {suggestion.description}
                    </p>
                    <div className="flex flex-wrap gap-1 mb-2">
                      <Badge variant="outline" className="text-xs">
                        {typeInfo?.label || suggestion.policy_type}
                      </Badge>
                      {suggestion.applies_to_contract_types?.map(ct => (
                        <Badge key={ct} variant="secondary" className="text-xs">
                          {ct}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground italic">
                      💡 {suggestion.reason}
                    </p>
                  </div>
                  <Button 
                    size="sm" 
                    onClick={() => onUseSuggestion(suggestion)}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Usa
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
