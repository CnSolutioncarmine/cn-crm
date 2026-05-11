/**
 * SnmpWalkTool — Sprint 2 v4.5.0 (Group A.4)
 * 
 * UI per eseguire SNMP walk live su un device, utile per debug e reverse
 * engineering di nuovi modelli stampante. Mostra varbinds in tabella, export JSON.
 */

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Search, Download } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  agentInstanceId: string;
  defaultIp?: string;
}

interface Varbind {
  oid: string;
  type: string;
  value: string | number | null;
}

export function SnmpWalkTool({ open, onOpenChange, agentInstanceId, defaultIp }: Props) {
  const [targetIp, setTargetIp] = useState(defaultIp || "");
  const [baseOid, setBaseOid] = useState("1.3.6.1.2.1");
  const [community, setCommunity] = useState("public");
  const [maxResults, setMaxResults] = useState(500);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Varbind[]>([]);
  const [meta, setMeta] = useState<{ duration_ms?: number; truncated?: boolean } | null>(null);
  const [filter, setFilter] = useState("");

  async function runWalk() {
    if (!targetIp) {
      toast.error("Inserisci IP");
      return;
    }
    setLoading(true);
    setResults([]);
    setMeta(null);
    try {
      // Enqueue comando snmp_walk_live e poll del risultato
      const { data: cmdResp, error: cmdErr } = await supabase.functions.invoke(
        "agent-remote-commands/enqueue",
        {
          body: {
            agent_instance_id: agentInstanceId,
            command_type: "snmp_walk_live",
            payload: { target_ip: targetIp, base_oid: baseOid, community, max_results: maxResults },
            ttl_minutes: 5,
          },
        },
      );
      if (cmdErr) throw cmdErr;
      const commandId = cmdResp?.command?.id;
      if (!commandId) throw new Error("Comando non creato");

      // Poll fino al completamento (max 60s)
      const start = Date.now();
      while (Date.now() - start < 60000) {
        await new Promise((r) => setTimeout(r, 1500));
        const { data } = await supabase
          .from("agent_remote_commands")
          .select("status, result, error_message")
          .eq("id", commandId)
          .single();
        if (data?.status === "completed") {
          const result = data.result as { varbinds?: Varbind[]; duration_ms?: number; truncated?: boolean };
          setResults(result?.varbinds || []);
          setMeta({ duration_ms: result?.duration_ms, truncated: result?.truncated });
          toast.success(`Walk completato: ${result?.varbinds?.length || 0} varbind`);
          return;
        }
        if (data?.status === "failed") {
          throw new Error(data.error_message || "Walk fallito");
        }
      }
      throw new Error("Timeout (60s)");
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ target_ip: targetIp, base_oid: baseOid, varbinds: results }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `snmp-walk-${targetIp}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = filter
    ? results.filter((r) => r.oid.includes(filter) || String(r.value).toLowerCase().includes(filter.toLowerCase()))
    : results;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            SNMP Walk Live
          </DialogTitle>
          <DialogDescription>
            Esegui un SNMP walk in tempo reale per esplorare l'albero MIB di un device.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-3">
            <div>
              <Label>IP target</Label>
              <Input value={targetIp} onChange={(e) => setTargetIp(e.target.value)} placeholder="192.168.1.50" />
            </div>
            <div>
              <Label>Base OID</Label>
              <Input value={baseOid} onChange={(e) => setBaseOid(e.target.value)} className="font-mono text-xs" />
            </div>
            <div>
              <Label>Community</Label>
              <Input value={community} onChange={(e) => setCommunity(e.target.value)} />
            </div>
            <div>
              <Label>Max varbind</Label>
              <Input type="number" value={maxResults} onChange={(e) => setMaxResults(parseInt(e.target.value) || 500)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={runWalk} disabled={loading} className="flex-1">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
              Esegui walk
            </Button>
            {results.length > 0 && (
              <Button variant="outline" onClick={exportJson}>
                <Download className="h-4 w-4 mr-1" /> Export JSON
              </Button>
            )}
          </div>

          {meta && (
            <div className="flex gap-2 text-xs">
              <Badge variant="outline">{results.length} varbind</Badge>
              <Badge variant="outline">{meta.duration_ms} ms</Badge>
              {meta.truncated && <Badge variant="destructive">Truncato</Badge>}
            </div>
          )}

          {results.length > 0 && (
            <>
              <Input
                placeholder="Filtra per OID o valore..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
              <ScrollArea className="h-[50vh] border rounded-lg">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="text-left p-2">OID</th>
                      <th className="text-left p-2 w-24">Tipo</th>
                      <th className="text-left p-2">Valore</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((vb, i) => (
                      <tr key={i} className="border-t hover:bg-muted/50">
                        <td className="p-2 font-mono">{vb.oid}</td>
                        <td className="p-2">
                          <Badge variant="secondary" className="text-xs">{vb.type}</Badge>
                        </td>
                        <td className="p-2 font-mono break-all">{String(vb.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
