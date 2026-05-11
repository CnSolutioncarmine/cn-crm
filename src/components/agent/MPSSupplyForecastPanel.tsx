import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Droplets, Clock, AlertTriangle, TrendingUp } from "lucide-react";
import { differenceInDays, subDays, format } from "date-fns";
import { it } from "date-fns/locale";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";

interface SupplyForecast {
  deviceId: string;
  serial: string;
  model: string;
  supplyName: string;
  currentLevel: number;
  avgDailyConsumption: number;
  daysRemaining: number;
  estimatedExhaustion: Date;
  confidence: "high" | "medium" | "low";
  dataPoints: number;
  trend: { date: string; level: number }[];
}

export default function MPSSupplyForecastPanel() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: devices = [] } = useQuery({
    queryKey: ["forecast-devices", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache")
        .select("mps_device_id, serial_number, product_model, toner_black, toner_cyan, toner_magenta, toner_yellow")
        .eq("company_id", companyId);
      return data || [];
    },
    enabled: !!companyId,
  });

  // Get supply history for last 90 days
  const deviceIds = devices.map((d: any) => d.mps_device_id);
  const { data: supplyHistory = [] } = useQuery({
    queryKey: ["forecast-supply-history", companyId],
    queryFn: async () => {
      if (deviceIds.length === 0) return [];
      const from = subDays(new Date(), 90).toISOString();
      const { data } = await supabase.from("mps_device_supplies_history")
        .select("mps_device_id, supply_description, level_pct, colorant, recorded_at")
        .eq("company_id", companyId)
        .gte("recorded_at", from)
        .order("recorded_at", { ascending: true });
      return data || [];
    },
    enabled: deviceIds.length > 0,
  });

  const forecasts = useMemo<SupplyForecast[]>(() => {
    const results: SupplyForecast[] = [];

    for (const device of devices) {
      const tonerColors: { name: string; field: string; colorant: string }[] = [
        { name: "Toner Black", field: "toner_black", colorant: "black" },
        { name: "Toner Cyan", field: "toner_cyan", colorant: "cyan" },
        { name: "Toner Magenta", field: "toner_magenta", colorant: "magenta" },
        { name: "Toner Yellow", field: "toner_yellow", colorant: "yellow" },
      ];

      for (const toner of tonerColors) {
        const currentLevel = (device as any)[toner.field];
        if (currentLevel == null || currentLevel > 30) continue; // Only forecast low toner

        // Get historical readings for this supply
        const history = supplyHistory.filter((h: any) =>
          h.mps_device_id === device.mps_device_id &&
          (h.colorant || '').toLowerCase().includes(toner.colorant)
        );

        // Build trend data
        const trend: { date: string; level: number }[] = history.map((h: any) => ({
          date: format(new Date(h.recorded_at), "dd/MM"),
          level: h.level_pct ?? 0,
        }));

        // Calculate consumption rate using linear regression
        let avgDailyConsumption = 0;
        let confidence: "high" | "medium" | "low" = "low";

        if (history.length >= 5) {
          // Use weighted recent data for better accuracy
          const points = history.map((h: any, i: number) => ({
            days: differenceInDays(new Date(h.recorded_at), new Date(history[0].recorded_at)),
            level: h.level_pct ?? 0,
          })).filter((p: any) => p.level > 0);

          if (points.length >= 3) {
            // Linear regression
            const n = points.length;
            const sumX = points.reduce((s: number, p: any) => s + p.days, 0);
            const sumY = points.reduce((s: number, p: any) => s + p.level, 0);
            const sumXY = points.reduce((s: number, p: any) => s + p.days * p.level, 0);
            const sumX2 = points.reduce((s: number, p: any) => s + p.days * p.days, 0);

            const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
            // slope is negative when toner is decreasing
            avgDailyConsumption = Math.abs(slope);

            if (avgDailyConsumption < 0.01) avgDailyConsumption = 0.5; // minimum

            confidence = n >= 20 ? "high" : n >= 10 ? "medium" : "low";
          }
        }

        if (avgDailyConsumption === 0) {
          // Fallback: rough estimate based on current level and typical usage
          avgDailyConsumption = 1.5; // ~1.5% per day average
          confidence = "low";
        }

        const daysRemaining = Math.max(0, Math.round(currentLevel / avgDailyConsumption));
        const estimatedExhaustion = new Date(Date.now() + daysRemaining * 24 * 60 * 60 * 1000);

        results.push({
          deviceId: device.mps_device_id,
          serial: device.serial_number || "—",
          model: device.product_model || "N/A",
          supplyName: toner.name,
          currentLevel,
          avgDailyConsumption: +avgDailyConsumption.toFixed(2),
          daysRemaining,
          estimatedExhaustion,
          confidence,
          dataPoints: history.length,
          trend,
        });
      }
    }

    return results.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [devices, supplyHistory]);

  // Pick the most critical for chart
  const chartForecast = forecasts.length > 0 ? forecasts[0] : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Forecast Consumabili (Storico Reale)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {forecasts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">Nessun consumabile in soglia critica (≤30%)</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dispositivo</TableHead>
                  <TableHead>Consumabile</TableHead>
                  <TableHead>Livello</TableHead>
                  <TableHead>Consumo/gg</TableHead>
                  <TableHead>Stima Esaurimento</TableHead>
                  <TableHead>Giorni</TableHead>
                  <TableHead>Affidabilità</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {forecasts.slice(0, 20).map((f, idx) => (
                  <TableRow key={`${f.deviceId}-${f.supplyName}-${idx}`}>
                    <TableCell>
                      <div>
                        <span className="font-medium text-sm">{f.model}</span>
                        <br />
                        <span className="text-xs text-muted-foreground font-mono">{f.serial}</span>
                      </div>
                    </TableCell>
                    <TableCell>{f.supplyName}</TableCell>
                    <TableCell>
                      <Badge variant={f.currentLevel <= 5 ? "destructive" : f.currentLevel <= 15 ? "secondary" : "outline"}>
                        {f.currentLevel}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">{f.avgDailyConsumption}%</TableCell>
                    <TableCell className="text-xs">
                      {(() => {
                        const d = f.estimatedExhaustion ? new Date(f.estimatedExhaustion) : null;
                        return d && !isNaN(d.getTime())
                          ? format(d, "dd/MM/yyyy", { locale: it })
                          : "—";
                      })()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={f.daysRemaining <= 3 ? "destructive" : f.daysRemaining <= 7 ? "secondary" : "outline"}>
                        {f.daysRemaining} gg
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={f.confidence === "high" ? "default" : f.confidence === "medium" ? "secondary" : "outline"}>
                        {f.confidence} ({f.dataPoints} pt)
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {chartForecast && chartForecast.trend.length > 3 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Trend: {chartForecast.model} — {chartForecast.supplyName}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartForecast.trend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} unit="%" />
                <Tooltip />
                <Line type="monotone" dataKey="level" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Livello %" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
