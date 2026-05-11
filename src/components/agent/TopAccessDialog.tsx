import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Globe, Wifi, Cloud, Loader2, RefreshCw, AlertTriangle, Zap, ChevronRight, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PrinterWebConsoleDialog } from "@/components/agent/PrinterWebConsoleDialog";
import { getPrinterHomePath } from "@/lib/printerHomePaths";

interface TopAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ipAddress: string;
  deviceName?: string;
  mpsDeviceId?: string;
}

export default function TopAccessDialog({ open, onOpenChange, ipAddress, deviceName, mpsDeviceId }: TopAccessDialogProps) {
  const [loading, setLoading] = useState(false);
  const [snapshotHtml, setSnapshotHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [liveProxy, setLiveProxy] = useState<{ agentInstanceId: string } | null>(null);
  const [resolvingLive, setResolvingLive] = useState(false);

  const canUseRemoteAccess = Boolean(mpsDeviceId || ipAddress);
  const defaultLivePath = getPrinterHomePath(deviceName, deviceName);

  const extractUuidAgentInstanceId = (value?: string | null) => {
    if (!value) return null;
    const match = value.match(/^agent-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:-|$)/i);
    return match?.[1] ?? null;
  };

  const resolveRemoteAgentContext = async () => {
    const directAgentId = extractUuidAgentInstanceId(mpsDeviceId);

    if (directAgentId) {
      const { data: agent, error: agentError } = await supabase
        .from("agent_instances")
        .select("id, company_id")
        .eq("id", directAgentId)
        .maybeSingle();

      if (agentError) throw agentError;
      if (agent?.id) {
        return {
          agentInstanceId: agent.id,
          companyId: agent.company_id || null,
        };
      }
    }

    if (mpsDeviceId) {
      const { data: latestReading, error: readingError } = await supabase
        .from("agent_readings_history")
        .select("agent_instance_id, company_id")
        .eq("mps_device_id", mpsDeviceId)
        .order("reading_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (readingError) throw readingError;
      if (latestReading?.agent_instance_id) {
        return {
          agentInstanceId: latestReading.agent_instance_id,
          companyId: latestReading.company_id || null,
        };
      }
    }

    if (ipAddress) {
      const { data: ipReading, error: ipReadingError } = await supabase
        .from("agent_readings_history")
        .select("agent_instance_id, company_id")
        .eq("ip_address", ipAddress)
        .order("reading_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (ipReadingError) throw ipReadingError;
      if (ipReading?.agent_instance_id) {
        return {
          agentInstanceId: ipReading.agent_instance_id,
          companyId: ipReading.company_id || null,
        };
      }
    }

    return null;
  };

  const handleLocalAccess = () => {
    window.open(`http://${ipAddress}`, "_blank");
    onOpenChange(false);
  };

  const handleLiveProxy = async () => {
    setResolvingLive(true);
    setError(null);
    try {
      const ctx = await resolveRemoteAgentContext();
      if (!ctx?.agentInstanceId) {
        throw new Error("Nessun agent disponibile per aprire un tunnel live verso questo dispositivo.");
      }
      setLiveProxy({ agentInstanceId: ctx.agentInstanceId });
      onOpenChange(false);
    } catch (e: any) {
      setError(e?.message || "Impossibile avviare il tunnel live");
    } finally {
      setResolvingLive(false);
    }
  };

  const handleRemoteAccess = async () => {
    setLoading(true);
    setError(null);
    setSnapshotHtml(null);

    try {
      const agentContext = await resolveRemoteAgentContext();

      if (!agentContext?.agentInstanceId) {
        throw new Error("Nessun agent disponibile per questo dispositivo. Verifica che abbia inviato almeno una lettura recente.");
      }

      const { data: proxyReq, error: insertError } = await supabase
        .from("agent_proxy_requests" as any)
        .insert({
          agent_instance_id: agentContext.agentInstanceId,
          company_id: agentContext.companyId,
          target_ip: ipAddress,
          target_path: "/",
          status: "pending",
        } as any)
        .select("id")
        .single();

      if (insertError) throw insertError;

      const requestId = (proxyReq as any).id;
      let attempts = 0;
      const maxAttempts = 30;

      const poll = async (): Promise<void> => {
        attempts++;
        const { data: result } = await supabase
          .from("agent_proxy_requests" as any)
          .select("status, response_html, error_message")
          .eq("id", requestId)
          .single();

        const r = result as any;
        if (r?.status === "completed" && r.response_html) {
          setSnapshotHtml(r.response_html);
          setLoading(false);
          return;
        }
        if (r?.status === "error") {
          setError(r.error_message || "Errore durante il recupero della pagina");
          setLoading(false);
          return;
        }
        if (attempts >= maxAttempts) {
          setError("Timeout: l'agent non ha risposto entro 30 secondi. Verificare che sia online.");
          setLoading(false);
          return;
        }
        await new Promise((res) => setTimeout(res, 1000));
        return poll();
      };

      await poll();
    } catch (err: any) {
      setError(err.message || "Errore durante la richiesta");
      setLoading(false);
    }
  };

  const handleClose = () => {
    setSnapshotHtml(null);
    setError(null);
    setLoading(false);
    onOpenChange(false);
  };

  return (
    <>
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={snapshotHtml ? "max-w-5xl max-h-[90vh]" : "max-w-lg p-0 overflow-hidden"}>
        {!snapshotHtml && !loading && !error ? (
          <>
            {/* Header con gradient */}
            <div className="px-6 pt-6 pb-5 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-b">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0">
                  <Globe className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-semibold leading-tight">
                    Top Access{deviceName ? ` — ${deviceName}` : ""}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Accedi all'interfaccia web della stampante
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <Badge variant="secondary" className="text-[10px] font-mono h-5">
                      {ipAddress}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {/* Opzioni */}
            <div className="p-4 space-y-2">
              {/* Consigliata: Web Proxy live */}
              <button
                onClick={handleLiveProxy}
                disabled={!canUseRemoteAccess || resolvingLive}
                className="group relative w-full text-left rounded-xl border-2 border-primary/40 bg-gradient-to-br from-primary/5 to-transparent p-4 transition-all hover:border-primary hover:shadow-md hover:shadow-primary/10 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-primary/40 disabled:hover:shadow-none"
              >
                <div className="absolute -top-2 left-4">
                  <Badge className="text-[9px] h-4 px-1.5 gap-1 bg-primary hover:bg-primary">
                    <Sparkles className="h-2.5 w-2.5" />
                    CONSIGLIATO
                  </Badge>
                </div>
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/25 transition-colors">
                    {resolvingLive ? (
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    ) : (
                      <Zap className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">Web Proxy live</span>
                      <Badge variant="outline" className="text-[9px] h-4 px-1.5">SPA / TopAccess</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Tunnel WebSocket interattivo. Necessario per Toshiba TopAccess e altre SPA con chiamate API live.
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
                </div>
              </button>

              {/* Accesso remoto snapshot */}
              <button
                onClick={handleRemoteAccess}
                disabled={!canUseRemoteAccess}
                className="group w-full text-left rounded-xl border bg-card p-4 transition-all hover:border-primary/40 hover:bg-accent/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:bg-card"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 group-hover:bg-primary/10 transition-colors">
                    <Cloud className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-sm">Snapshot via Agent</span>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {canUseRemoteAccess
                        ? "Cattura statica della pagina tramite l'agent più recente."
                        : "Non disponibile: dispositivo non collegato a un agent."}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
                </div>
              </button>

              {/* Locale */}
              <button
                onClick={handleLocalAccess}
                className="group w-full text-left rounded-xl border bg-card p-4 transition-all hover:border-primary/40 hover:bg-accent/40"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 group-hover:bg-primary/10 transition-colors">
                    <Wifi className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-sm">Sono sulla rete del cliente</span>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Apre direttamente <span className="font-mono">http://{ipAddress}</span> nel browser.
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 transition-all flex-shrink-0 mt-1" />
                </div>
              </button>
            </div>
          </>
        ) : (
          <div className="p-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Top Access {deviceName ? `— ${deviceName}` : ""}
              </DialogTitle>
            </DialogHeader>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center gap-3 px-6 pb-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              In attesa che l'agent recuperi la pagina...
            </p>
            <Badge variant="secondary">Polling in corso</Badge>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center gap-3 px-6 pb-6">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-sm text-center text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={() => { setError(null); handleRemoteAccess(); }}>
              <RefreshCw className="h-4 w-4 mr-1" />Riprova
            </Button>
          </div>
        )}

        {snapshotHtml && (
          <div className="space-y-2 px-6 pb-6">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-xs">Snapshot da http://{ipAddress}</Badge>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setSnapshotHtml(null); setError(null); }}>
                  ← Indietro
                </Button>
                <Button size="sm" variant="outline" onClick={handleRemoteAccess}>
                  <RefreshCw className="h-3 w-3 mr-1" />Aggiorna
                </Button>
              </div>
            </div>
            {/^[\s\S]*javascript is disabled/i.test(snapshotHtml) && (
              <div className="flex items-start gap-2 p-3 rounded-md border border-warning/40 bg-warning/10">
                <AlertTriangle className="h-4 w-4 text-warning mt-0.5 flex-shrink-0" />
                <div className="text-xs text-foreground">
                  <strong>Pagina SPA (JavaScript richiesto)</strong> — l'interfaccia web di questa stampante è una single-page app
                  che richiede esecuzione di script + chiamate API live verso il dispositivo. Lo snapshot statico non è sufficiente.
                  Usa <strong>"Sono sulla rete del cliente"</strong> per accesso diretto, oppure attiva una sessione di
                  Web Proxy live (tunneling) dall'agent.
                </div>
              </div>
            )}
            <div className="border rounded-lg overflow-hidden bg-background" style={{ height: "70vh" }}>
              <iframe
                srcDoc={snapshotHtml}
                className="w-full h-full"
                sandbox="allow-same-origin allow-scripts allow-forms"
                title="Printer Web UI Snapshot"
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    {liveProxy && (
      <PrinterWebConsoleDialog
        open={!!liveProxy}
        onOpenChange={(v) => { if (!v) setLiveProxy(null); }}
        agentInstanceId={liveProxy.agentInstanceId}
        defaultIp={ipAddress}
        defaultPath={defaultLivePath}
      />
    )}
    </>
  );
}

