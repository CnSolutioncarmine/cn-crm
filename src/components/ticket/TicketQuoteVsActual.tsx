import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Clock, Car, Euro } from "lucide-react";
import { cn } from "@/lib/utils";

interface TicketQuoteVsActualProps {
  ticketId: string;
  laborHours?: number;
  travelKm?: number;
  travelTimeMinutes?: number;
}

export function TicketQuoteVsActual({ ticketId, laborHours, travelKm, travelTimeMinutes }: TicketQuoteVsActualProps) {
  const { data: sessions } = useQuery({
    queryKey: ["ticket_sessions_actual", ticketId],
    queryFn: async () => {
      const { data } = await supabase
        .from("intervention_sessions")
        .select("started_at, ended_at, actual_distance_km, travel_duration_minutes, status")
        .eq("ticket_id", ticketId)
        .eq("status", "completed");
      return data || [];
    },
  });

  if (!sessions || sessions.length === 0) return null;

  // Calculate actuals
  const totalActualMinutes = sessions.reduce((sum, s) => {
    if (s.started_at && s.ended_at) {
      return sum + (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000;
    }
    return sum;
  }, 0);
  const actualHours = Math.round(totalActualMinutes / 60 * 10) / 10;

  const actualKm = sessions.reduce((sum, s) => sum + (s.actual_distance_km || 0), 0);
  const actualTravelMin = sessions.reduce((sum, s) => sum + (s.travel_duration_minutes || 0), 0);

  const estimatedHours = laborHours || 0;
  const estimatedKm = travelKm || 0;
  const estimatedTravelMin = travelTimeMinutes || 0;

  const items = [
    {
      label: "Ore lavoro",
      icon: Clock,
      estimated: estimatedHours,
      actual: actualHours,
      unit: "h",
    },
    {
      label: "KM percorsi",
      icon: Car,
      estimated: Math.round(estimatedKm * 10) / 10,
      actual: Math.round(actualKm * 10) / 10,
      unit: "km",
    },
    {
      label: "Tempo viaggio",
      icon: Car,
      estimated: estimatedTravelMin,
      actual: Math.round(actualTravelMin),
      unit: "min",
    },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Euro className="h-4 w-4" />
          Preventivo vs Consuntivo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {items.map((item) => {
            const diff = item.actual - item.estimated;
            const diffPercent = item.estimated > 0 ? Math.round((diff / item.estimated) * 100) : 0;
            const isOver = diff > 0;
            const isUnder = diff < 0;

            return (
              <div key={item.label} className="flex items-center gap-3">
                <item.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{item.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {item.estimated}{item.unit}
                      </span>
                      <span className="text-xs">→</span>
                      <span className="font-medium">
                        {item.actual}{item.unit}
                      </span>
                    </div>
                  </div>
                  {/* Variance bar */}
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isOver ? "bg-destructive" : isUnder ? "bg-green-500" : "bg-primary"
                        )}
                        style={{
                          width: `${Math.min(100, item.estimated > 0 ? (item.actual / item.estimated) * 100 : 100)}%`,
                        }}
                      />
                    </div>
                    {item.estimated > 0 && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] px-1.5",
                          isOver && "text-destructive border-destructive/30",
                          isUnder && "text-green-600 border-green-300"
                        )}
                      >
                        {isOver ? <TrendingUp className="h-3 w-3 mr-0.5" /> : isUnder ? <TrendingDown className="h-3 w-3 mr-0.5" /> : <Minus className="h-3 w-3 mr-0.5" />}
                        {isOver ? "+" : ""}{diffPercent}%
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
