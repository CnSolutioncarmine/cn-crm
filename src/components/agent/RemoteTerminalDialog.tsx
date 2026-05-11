/**
 * RemoteTerminalDialog — Sprint 2 v4.5.0 (Group A.2)
 * 
 * Terminale web (xterm.js) che si collega via WS al tunnel TCP dell'agent.
 * Utile per SSH (porta 22), Telnet (23), o qualsiasi servizio TCP testuale.
 */

import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Terminal, X } from "lucide-react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  agentInstanceId: string;
  defaultIp?: string;
  defaultPort?: number;
}

export function RemoteTerminalDialog({ open, onOpenChange, agentInstanceId, defaultIp, defaultPort = 23 }: Props) {
  const [targetIp, setTargetIp] = useState(defaultIp || "");
  const [targetPort, setTargetPort] = useState(defaultPort);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tunnelIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      cleanup();
    }
  }, [open]);

  function cleanup() {
    if (wsRef.current) {
      try { wsRef.current.close(); } catch {}
      wsRef.current = null;
    }
    if (termRef.current) {
      try { termRef.current.dispose(); } catch {}
      termRef.current = null;
    }
    if (tunnelIdRef.current) {
      void supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "ssh_tunnel_close",
          payload: { tunnel_id: tunnelIdRef.current },
          ttl_minutes: 5,
        },
      });
      tunnelIdRef.current = null;
    }
    setConnected(false);
  }

  async function connect() {
    if (!targetIp) {
      toast.error("Inserisci IP target");
      return;
    }
    setConnecting(true);
    try {
      const tunnelId = crypto.randomUUID().replace(/-/g, "");
      tunnelIdRef.current = tunnelId;

      // Enqueue comando apertura tunnel
      await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "ssh_tunnel_open",
          payload: { tunnel_id: tunnelId, target_ip: targetIp, target_port: targetPort, ttl_minutes: 30 },
          ttl_minutes: 5,
        },
      });

      // Aspetta che l'agent si colleghi (polling fa max 10s)
      await new Promise((r) => setTimeout(r, 1500));

      // Inizializza terminale
      const term = new XTerm({
        cursorBlink: true,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        fontSize: 14,
        theme: { background: "#000000", foreground: "#e5e5e5" },
      });
      const fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      if (containerRef.current) {
        term.open(containerRef.current);
        fitAddon.fit();
      }
      termRef.current = term;

      // Connessione WS al bridge
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
      const wsUrl = `${supabaseUrl.replace(/^https?:/, "wss:")}/functions/v1/agent-ws-bridge?token=${tunnelId}&role=client&mode=tcp`;
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setConnecting(false);
        term.writeln("\x1b[32m✓ Tunnel connesso a " + targetIp + ":" + targetPort + "\x1b[0m");
      };

      ws.onmessage = (e) => {
        if (typeof e.data === "string") {
          term.write(e.data);
        } else {
          term.write(new Uint8Array(e.data));
        }
      };

      ws.onclose = () => {
        term.writeln("\r\n\x1b[31m✗ Tunnel chiuso\x1b[0m");
        setConnected(false);
      };

      ws.onerror = () => {
        toast.error("Errore connessione WS");
        setConnecting(false);
      };

      term.onData((data) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(new TextEncoder().encode(data));
        }
      });
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
      setConnecting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            Terminale Remoto (SSH / Telnet)
          </DialogTitle>
          <DialogDescription>
            Apre tunnel TCP via agent verso il device. Supporta SSH (22), Telnet (23) o porte custom.
          </DialogDescription>
        </DialogHeader>

        {!connected ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>IP target</Label>
                <Input value={targetIp} onChange={(e) => setTargetIp(e.target.value)} placeholder="192.168.1.10" />
              </div>
              <div>
                <Label>Porta</Label>
                <Input type="number" value={targetPort} onChange={(e) => setTargetPort(parseInt(e.target.value) || 23)} />
              </div>
            </div>
            <Button onClick={connect} disabled={connecting} className="w-full">
              {connecting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Terminal className="h-4 w-4 mr-2" />}
              Connetti
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-end">
              <Button variant="destructive" size="sm" onClick={cleanup}>
                <X className="h-4 w-4 mr-1" /> Disconnetti
              </Button>
            </div>
            <div ref={containerRef} className="border rounded-lg" style={{ height: "60vh", background: "#000" }} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
