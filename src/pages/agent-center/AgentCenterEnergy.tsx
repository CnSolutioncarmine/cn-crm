import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Construction, Zap, Leaf, Euro, RefreshCw, Send, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

interface Props {
  title: string;
  subtitle: string;
  feature?: string;
}

export function AgentCenterPlaceholderPage({ title, subtitle, feature }: Props) {
  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <Card>
        <CardContent className="py-16 text-center">
          <Construction className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="font-medium">{feature || "In arrivo nello Sprint UX-2"}</p>
          <p className="text-sm text-muted-foreground mt-1">
            Questa sezione verrà attivata nel prossimo loop di sviluppo.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

interface EnergyRow {
  id: string;
  device_brand: string | null;
  device_model: string | null;
  printer_serial: string | null;
  estimated_kwh: number | null;
  estimated_co2_kg: number | null;
  estimated_cost_eur: number | null;
  period_start: string;
  period_end: string;
  computed_at: string;
}

export default function AgentCenterEnergy() {
  const ctx = useOutletContext<AgentCenterContext>();
  const [rows, setRows] = useState<EnergyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);

  const fetchData = async () => {
    if (!ctx.agent?.id) return;
    setLoading(true);
    const { data } = await supabase
      .from("agent_energy_metrics")
      .select("id, device_brand, device_model, printer_serial, estimated_kwh, estimated_co2_kg, estimated_cost_eur, period_start, period_end, computed_at")
      .eq("agent_instance_id", ctx.agent.id)
      .order("computed_at", { ascending: false })
      .limit(100);
    setRows((data || []) as EnergyRow[]);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [ctx.agent?.id]);

  const totalKwh  = rows.reduce((a, r) => a + (Number(r.estimated_kwh) || 0), 0);
  const totalCo2  = rows.reduce((a, r) => a + (Number(r.estimated_co2_kg) || 0), 0);
  const totalCost = rows.reduce((a, r) => a + (Number(r.estimated_cost_eur) || 0), 0);

  // aggregate by device for chart
  const byDevice = new Map<string, { name: string; kwh: number; co2: number; cost: number }>();
  for (const r of rows) {
    const k = r.printer_serial || `${r.device_brand}-${r.device_model}` || "n/a";
    const cur = byDevice.get(k) || {
      name: `${r.device_brand || "?"} ${r.device_model || ""}`.trim() || k.slice(0, 12),
      kwh: 0, co2: 0, cost: 0,
    };
    cur.kwh  += Number(r.estimated_kwh) || 0;
    cur.co2  += Number(r.estimated_co2_kg) || 0;
    cur.cost += Number(r.estimated_cost_eur) || 0;
    byDevice.set(k, cur);
  }
  const chartData = Array.from(byDevice.values())
    .sort((a, b) => b.kwh - a.kwh)
    .slice(0, 10)
    .map((d) => ({ ...d, kwh: +d.kwh.toFixed(2), co2: +d.co2.toFixed(2), cost: +d.cost.toFixed(2) }));

  async function recomputeNow() {
    if (!ctx.agent?.id) return;
    setComputing(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: ctx.agent.id,
          command_type: "compute_energy_metrics",
          payload: { period_days: 30, save_to_db: true },
          requested_by: userData?.user?.id,
          ttl_minutes: 30,
        },
      });
      if (error) throw error;
      toast.success("Calcolo energia richiesto. Risultati disponibili a breve.");
      setTimeout(fetchData, 4000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Errore: ${msg}`);
    } finally {
      setComputing(false);
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Zap className="h-6 w-6 text-success" />
            Energy &amp; Sostenibilità
          </h1>
          <p className="text-sm text-muted-foreground">kWh, costi e CO₂ per dispositivo · ultimi 30 giorni</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-2 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
          <Button size="sm" onClick={recomputeNow} disabled={computing || !ctx.agent?.id}>
            {computing ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-2" />}
            Ricalcola ora
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPI icon={Zap} label="Energia totale" value={`${totalKwh.toFixed(1)} kWh`} accent="from-amber-500/20 to-amber-500/5" />
        <KPI icon={Leaf} label="CO₂ emessa" value={`${totalCo2.toFixed(1)} kg`} accent="from-success/20 to-success/5" />
        <KPI icon={Euro} label="Costo stimato" value={`€ ${totalCost.toFixed(2)}`} accent="from-blue-500/20 to-blue-500/5" />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Top 10 dispositivi per consumo</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              {loading ? "Caricamento..." : "Nessun dato. Avvia un calcolo con 'Ricalcola ora'."}
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="kwh" fill="hsl(var(--primary))" name="kWh" />
                <Bar dataKey="co2" fill="hsl(var(--success))" name="kg CO₂" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Dettaglio misurazioni recenti</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-2 pr-2">Device</th>
                  <th className="py-2 pr-2">Periodo</th>
                  <th className="py-2 pr-2 text-right">kWh</th>
                  <th className="py-2 pr-2 text-right">kg CO₂</th>
                  <th className="py-2 pr-2 text-right">€</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 30).map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-2 pr-2">
                      <div className="font-medium">{r.device_brand} {r.device_model}</div>
                      <div className="text-muted-foreground font-mono text-[10px]">{r.printer_serial}</div>
                    </td>
                    <td className="py-2 pr-2 text-muted-foreground">
                      {safeDate(r.period_start)} → {safeDate(r.period_end)}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono">{Number(r.estimated_kwh || 0).toFixed(2)}</td>
                    <td className="py-2 pr-2 text-right font-mono">{Number(r.estimated_co2_kg || 0).toFixed(2)}</td>
                    <td className="py-2 pr-2 text-right font-mono">{Number(r.estimated_cost_eur || 0).toFixed(2)}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={5} className="text-center py-6 text-muted-foreground">Nessuna misurazione</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KPI({ icon: Icon, label, value, accent }: { icon: typeof Zap; label: string; value: string; accent: string }) {
  return (
    <Card className={`overflow-hidden bg-gradient-to-br ${accent}`}>
      <CardContent className="p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold mt-1">{value}</p>
        </div>
        <Icon className="h-8 w-8 text-muted-foreground/40" />
      </CardContent>
    </Card>
  );
}

function safeDate(s: string) {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" });
}
