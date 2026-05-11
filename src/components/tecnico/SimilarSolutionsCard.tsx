import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lightbulb } from "lucide-react";

interface Props { ticketSubject: string; ticketDescription?: string | null; brand?: string | null; model?: string | null; }

export function SimilarSolutionsCard({ ticketSubject, ticketDescription, brand, model }: Props) {
  const query = `${ticketSubject || ""} ${ticketDescription || ""}`.trim().slice(0, 200);
  const { data, isLoading } = useQuery({
    queryKey: ["kb-similar", query, brand, model],
    enabled: query.length > 3,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_kb_solutions" as any, {
        p_query: query, p_brand: brand || null, p_model: model || null, p_limit: 3,
      });
      if (error) throw error;
      return data as any[];
    },
  });
  if (isLoading || !data || data.length === 0) return null;
  return (
    <Card className="border-amber-200 bg-amber-50/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-600" />
          Soluzioni simili dalla Knowledge Base
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {data.map((s) => (
          <div key={s.id} className="text-sm border-l-2 border-amber-400 pl-3 py-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium">{s.machine_brand} {s.machine_model}</span>
              <Badge variant="outline" className="text-xs">{s.success_count}× risolto</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{s.problem_description}</p>
            <p className="text-sm mt-1">{s.solution_summary}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
