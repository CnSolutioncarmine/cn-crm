import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Cpu } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModelSpecsDisplayProps {
  modelId: string | undefined;
}

interface ModelSpec {
  id: string;
  spec_group: string;
  spec_key: string;
  spec_value: string;
  sort_order: number;
}

export default function ModelSpecsDisplay({ modelId }: ModelSpecsDisplayProps) {
  const [open, setOpen] = useState(false);

  const { data: specs = [], isLoading } = useQuery({
    queryKey: ["model-specs-preview", modelId],
    queryFn: async () => {
      if (!modelId) return [];
      const { data, error } = await supabase
        .from("model_specs")
        .select("id, spec_group, spec_key, spec_value, sort_order")
        .eq("model_id", modelId)
        .order("spec_group")
        .order("sort_order");
      if (error) throw error;
      return data as ModelSpec[];
    },
    enabled: !!modelId,
    staleTime: 5 * 60 * 1000,
  });

  if (!modelId || (specs.length === 0 && !isLoading)) return null;

  // Group by spec_group
  const groups: Record<string, ModelSpec[]> = {};
  specs.forEach(s => {
    if (!groups[s.spec_group]) groups[s.spec_group] = [];
    groups[s.spec_group].push(s);
  });

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-colors",
            open ? "bg-primary/5 border-primary/20" : "bg-muted/30 border-border hover:border-primary/30"
          )}
        >
          <Cpu className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="font-medium text-foreground">Scheda Tecnica</span>
          <Badge variant="secondary" className="text-[10px] ml-1">{specs.length} spec</Badge>
          <ChevronDown className={cn("w-3.5 h-3.5 ml-auto text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 rounded-md border bg-muted/20 divide-y">
          {isLoading ? (
            <div className="p-3 text-xs text-muted-foreground text-center">Caricamento specifiche...</div>
          ) : (
            Object.entries(groups).map(([group, items]) => (
              <div key={group} className="p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{group}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
                  {items.map(spec => (
                    <div key={spec.id} className="flex items-baseline gap-1.5 text-xs py-0.5">
                      <span className="text-muted-foreground shrink-0">{spec.spec_key}:</span>
                      <span className="font-medium text-foreground truncate">{spec.spec_value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
