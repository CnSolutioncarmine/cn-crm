import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bot, Loader2, Package, Plus, AlertCircle, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Suggestion {
  part_number: string;
  description: string;
  reason: string;
  confidence: string;
  category: string;
  consumable_id?: string;
  consumable_name?: string;
  stock?: number;
  warehouses?: { name: string; quantity: number }[];
}

interface TecnicoAIPartsSuggestionsProps {
  ticketId: string;
  onAddPart?: (consumableId: string) => void;
}

export function TecnicoAIPartsSuggestions({ ticketId, onAddPart }: TecnicoAIPartsSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const { toast } = useToast();

  const handleSuggest = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('suggest-spare-parts', {
        body: { ticketId },
      });

      if (fnError) throw fnError;

      setSuggestions(data?.suggestions || []);
      setHasSearched(true);

      if (!data?.suggestions?.length) {
        toast({
          title: "Nessun suggerimento",
          description: "L'AI non ha trovato ricambi specifici per questo problema",
        });
      }
    } catch (err: any) {
      setError(err.message || "Errore nel recupero suggerimenti");
      toast({
        title: "Errore",
        description: "Impossibile ottenere suggerimenti AI",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const confidenceConfig: Record<string, { color: string }> = {
    alta: { color: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400" },
    media: { color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400" },
    bassa: { color: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400" },
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Sparkles className="h-4 w-4" />
          Suggerimenti AI Ricambi
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!hasSearched && (
          <Button
            onClick={handleSuggest}
            disabled={isLoading}
            className="w-full"
            variant="outline"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Bot className="h-4 w-4 mr-2" />
            )}
            {isLoading ? "Analisi in corso..." : "Suggerisci Ricambi con AI"}
          </Button>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            {error}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <div key={i} className="p-3 rounded-lg border bg-muted/30 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{s.description}</p>
                    <p className="text-xs text-muted-foreground font-mono">{s.part_number}</p>
                  </div>
                  <Badge className={confidenceConfig[s.confidence]?.color || ""}>
                    {s.confidence}
                  </Badge>
                </div>
                
                <p className="text-xs text-muted-foreground">{s.reason}</p>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="h-3 w-3 text-muted-foreground" />
                    {s.stock !== undefined ? (
                      <span className={`text-xs font-medium ${s.stock > 0 ? "text-green-600" : "text-destructive"}`}>
                        {s.stock > 0 ? `${s.stock} in magazzino` : "Esaurito"}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Stock N/D</span>
                    )}
                  </div>
                  {s.consumable_id && onAddPart && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => onAddPart(s.consumable_id!)}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Aggiungi
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {hasSearched && suggestions.length === 0 && !error && (
          <p className="text-sm text-muted-foreground text-center py-2">
            Nessun ricambio suggerito per questo problema
          </p>
        )}

        {hasSearched && (
          <Button
            onClick={handleSuggest}
            disabled={isLoading}
            variant="ghost"
            size="sm"
            className="w-full"
          >
            {isLoading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Bot className="h-3 w-3 mr-1" />}
            Rigenera suggerimenti
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
