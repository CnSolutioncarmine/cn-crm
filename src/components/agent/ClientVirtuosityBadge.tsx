import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Award } from "lucide-react";

interface Props {
  clientName: string;
  companyId?: string | null;
}

export function ClientVirtuosityBadge({ clientName, companyId }: Props) {
  const { data } = useQuery({
    queryKey: ["client-virtuosity", clientName, companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("client_consumable_virtuosity_score" as any)
        .select("*")
        .eq("client_name", clientName)
        .maybeSingle();
      return data as any;
    },
    enabled: !!clientName,
  });

  if (!data || data.virtuosity_score === null) return null;

  const score = Number(data.virtuosity_score);
  const variant: "default" | "secondary" | "destructive" =
    score >= 75 ? "default" : score >= 50 ? "secondary" : "destructive";
  const label = score >= 75 ? "Virtuoso" : score >= 50 ? "Medio" : "Spreca";

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant={variant} className="gap-1">
            <Award className="h-3 w-3" />
            {label} • {score}%
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-xs space-y-1">
            <div>Punteggio Virtuosità Consumabili: <strong>{score}/100</strong></div>
            <div>Puntuali: {data.puntuali_count} • Anticipate: {data.anticipate_count} • Molto anticipate: {data.molto_anticipate_count}</div>
            {data.total_waste_cost > 0 && (
              <div>Spreco totale stimato: <strong>€{Number(data.total_waste_cost).toFixed(2)}</strong></div>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
