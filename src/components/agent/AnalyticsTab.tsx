import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { BarChart3, TrendingUp, Printer, AlertTriangle } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { it } from "date-fns/locale";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["hsl(var(--primary))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export default function AnalyticsTab() {
  const [months, setMonths] = useState("6");

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-devices-analytics"],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("mps_device_id, serial_number, product_brand, product_model, customer_description, counter_mono, counter_color, toner_black, toner_cyan, toner_magenta, toner_yellow, page_coverage, color_coverage, ip_address, device_status, is_offline");
      return data || [];
    },
  });

  const { data: readings = [] } = useQuery({
    queryKey: ["readings-analytics", months],
    queryFn: async () => {
      const since = subMonths(new Date(), parseInt(months));
      const { data } = await supabase
        .from("agent_readings_history")
        .select("mps_device_id, counter_mono, counter_color, reading_at")
        .gte("reading_at", since.toISOString())
        .order("reading_at", { ascending: true })
        .limit(1000);
      return data || [];
    },
  });

  // Monthly volume chart data
  const monthlyData = useMemo(() => {
    const byMonth: Record<string, { mono: number; color: number; month: string }> = {};
    const grouped: Record<string, any[]> = {};

    readings.forEach((r: any) => {
      const key = r.mps_device_id;
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(r);
    });

    Object.values(grouped).forEach((deviceReadings) => {
      deviceReadings.sort((a: any, b: any) => new Date(a.reading_at).getTime() - new Date(b.reading_at).getTime());
      for (let i = 1; i < deviceReadings.length; i++) {
        const prev = deviceReadings[i - 1];
        const curr = deviceReadings[i];
        const monthKey = format(new Date(curr.reading_at), "yyyy-MM");
        const monthLabel = format(new Date(curr.reading_at), "MMM yyyy", { locale: it });
        if (!byMonth[monthKey]) byMonth[monthKey] = { mono: 0, color: 0, month: monthLabel };
        const monoDiff = (curr.counter_mono || 0) - (prev.counter_mono || 0);
        const colorDiff = (curr.counter_color || 0) - (prev.counter_color || 0);
        if (monoDiff > 0 && monoDiff < 100000) byMonth[monthKey].mono += monoDiff;
        if (colorDiff > 0 && colorDiff < 100000) byMonth[monthKey].color += colorDiff;
      }
    });

    return Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
  }, [readings]);

  // Top consumers
  const topConsumers = useMemo(() => {
    return [...devices]
      .map((d: any) => ({
        name: d.customer_description || d.product_model || d.serial_number || "N/D",
        model: d.product_model,
        total: (d.counter_mono || 0) + (d.counter_color || 0),
        mono: d.counter_mono || 0,
        color: d.counter_color || 0,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [devices]);

  // Brand distribution
  const brandDist = useMemo(() => {
    const counts: Record<string, number> = {};
    devices.forEach((d: any) => {
      const brand = d.product_brand || "Altro";
      counts[brand] = (counts[brand] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [devices]);

  // Print policy analysis
  const policyAnalysis = useMemo(() => {
    const highCoverage = devices.filter((d: any) => d.page_coverage != null && d.page_coverage > 5);
    const unnecessaryColor = devices.filter((d: any) => {
      if (!d.counter_color || !d.counter_mono) return false;
      const colorRatio = d.counter_color / (d.counter_mono + d.counter_color);
      return colorRatio > 0.5 && d.counter_color > 1000;
    });
    const lowTonerDevices = devices.filter((d: any) =>
      [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].some((v: any) => v != null && v <= 10)
    );
    return { highCoverage, unnecessaryColor, lowTonerDevices };
  }, [devices]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />Analisi Fleet
        </h3>
        <Select value={months} onValueChange={setMonths}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="3">Ultimi 3 mesi</SelectItem>
            <SelectItem value="6">Ultimi 6 mesi</SelectItem>
            <SelectItem value="12">Ultimo anno</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">{devices.length}</div>
          <div className="text-xs text-muted-foreground">Dispositivi totali</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold">{devices.filter((d: any) => !d.is_offline).length}</div>
          <div className="text-xs text-muted-foreground">Online</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold text-yellow-600">{policyAnalysis.lowTonerDevices.length}</div>
          <div className="text-xs text-muted-foreground">Toner basso</div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <div className="text-2xl font-bold text-orange-500">{policyAnalysis.highCoverage.length}</div>
          <div className="text-xs text-muted-foreground">Copertura alta (&gt;5%)</div>
        </CardContent></Card>
      </div>

      {/* Monthly volumes chart */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">📊 Volumi di stampa mensili</CardTitle></CardHeader>
        <CardContent>
          {monthlyData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Dati insufficienti per generare il grafico. Servono almeno 2 letture.</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="month" className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip />
                <Legend />
                <Bar dataKey="mono" name="Mono" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="color" name="Colore" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Top consumers */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">🏆 Top 10 dispositivi per volume</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {topConsumers.map((c, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <span className="font-mono text-xs w-6 text-muted-foreground">{i + 1}.</span>
                  <div className="flex-1 min-w-0 truncate">{c.name}</div>
                  <span className="font-mono text-xs">{c.total.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Brand distribution */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">🏭 Distribuzione brand</CardTitle></CardHeader>
          <CardContent>
            {brandDist.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Nessun dato</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={brandDist} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`}>
                    {brandDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Print policy analysis */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2">🖨️ Analisi politiche di stampa</CardTitle></CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <h4 className="text-sm font-medium flex items-center gap-1">
                <AlertTriangle className="h-4 w-4 text-orange-500" />Copertura alta ({policyAnalysis.highCoverage.length})
              </h4>
              <p className="text-xs text-muted-foreground">Dispositivi con copertura pagina &gt;5% (potenziale spreco toner)</p>
              {policyAnalysis.highCoverage.slice(0, 5).map((d: any, i: number) => (
                <div key={i} className="text-xs flex justify-between">
                  <span className="truncate">{d.product_model || d.serial_number}</span>
                  <Badge variant="secondary">{d.page_coverage}%</Badge>
                </div>
              ))}
              {policyAnalysis.highCoverage.length === 0 && <p className="text-xs text-muted-foreground">✓ Nessun dispositivo anomalo</p>}
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium flex items-center gap-1">
                <Printer className="h-4 w-4 text-blue-500" />Uso colore elevato ({policyAnalysis.unnecessaryColor.length})
              </h4>
              <p className="text-xs text-muted-foreground">Dispositivi con &gt;50% stampe a colori</p>
              {policyAnalysis.unnecessaryColor.slice(0, 5).map((d: any, i: number) => {
                const ratio = Math.round(((d.counter_color || 0) / ((d.counter_mono || 0) + (d.counter_color || 0))) * 100);
                return (
                  <div key={i} className="text-xs flex justify-between">
                    <span className="truncate">{d.product_model || d.serial_number}</span>
                    <Badge variant="secondary">{ratio}% colore</Badge>
                  </div>
                );
              })}
              {policyAnalysis.unnecessaryColor.length === 0 && <p className="text-xs text-muted-foreground">✓ Uso colore nella norma</p>}
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium flex items-center gap-1">
                <TrendingUp className="h-4 w-4 text-green-500" />Suggerimenti
              </h4>
              <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                {policyAnalysis.highCoverage.length > 0 && <li>Valutare impostazioni qualità bozza per {policyAnalysis.highCoverage.length} dispositivi</li>}
                {policyAnalysis.unnecessaryColor.length > 0 && <li>Impostare stampa B/N predefinita per {policyAnalysis.unnecessaryColor.length} dispositivi</li>}
                {policyAnalysis.lowTonerDevices.length > 0 && <li>Pianificare ordine toner per {policyAnalysis.lowTonerDevices.length} dispositivi</li>}
                {policyAnalysis.highCoverage.length === 0 && policyAnalysis.unnecessaryColor.length === 0 && <li>✓ Nessuna anomalia rilevata. Fleet ottimizzata!</li>}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
