import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Brain,
  MapPin,
  Zap,
  TrendingUp,
  BarChart3,
  Loader2,
  Send,
} from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

/**
 * Intelligence Dashboard — Sprint 5 v4.8.0 (Group D)
 * Hub unificato per le 5 funzionalità di intelligence:
 *  • ML Fingerprinting
 *  • RTT Geolocator
 *  • Energy & CO2
 *  • Predictive Auto-Order
 *  • Cross-Client Benchmarks
 */
export function IntelligenceDashboard({ open, onOpenChange, agentInstanceId }: Props) {
  const [tab, setTab] = useState("fingerprint");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<any>(null);

  // Fingerprint
  const [fpIp, setFpIp] = useState("");

  // RTT
  const [rttTarget, setRttTarget] = useState("");
  const [rttAnchors, setRttAnchors] = useState("192.168.1.1,192.168.1.254");

  // Benchmarks
  const [bmBrand, setBmBrand] = useState("");
  const [bmModel, setBmModel] = useState("");

  async function enqueue(commandType: string, payload: any) {
    setRunning(true);
    setResults(null);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke(
        "agent-remote-commands/enqueue",
        {
          body: {
            agent_instance_id: agentInstanceId,
            command_type: commandType,
            payload,
            requested_by: userData?.user?.id,
            ttl_minutes: 30,
          },
        },
      );
      if (error) throw error;
      toast.success("Comando inviato all'agent. Risultati arriveranno via realtime.");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    } finally {
      setRunning(false);
    }
  }

  async function queryBenchmarks() {
    setRunning(true);
    setResults(null);
    try {
      const params = new URLSearchParams();
      if (bmBrand) params.set("brand", bmBrand);
      if (bmModel) params.set("model", bmModel);

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cross-client-benchmarks/query?${params}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` },
      });
      const data = await resp.json();
      setResults(data);
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    } finally {
      setRunning(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" />
            Intelligence Dashboard — v4.8.0
          </DialogTitle>
          <DialogDescription>
            ML, geolocalizzazione, energia, predizioni e benchmark cross-cliente
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="grid grid-cols-5 w-full">
            <TabsTrigger value="fingerprint" className="gap-1">
              <Brain className="h-4 w-4" /> ML
            </TabsTrigger>
            <TabsTrigger value="rtt" className="gap-1">
              <MapPin className="h-4 w-4" /> Geo RTT
            </TabsTrigger>
            <TabsTrigger value="energy" className="gap-1">
              <Zap className="h-4 w-4" /> Energia
            </TabsTrigger>
            <TabsTrigger value="predict" className="gap-1">
              <TrendingUp className="h-4 w-4" /> Predict
            </TabsTrigger>
            <TabsTrigger value="benchmark" className="gap-1">
              <BarChart3 className="h-4 w-4" /> Benchmark
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[55vh] mt-4">
            {/* === ML Fingerprint === */}
            <TabsContent value="fingerprint" className="space-y-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">ML Device Fingerprinting</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Estrae OUI MAC, banner SNMP, header HTTP e timing TCP per classificare il
                    brand/modello con un classificatore rule-based + ML server-side.
                  </p>
                  <div>
                    <Label>IP del device da analizzare</Label>
                    <Input
                      placeholder="192.168.1.45"
                      value={fpIp}
                      onChange={(e) => setFpIp(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={() => enqueue("ml_fingerprint_extract", { ip: fpIp })}
                    disabled={running || !fpIp}
                  >
                    {running ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    Avvia analisi ML
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* === RTT Geo === */}
            <TabsContent value="rtt" className="space-y-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">RTT Geolocator</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Stima la posizione logica (sito/piano/rack) del device usando il pattern
                    dei tempi di risposta TCP verso ancore note del cliente.
                  </p>
                  <div>
                    <Label>IP target</Label>
                    <Input
                      placeholder="192.168.1.45"
                      value={rttTarget}
                      onChange={(e) => setRttTarget(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Ancore (IP separati da virgola)</Label>
                    <Input
                      placeholder="192.168.1.1,192.168.1.254"
                      value={rttAnchors}
                      onChange={(e) => setRttAnchors(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={() =>
                      enqueue("rtt_geolocate", {
                        target_ip: rttTarget,
                        anchors: rttAnchors
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((ip) => ({ ip, label: ip })),
                      })
                    }
                    disabled={running || !rttTarget}
                  >
                    {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                    Localizza device
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

            {/* === Energy === */}
            <TabsContent value="energy" className="space-y-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Calcolo Energia & CO2</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Calcola consumi kWh, costi (€/kWh = 0,28) e CO2 (factor IT 0,331 kg/kWh)
                    per tutti i device monitorati, basandosi su ore di attività/standby/sleep
                    derivate dagli heartbeat.
                  </p>
                  <Button
                    onClick={() =>
                      enqueue("compute_energy_metrics", {
                        period_days: 30,
                        save_to_db: true,
                      })
                    }
                    disabled={running}
                  >
                    {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                    Calcola ultimi 30 giorni
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    I risultati vengono salvati in <code>agent_energy_metrics</code> e visibili
                    nella dashboard ESG aziendale.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* === Predictive === */}
            <TabsContent value="predict" className="space-y-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Predictive Auto-Order</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Esegue regressione lineare sul trend dei consumabili e propone riordini
                    automatici quando il livello scenderà sotto soglia entro 7 giorni.
                  </p>
                  <Button
                    onClick={() =>
                      enqueue("predict_supplies", {
                        threshold_percent: 15,
                        history_days: 60,
                        create_alerts: true,
                      })
                    }
                    disabled={running}
                  >
                    {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                    Genera previsioni
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Le predizioni che richiedono auto-order generano alert in{" "}
                    <code>agent_alerts</code> con tipo <code>predictive_supply_order</code>.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* === Benchmarks === */}
            <TabsContent value="benchmark" className="space-y-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Cross-Client Benchmarks</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Confronta i tuoi KPI (pagine, errori, uptime, energia, costo) con i
                    percentili anonimi raccolti da tutti gli agent della flotta.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Brand</Label>
                      <Input placeholder="HP" value={bmBrand} onChange={(e) => setBmBrand(e.target.value)} />
                    </div>
                    <div>
                      <Label>Modello (opzionale)</Label>
                      <Input placeholder="LaserJet M404" value={bmModel} onChange={(e) => setBmModel(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={queryBenchmarks} disabled={running} variant="default">
                      {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <BarChart3 className="h-4 w-4 mr-2" />}
                      Query benchmark
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        enqueue("submit_benchmark_snapshot", { lookback_days: 30 })
                      }
                      disabled={running}
                    >
                      <Send className="h-4 w-4 mr-2" />
                      Contribuisci snapshot
                    </Button>
                  </div>

                  {results?.percentiles && (
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary">
                          {results.matched_groups} gruppi · {results.total_samples} sample
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {Object.entries(results.percentiles).map(([k, v]: [string, any]) => (
                          <Card key={k}>
                            <CardContent className="p-3">
                              <p className="text-xs font-medium text-muted-foreground uppercase">
                                {k.replace(/_/g, " ")}
                              </p>
                              {v ? (
                                <div className="text-xs space-y-1 mt-1">
                                  <div>Mediana: <strong>{v.median}</strong></div>
                                  <div>Media: {v.mean}</div>
                                  <div>P25–P75: {v.p25} – {v.p75}</div>
                                  <div>P90: {v.p90}</div>
                                  <div className="text-muted-foreground">n = {v.n}</div>
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground mt-1">Nessun dato</p>
                              )}
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
