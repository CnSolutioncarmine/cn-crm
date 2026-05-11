import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot, Wrench, Package, AlertTriangle, RefreshCw, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface AIChecklistItem {
  id: string;
  text: string;
  category: "tool" | "part" | "safety" | "prep";
  checked: boolean;
}

interface TecnicoAIChecklistProps {
  ticketId: string;
  machineBrand?: string;
  machineModel?: string;
  ticketSubject?: string;
  ticketType?: string;
}

export function TecnicoAIChecklist({
  ticketId,
  machineBrand,
  machineModel,
  ticketSubject,
  ticketType,
}: TecnicoAIChecklistProps) {
  const [items, setItems] = useState<AIChecklistItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [hasGenerated, setHasGenerated] = useState(false);

  const generateChecklist = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-ai-checklist", {
        body: {
          machineBrand,
          machineModel,
          ticketSubject,
          ticketType,
        },
      });

      if (error) throw error;

      const checklist: AIChecklistItem[] = (data?.items || []).map((item: any, idx: number) => ({
        id: `ai-${idx}`,
        text: item.text,
        category: item.category || "prep",
        checked: false,
      }));

      setItems(checklist);
      setHasGenerated(true);
    } catch (err) {
      console.error("AI checklist error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleItem = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, checked: !i.checked } : i));
  };

  const completedCount = items.filter(i => i.checked).length;
  const allDone = items.length > 0 && completedCount === items.length;

  const categoryIcon = (cat: string) => {
    switch (cat) {
      case "tool": return <Wrench className="h-3.5 w-3.5 text-blue-500" />;
      case "part": return <Package className="h-3.5 w-3.5 text-emerald-500" />;
      case "safety": return <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />;
      default: return <CheckCircle className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };

  const categoryLabel = (cat: string) => {
    switch (cat) {
      case "tool": return "Attrezzo";
      case "part": return "Ricambio";
      case "safety": return "Sicurezza";
      default: return "Preparazione";
    }
  };

  if (!hasGenerated) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-4">
          <Button
            variant="outline"
            className="w-full"
            onClick={generateChecklist}
            disabled={isLoading}
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Bot className="h-4 w-4 mr-2" />
            )}
            {isLoading ? "Generazione checklist..." : "Genera Checklist Pre-Intervento AI"}
          </Button>
          <p className="text-xs text-muted-foreground text-center mt-2">
            Suggerimenti su attrezzi e ricambi basati su macchina e tipo di guasto
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2 cursor-pointer" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="h-4 w-4" />
            Checklist AI
            {allDone && <CheckCircle className="h-4 w-4 text-green-500" />}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {completedCount}/{items.length}
            </Badge>
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        </div>
      </CardHeader>
      {isExpanded && (
        <CardContent className="space-y-2 pt-0">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "flex items-start gap-3 py-2 px-2 rounded-md transition-colors",
                item.checked && "bg-muted/50"
              )}
              onClick={() => toggleItem(item.id)}
            >
              <Checkbox checked={item.checked} className="mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className={cn("text-sm", item.checked && "line-through text-muted-foreground")}>
                  {item.text}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {categoryIcon(item.category)}
              </div>
            </div>
          ))}
          <Button
            variant="ghost"
            size="sm"
            className="w-full mt-2"
            onClick={(e) => { e.stopPropagation(); generateChecklist(); }}
            disabled={isLoading}
          >
            <RefreshCw className={cn("h-3.5 w-3.5 mr-1", isLoading && "animate-spin")} />
            Rigenera
          </Button>
        </CardContent>
      )}
    </Card>
  );
}
