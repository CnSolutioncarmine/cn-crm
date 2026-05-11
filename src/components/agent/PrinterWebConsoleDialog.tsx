/**
 * PrinterWebConsoleDialog — Sprint 2 v4.5.0 (Group A.1)
 * 
 * Apre la console web della stampante (es. EWS HP, TopAccess Toshiba)
 * tramite tunnel agent in iframe sandbox.
 */

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, ExternalLink, X, Globe, Monitor } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  agentInstanceId: string;
  defaultIp?: string;
  /** Path iniziale da aprire nella console (es. `/PRESENTATION/HTML/TOP/INDEX.HTML` per Epson). */
  defaultPath?: string;
}

export function PrinterWebConsoleDialog({ open, onOpenChange, agentInstanceId, defaultIp, defaultPath }: Props) {
  const [targetIp, setTargetIp] = useState(defaultIp || "");
  const [targetPort, setTargetPort] = useState(443);
  const [protocol, setProtocol] = useState<"http" | "https">("https");
  // Traccia se l'utente ha modificato manualmente la porta: in tal caso non
  // sovrascriviamo il valore quando cambia il protocollo.
  const [portTouched, setPortTouched] = useState(false);
  const [ttl, setTtl] = useState(60);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<{ session_token: string; ws_url: string; expires_at: string } | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [openedExternally, setOpenedExternally] = useState(false);

  useEffect(() => {
    if (defaultIp) setTargetIp(defaultIp);
  }, [defaultIp]);

  // v5.4.3 — Sincronizza automaticamente la porta con il protocollo (80↔443)
  // a meno che l'utente non l'abbia modificata manualmente. Evita combinazioni
  // errate (es. https://ip:80) che generano "wrong version number" sul device.
  useEffect(() => {
    if (portTouched) return;
    setTargetPort(protocol === "https" ? 443 : 80);
  }, [protocol, portTouched]);

  useEffect(() => {
    if (!open) {
      // Cleanup: chiudi sessione attiva
      if (session) {
        void supabase.functions.invoke("printer-web-proxy/close", {
          body: { session_token: session.session_token },
        });
      }
      setSession(null);
      setIframeReady(false);
    }
  }, [open]);

  async function createSession() {
    if (!targetIp) {
      toast.error("Inserisci IP della stampante");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("printer-web-proxy/create", {
        body: {
          agent_instance_id: agentInstanceId,
          target_ip: targetIp,
          target_port: targetPort,
          target_protocol: protocol,
          ttl_minutes: ttl,
        },
      });
      if (error) throw error;
      if (data && data.ok === false) {
        throw new Error(data.error || "Sessione web-proxy rifiutata");
      }
      setSession(data);
      toast.success("Sessione web-proxy aperta");
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function closeSession() {
    if (!session) return;
    await supabase.functions.invoke("printer-web-proxy/close", {
      body: { session_token: session.session_token },
    });
    setSession(null);
  }

  // v5.2.0 — URL del tunnel path-through (replica MPS Monitor):
  // ogni asset HTTP della stampante (HTML/JS/CSS/XHR) viene servito 1:1
  // dall'edge function printer-tunnel, così la SPA TopAccess/EWS funziona
  // nativamente come se fosse aperta direttamente sul device.
  // v5.3.0 — Supporto dominio dedicato (es. https://remote.cnsolution.it).
  // Quando configurato via VITE_REMOTE_TUNNEL_DOMAIN, il tunnel è servito
  // dal nostro dominio invece che da *.supabase.co/functions/v1/*. Questo
  // bypassa il forzaggio MIME text/plain + CSP sandbox del gateway Supabase
  // che impedisce al browser di renderizzare l'HTML della stampante.
  // v5.3.1 — Default produzione: proxy Deno Deploy su remote.cnsolution.it
  // (strippa CSP/X-Frame/Content-Disposition + corregge MIME text/plain → text/html).
  // Override possibile via VITE_REMOTE_TUNNEL_DOMAIN per ambienti di test.
  const DEFAULT_REMOTE_TUNNEL_DOMAIN = "https://remote.cnsolution.it";
  const remoteTunnelDomain = (
    (import.meta.env.VITE_REMOTE_TUNNEL_DOMAIN as string) || DEFAULT_REMOTE_TUNNEL_DOMAIN
  ).replace(/\/$/, "");
  const supabaseProjectId = (import.meta.env.VITE_SUPABASE_PROJECT_ID as string) || "";
  const tunnelBase = remoteTunnelDomain
    ? remoteTunnelDomain // es. https://remote.cnsolution.it (path-rooted)
    : supabaseProjectId
      ? `https://${supabaseProjectId}.supabase.co/functions/v1/printer-tunnel`
      : `${(import.meta.env.VITE_SUPABASE_URL as string) || ""}/functions/v1/printer-tunnel`;
  const tunnelUrl = session
    ? `${tunnelBase}/${session.session_token}${defaultPath || "/"}`
    : null;
  const appConsoleUrl = session
    ? `/printer-console?token=${encodeURIComponent(session.session_token)}&target=${encodeURIComponent(targetIp)}&path=${encodeURIComponent(defaultPath || "/")}`
    : null;

  function openInNewWindow() {
    if (!session) return;
    // v5.4.0 — Apre DIRETTAMENTE il tunnel proxy Deno (remote.cnsolution.it).
    // Non passa più dalla pagina /printer-console (che usa RPC polling): la
    // stampante TopAccess/EWS gira nativamente nel browser come se fosse
    // aperta direttamente sull'IP del device.
    if (!session.session_token) {
      console.error("[PrinterWebConsole] session_token mancante", session);
      toast.error("Token sessione mancante: ricrea la sessione");
      return;
    }
    const directUrl = `${tunnelBase}/${session.session_token}${defaultPath || "/"}`;
    console.log("[PrinterWebConsole] openInNewWindow →", directUrl);
    // NB: chiamata SINCRONA dentro l'handler click, altrimenti il browser blocca il popup.
    const w = window.open(directUrl, `printer-tunnel-${session.session_token}`, "width=1280,height=860,resizable=yes,scrollbars=yes");
    if (!w) {
      toast.error("Popup bloccato dal browser. Consenti i popup per questo sito o usa la modalità integrata.");
      return;
    }
    try { w.focus(); } catch {}
    setOpenedExternally(true);
  }

  /**
   * Apre console + finestra in un singolo gesto utente, evitando il blocco popup.
   * Apre subito una finestra placeholder (sincronamente nel click), poi quando
   * la sessione è pronta vi setta il location.href.
   */
  async function createSessionAndOpenWindow() {
    if (!targetIp) {
      toast.error("Inserisci IP della stampante");
      return;
    }
    // Apertura SINCRONA del popup (richiesto dai browser per evitare il blocco).
    const placeholder = window.open(
      "about:blank",
      `printer-console-${targetIp}-${Date.now()}`,
      "width=1280,height=860,resizable=yes,scrollbars=yes",
    );
    if (!placeholder) {
      toast.error("Popup bloccato dal browser. Consenti i popup per questo sito o usa la modalità integrata.");
      return;
    }
    try {
      placeholder.document.write(
        `<!doctype html><meta charset="utf-8"><title>Apertura console…</title>` +
        `<style>body{font-family:system-ui;padding:40px;color:#444}</style>` +
        `<h3>Apertura console stampante…</h3><p>Connessione al tunnel agent in corso, attendi…</p>`,
      );
    } catch {}

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("printer-web-proxy/create", {
        body: {
          agent_instance_id: agentInstanceId,
          target_ip: targetIp,
          target_port: targetPort,
          target_protocol: protocol,
          ttl_minutes: ttl,
        },
      });
      if (error) throw error;
      if (data && data.ok === false) throw new Error(data.error || "Sessione web-proxy rifiutata");

      // v5.4.0 — Punta DIRETTAMENTE al tunnel proxy Deno (remote.cnsolution.it).
      // Path-through nativo: HTML/JS/CSS/XHR della stampante servite 1:1.
      if (!data?.session_token) {
        console.error("[PrinterWebConsole] create response senza session_token", data);
        throw new Error("Risposta server priva di session_token");
      }
      const url = `${tunnelBase}/${data.session_token}${defaultPath || "/"}`;
      console.log("[PrinterWebConsole] createSessionAndOpenWindow →", url);
      try { placeholder.location.href = url; } catch {
        // Se non possiamo cambiare la location, mostra link manuale
        try {
          placeholder.document.body.innerHTML =
            `<p>Apertura automatica bloccata. <a href="${url}" target="_self">Clicca qui per aprire la console</a>.</p>`;
        } catch {}
      }
      setSession(data);
      setOpenedExternally(true);
      toast.success("Console aperta in finestra dedicata");
    } catch (e) {
      try { placeholder.close(); } catch {}
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5" />
            Console Web Stampante
          </DialogTitle>
          <DialogDescription>
            Accedi alla console di amministrazione del device tramite tunnel sicuro dell'agent. Sessione TTL {ttl} min.
          </DialogDescription>
        </DialogHeader>

        {!session ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>IP target</Label>
                <Input
                  placeholder="192.168.1.50"
                  value={targetIp}
                  onChange={(e) => setTargetIp(e.target.value)}
                />
              </div>
              <div>
                <Label>Porta</Label>
                <Input
                  type="number"
                  value={targetPort}
                  onChange={(e) => {
                    setPortTouched(true);
                    setTargetPort(parseInt(e.target.value) || 80);
                  }}
                />
              </div>
              <div>
                <Label>Protocollo</Label>
                <Select value={protocol} onValueChange={(v) => setProtocol(v as "http" | "https")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="http">HTTP</SelectItem>
                    <SelectItem value="https">HTTPS</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>TTL (minuti)</Label>
                <Input
                  type="number"
                  min={5}
                  max={240}
                  value={ttl}
                  onChange={(e) => setTtl(parseInt(e.target.value) || 60)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={createSessionAndOpenWindow} disabled={loading} variant="default">
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Monitor className="h-4 w-4 mr-2" />}
                Apri in finestra (consigliato)
              </Button>
              <Button onClick={createSession} disabled={loading} variant="outline">
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ExternalLink className="h-4 w-4 mr-2" />}
                Apri integrata
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              💡 «Apri in finestra» è consigliato per SPA complesse (Toshiba TopAccess, EWS HP) perché evita problemi di sandbox e popup blocker. Tutto il traffico passa dal tunnel agent ed è registrato per audit.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <Badge variant="outline" className="mb-1">Sessione attiva</Badge>
                <p className="text-sm font-mono">{protocol}://{targetIp}:{targetPort}</p>
                <p className="text-xs text-muted-foreground">
                  Scade: {new Date(session.expires_at).toLocaleTimeString("it-IT")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="default" size="sm" onClick={openInNewWindow} title="Apri in finestra dedicata (consigliato)">
                  <Monitor className="h-4 w-4 mr-1" />
                  Apri in finestra
                </Button>
                <Button variant="destructive" size="sm" onClick={closeSession}>
                  <X className="h-4 w-4 mr-1" />
                  Chiudi
                </Button>
              </div>
            </div>
            {openedExternally ? (
              <div className="border rounded-lg p-6 bg-muted/30 text-center space-y-3">
                <Monitor className="h-8 w-8 mx-auto text-primary" />
                <p className="text-sm font-medium">Console aperta in finestra dedicata</p>
                <p className="text-xs text-muted-foreground">
                  La SPA della stampante (TopAccess / EWS / Web Image Monitor) gira
                  nella nuova finestra come se fosse caricata direttamente dal device.
                </p>
                <Button variant="outline" size="sm" onClick={openInNewWindow}>
                  <ExternalLink className="h-4 w-4 mr-1" />
                  Riapri finestra
                </Button>
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden bg-background" style={{ height: "65vh" }}>
                <iframe
                  src={appConsoleUrl || tunnelUrl || "about:blank"}
                  title="Printer Web Console"
                  className="w-full h-full"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
                  onLoad={() => setIframeReady(true)}
                />
              </div>
            )}
            {!openedExternally && (
              <p className="text-xs text-muted-foreground">
                {iframeReady
                  ? "✅ Console caricata via tunnel diretto. Per SPA complesse (es. Toshiba TopAccess) consigliamo «Apri in finestra»."
                  : "⏳ Caricamento console..."}
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
