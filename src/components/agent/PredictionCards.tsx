import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Clock, AlertTriangle, TrendingDown } from "lucide-react";

interface PredictionCardsProps {
  onDeviceClick?: (id: string) => void;
}

export default function PredictionCards({ onDeviceClick }: PredictionCardsProps) {
  const { data: devices = [] } = useQuery({
    queryKey: ["mps-devices-prediction"],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("mps_device_id, serial_number, product_model, customer_description, toner_black, toner_cyan, toner_magenta, toner_yellow, is_offline, ip_address");
      return data || [];
    },
    refetchInterval: 60000,
  });

  // Get recent readings for trend calculation
  const { data: readings = [] } = useQuery({
    queryKey: ["readings-prediction"],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const { data } = await supabase
        .from("agent_readings_history")
        .select("mps_device_id, toner_black, toner_cyan, toner_magenta, toner_yellow, reading_at")
        .gte("reading_at", since.toISOString())
        .order("reading_at", { ascending: true })
        .limit(1000);
      return data || [];
    },
  });

  const predictions = useMemo(() => {
    const results: Array<{
      deviceId: string;
      model: string;
      serial: string;
      client: string;
      supplies: Array<{ name: string; level: number; daysRemaining: number | null; color: string }>;
      minDays: number | null;
      urgency: "critical" | "warning" | "ok";
    }> = [];

    devices.forEach((d: any) => {
      if (d.is_offline) return;
      const deviceReadings = readings.filter((r: any) => r.mps_device_id === d.mps_device_id);
      if (deviceReadings.length < 2) return;

      const supplies: Array<{ name: string; level: number; daysRemaining: number | null; color: string }> = [];

      const tonerKeys = [
        { key: "toner_black", name: "Nero", color: "bg-gray-800" },
        { key: "toner_cyan", name: "Ciano", color: "bg-cyan-500" },
        { key: "toner_magenta", name: "Magenta", color: "bg-pink-500" },
        { key: "toner_yellow", name: "Giallo", color: "bg-yellow-400" },
      ];

      tonerKeys.forEach(({ key, name, color }) => {
        const currentLevel = d[key];
        if (currentLevel == null) return;

        const vals = deviceReadings
          .filter((r: any) => r[key] != null)
          .map((r: any) => ({ t: new Date(r.reading_at).getTime(), v: r[key] }));

        let daysRemaining: number | null = null;
        if (vals.length >= 2 && vals[0].v > vals[vals.length - 1].v) {
          const days = (vals[vals.length - 1].t - vals[0].t) / (1000 * 60 * 60 * 24);
          const rate = (vals[0].v - vals[vals.length - 1].v) / days;
          if (rate > 0) daysRemaining = Math.round(currentLevel / rate);
        }

        supplies.push({ name, level: currentLevel, daysRemaining, color });
      });

      if (supplies.length === 0) return;

      const minDays = supplies.reduce<number | null>((min, s) => {
        if (s.daysRemaining == null) return min;
        return min == null ? s.daysRemaining : Math.min(min, s.daysRemaining);
      }, null);

      const urgency = minDays != null && minDays <= 3 ? "critical" : minDays != null && minDays <= 7 ? "warning" : "ok";

      if (urgency !== "ok" || supplies.some(s => s.level <= 15)) {
        results.push({
          deviceId: d.mps_device_id,
          model: d.product_model || "—",
          serial: d.serial_number || "—",
          client: d.customer_description || "—",
          supplies,
          minDays,
          urgency,
        });
      }
    });

    return results.sort((a, b) => {
      if (a.urgency === "critical" && b.urgency !== "critical") return -1;
      if (b.urgency === "critical" && a.urgency !== "critical") return 1;
      if (a.minDays == null) return 1;
      if (b.minDays == null) return -1;
      return a.minDays - b.minDays;
    });
  }, [devices, readings]);

  if (predictions.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Clock className="h-4 w-4" />🔮 Previsione esaurimento consumabili ({predictions.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3 max-h-[400px] overflow-y-auto">
          {predictions.map((p) => (
            <div
              key={p.deviceId}
              className={`p-3 rounded-lg border cursor-pointer hover:bg-accent/50 transition-colors ${
                p.urgency === "critical" ? "border-destructive/50 bg-destructive/5" : p.urgency === "warning" ? "border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10" : ""
              }`}
              onClick={() => onDeviceClick?.(p.deviceId)}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="min-w-0">
                  <span className="font-medium text-sm">{p.model}</span>
                  <span className="text-xs text-muted-foreground ml-2">{p.client}</span>
                </div>
                {p.minDays != null && (
                  <Badge variant={p.urgency === "critical" ? "destructive" : p.urgency === "warning" ? "secondary" : "outline"} className="flex-shrink-0">
                    {p.urgency === "critical" ? <AlertTriangle className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
                    ~{p.minDays}gg
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {p.supplies.map((s) => (
                  <div key={s.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{s.name}</span>
                      <span className="font-mono">{s.level}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full ${s.level <= 5 ? "bg-destructive" : s.level <= 15 ? "bg-yellow-500" : s.color}`}
                        style={{ width: `${Math.max(s.level, 2)}%` }}
                      />
                    </div>
                    {s.daysRemaining != null && (
                      <p className="text-[10px] text-muted-foreground text-center">~{s.daysRemaining}gg</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
