import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { BarChart3, Send, Loader2, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { AgentCenterContext } from "@/components/agent/control-center/AgentControlCenterShell";

interface BenchmarkResult {
  matched_groups?: number;
  total_samples?: number;
  percentiles?: Record<string, null | {
    n: number; min: number; p25: number; median: number; mean: number; p75: number; p90: number;
  }>;
}

export default function AgentCenterBenchmarks() {
  const ctx = useOutletContext<AgentCenterContext>();
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [results, setResults] = useState<BenchmarkResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [contributing, setContributing] = useState(false);

  async function query() {
    setLoading(true);
    setResults(null);
    try {
      const params = new URLSearchParams();
      if (brand) params.set("brand", brand);
      if (model) params.set("model", model);
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cross-client-benchmarks/query?${params}`;
      const resp = await fetch(url, {
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });
      const data = await resp.json();
      setResults(data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Errore: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  async function contribute() {
    if (!ctx.agent?.id) return;
    setContributing(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: ctx.agent.id,
          command_type: "submit_benchmark_snapshot",
          payload: { lookback_days: 30 },
          requested_by: userData?.user?.id,
          ttl_minutes: 30,
        },
      });
      if (error) throw error;
      toast.success("Snapshot anonimo accodato. Verrà inviato alla flotta.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Errore: ${msg}`);
    } finally {
      setContributing(false);
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            Benchmark cross-cliente
          </h1>
          <p className="text-sm text-muted-foreground">
            Confronta i tuoi KPI con i percentili anonimi della flotta installata
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={contribute} disabled={contributing || !ctx.agent?.id}>
          {contributing ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-2" />}
          Contribuisci snapshot
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Filtra per brand / modello</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <Label className="text-xs">Brand</Label>
              <Input placeholder="HP, Epson, Kyocera..." value={brand} onChange={(e) => setBrand(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Modello (opzionale)</Label>
              <Input placeholder="LaserJet M404" value={model} onChange={(e) => setModel(e.target.value)} />
            </div>
            <Button onClick={query} disabled={loading}>
              {loading ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5 mr-2" />}
              Calcola percentili
            </Button>
          </div>
        </CardContent>
      </Card>

      {results && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Risultati</span>
              <Badge variant="secondary">
                {results.matched_groups || 0} gruppi · {results.total_samples || 0} sample
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!results.percentiles || Object.keys(results.percentiles).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Nessun dato disponibile</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(results.percentiles).map(([k, v]) => (
                  <div key={k} className="rounded-md border p-3 bg-card">
                    <p className="text-xs font-medium uppercase text-muted-foreground tracking-wide flex items-center gap-1.5">
                      <TrendingUp className="h-3 w-3" />
                      {k.replace(/_/g, " ")}
                    </p>
                    {v ? (
                      <div className="mt-2 space-y-1 text-xs">
                        <Row k="Mediana" v={v.median} accent />
                        <Row k="Media" v={v.mean} />
                        <Row k="P25" v={v.p25} />
                        <Row k="P75" v={v.p75} />
                        <Row k="P90" v={v.p90} />
                        <p className="text-muted-foreground pt-1 border-t mt-2">n = {v.n}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-2">Nessun dato</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Row({ k, v, accent }: { k: string; v: number; accent?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${accent ? "font-semibold text-primary" : ""}`}>
      <span>{k}</span>
      <span className="font-mono">{Number(v).toFixed(2)}</span>
    </div>
  );
}
