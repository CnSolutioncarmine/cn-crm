/**
 * RemoteDesktopDialog — Sprint 2 v4.5.0 (Group A.3)
 * 
 * Aperture sessione VNC/RDP via tunnel agent. Per VNC mostra placeholder
 * con istruzioni d'uso (noVNC integration completa richiede setup ulteriore).
 */

import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Monitor, Loader2, X, Copy } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  agentInstanceId: string;
  defaultIp?: string;
}

export function RemoteDesktopDialog({ open, onOpenChange, agentInstanceId, defaultIp }: Props) {
  const [targetIp, setTargetIp] = useState(defaultIp || "");
  const [protocol, setProtocol] = useState<"vnc" | "rdp">("vnc");
  const [targetPort, setTargetPort] = useState(5900);
  const [opening, setOpening] = useState(false);
  const [bridge, setBridge] = useState<{ bridge_id: string; ws_url: string; expires_at: string } | null>(null);
  const bridgeIdRef = useRef<string | null>(null);

  useEffect(() => {
    setTargetPort(protocol === "rdp" ? 3389 : 5900);
  }, [protocol]);

  useEffect(() => {
    if (!open && bridgeIdRef.current) {
      void supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "vnc_rdp_close",
          payload: { bridge_id: bridgeIdRef.current },
          ttl_minutes: 5,
        },
      });
      bridgeIdRef.current = null;
      setBridge(null);
    }
  }, [open]);

  async function openBridge() {
    if (!targetIp) {
      toast.error("Inserisci IP");
      return;
    }
    setOpening(true);
    try {
      const bridgeId = crypto.randomUUID().replace(/-/g, "");
      bridgeIdRef.current = bridgeId;
      await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "vnc_rdp_open",
          payload: { bridge_id: bridgeId, target_ip: targetIp, target_port: targetPort, protocol, ttl_minutes: 60 },
          ttl_minutes: 5,
        },
      });
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
      const wsUrl = `${supabaseUrl.replace(/^https?:/, "wss:")}/functions/v1/agent-ws-bridge?token=${bridgeId}&role=client&mode=tcp&proto=${protocol}`;
      setBridge({
        bridge_id: bridgeId,
        ws_url: wsUrl,
        expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      toast.success("Bridge aperto. Usa l'URL WS per connetterti con un client compatibile.");
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setOpening(false);
    }
  }

  async function closeBridge() {
    if (!bridgeIdRef.current) return;
    await supabase.functions.invoke("agent-remote-commands/enqueue", {
      body: {
        agent_instance_id: agentInstanceId,
        command_type: "vnc_rdp_close",
        payload: { bridge_id: bridgeIdRef.current },
        ttl_minutes: 5,
      },
    });
    bridgeIdRef.current = null;
    setBridge(null);
  }

  function copyUrl() {
    if (bridge) {
      navigator.clipboard.writeText(bridge.ws_url);
      toast.success("URL copiato");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Monitor className="h-5 w-5" />
            Desktop Remoto (VNC / RDP)
          </DialogTitle>
          <DialogDescription>
            Apre tunnel WebSocket verso un client VNC (porta 5900) o RDP (porta 3389) sulla rete del cliente.
          </DialogDescription>
        </DialogHeader>

        {!bridge ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Protocollo</Label>
                <Select value={protocol} onValueChange={(v) => setProtocol(v as "vnc" | "rdp")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vnc">VNC</SelectItem>
                    <SelectItem value="rdp">RDP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>IP target</Label>
                <Input value={targetIp} onChange={(e) => setTargetIp(e.target.value)} placeholder="192.168.1.20" />
              </div>
              <div>
                <Label>Porta</Label>
                <Input type="number" value={targetPort} onChange={(e) => setTargetPort(parseInt(e.target.value))} />
              </div>
            </div>
            <Alert>
              <AlertDescription className="text-xs">
                💡 Per VNC: usa <strong>noVNC</strong> nel browser puntando all'URL WS che verrà generato. Per RDP: serve gateway HTML5 (Apache Guacamole/Myrtille).
              </AlertDescription>
            </Alert>
            <Button onClick={openBridge} disabled={opening} className="w-full">
              {opening ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Monitor className="h-4 w-4 mr-2" />}
              Apri bridge
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-muted rounded-lg space-y-2">
              <Badge variant="outline">{protocol.toUpperCase()} bridge attivo</Badge>
              <p className="text-sm font-mono">{targetIp}:{targetPort}</p>
              <p className="text-xs text-muted-foreground">
                Scade: {new Date(bridge.expires_at).toLocaleTimeString("it-IT")}
              </p>
            </div>
            <div>
              <Label>URL WebSocket</Label>
              <div className="flex gap-2 mt-1">
                <Input readOnly value={bridge.ws_url} className="font-mono text-xs" />
                <Button size="icon" variant="outline" onClick={copyUrl}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <Button variant="destructive" onClick={closeBridge} className="w-full">
              <X className="h-4 w-4 mr-1" /> Chiudi bridge
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
