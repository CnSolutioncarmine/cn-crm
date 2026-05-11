import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, AlertTriangle, Leaf } from "lucide-react";

interface TonerWasteCardProps {
  mpsDeviceId: string;
}

interface WasteEvent {
  date: string;
  color: string;
  residualPercent: number;
  wastedPercent: number;
  estimatedCost: number;
}

/**
 * Stima il toner sprecato confrontando le sostituzioni rilevate
 * con il livello residuo al momento dello scambio.
 * Sostituzione "precoce" = installazione con livello precedente >20%.
 */
export function TonerWasteCard({ mpsDeviceId }: TonerWasteCardProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["toner-waste", mpsDeviceId],
    queryFn: async () => {
      const { data: history } = await supabase
        .from("agent_readings_history")
        .select("reading_at, toner_black, toner_cyan, toner_magenta, toner_yellow")
        .eq("mps_device_id", mpsDeviceId)
        .order("reading_at", { ascending: true })
        .limit(2000);

      if (!history || history.length < 2) {
        return { events: [] as WasteEvent[], totalCost: 0, totalWastedPercent: 0 };
      }

      // Costo medio toner per colore (€)
      const tonerCost: Record<string, number> = {
        black: 65,
        cyan: 85,
        magenta: 85,
        yellow: 85,
      };

      const colors = ["black", "cyan", "magenta", "yellow"] as const;
      const events: WasteEvent[] = [];

      for (const color of colors) {
        const key = `toner_${color}` as const;
        for (let i = 1; i < history.length; i++) {
          const prev = (history[i - 1] as any)[key];
          const curr = (history[i] as any)[key];
          if (prev == null || curr == null) continue;
          // Detect installation: jump >= 40 punti verso l'alto
          if (curr - prev >= 40 && prev > 20) {
            events.push({
              date: history[i].reading_at,
              color,
              residualPercent: prev,
              wastedPercent: prev,
              estimatedCost: (prev / 100) * tonerCost[color],
            });
          }
        }
      }

      const totalCost = events.reduce((s, e) => s + e.estimatedCost, 0);
      const totalWastedPercent = events.reduce((s, e) => s + e.wastedPercent, 0);
      return { events, totalCost, totalWastedPercent };
    },
  });

  const events = data?.events || [];
  const totalCost = data?.totalCost || 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-amber-600" />
          Spreco Toner Stimato
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Analisi sostituzioni...</div>
        ) : events.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground p-4 bg-green-50 dark:bg-green-950/30 rounded-lg">
            <Leaf className="h-4 w-4 text-green-600" />
            Nessuno spreco rilevato. Sostituzioni eseguite a esaurimento.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
                <div className="text-xs text-muted-foreground">Sostituzioni precoci</div>
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">{events.length}</div>
              </div>
              <div className="p-3 bg-destructive/10 rounded-lg">
                <div className="text-xs text-muted-foreground">Costo sprecato</div>
                <div className="text-2xl font-bold text-destructive">€ {totalCost.toFixed(2)}</div>
              </div>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {events.slice(0, 10).map((e, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded border border-border text-xs">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor:
                          e.color === "black" ? "#1f2937" :
                          e.color === "cyan" ? "#06b6d4" :
                          e.color === "magenta" ? "#ec4899" : "#eab308"
                      }}
                    />
                    <div>
                      <div className="font-medium capitalize">{e.color}</div>
                      <div className="text-muted-foreground">{new Date(e.date).toLocaleDateString("it-IT")}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge variant="destructive" className="text-[10px]">
                      <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                      Buttato {e.wastedPercent}%
                    </Badge>
                    <div className="text-muted-foreground mt-0.5">€ {e.estimatedCost.toFixed(2)}</div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 italic">
              💡 Calcolo basato su salti di livello toner ≥40% con residuo precedente &gt;20%.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
