/**
 * AddressBookManager — Sprint 3 v4.6.0 (B.1)
 * Visualizza/restore rubriche scan-to-email/SMB/FTP estratte dalle stampanti.
 */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { BookOpen, Download, Loader2, Mail, Server, FolderOpen } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

interface Entry {
  name?: string | null;
  type: "email" | "smb" | "ftp";
  destination: string;
  extra?: Record<string, unknown>;
}

export function AddressBookManager({ open, onOpenChange, agentInstanceId }: Props) {
  const [ip, setIp] = useState("");
  const [brand, setBrand] = useState("");
  const [community, setCommunity] = useState("public");
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [meta, setMeta] = useState<{ sources: string[]; errors: any[] } | null>(null);
  const [commandId, setCommandId] = useState<string | null>(null);

  useEffect(() => {
    if (!commandId) return;
    const channel = supabase
      .channel(`cmd_${commandId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "agent_remote_commands",
          filter: `id=eq.${commandId}`,
        },
        (payload: any) => {
          const cmd = payload.new;
          if (cmd.status === "completed" && cmd.result) {
            setEntries(cmd.result.entries || []);
            setMeta({ sources: cmd.result.sources || [], errors: cmd.result.errors || [] });
            setLoading(false);
            toast.success(`Estratte ${(cmd.result.entries || []).length} voci`);
          } else if (cmd.status === "failed") {
            toast.error(cmd.error_message || "Estrazione fallita");
            setLoading(false);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [commandId]);

  const extract = async () => {
    if (!ip) {
      toast.error("Inserisci l'IP della stampante");
      return;
    }
    setLoading(true);
    setEntries([]);
    setMeta(null);
    try {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "extract_address_book",
          payload: { ip, brand, community },
          ttl_minutes: 10,
        },
      });
      if (error) throw error;
      setCommandId(data.command.id);
      toast.info("Comando inviato — attendo risposta agent");
    } catch (e: any) {
      toast.error(e.message);
      setLoading(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      ["name", "type", "destination"],
      ...entries.map((e) => [e.name || "", e.type, e.destination]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `addressbook_${ip}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filterByType = (t: Entry["type"]) => entries.filter((e) => e.type === t);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" /> Rubrica stampante
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>IP stampante</Label>
            <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.45" />
          </div>
          <div>
            <Label>Brand</Label>
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brother / HP / ..." />
          </div>
          <div>
            <Label>Community SNMP</Label>
            <Input value={community} onChange={(e) => setCommunity(e.target.value)} />
          </div>
        </div>

        {entries.length > 0 && (
          <Tabs defaultValue="email" className="mt-2">
            <TabsList>
              <TabsTrigger value="email">
                <Mail className="h-4 w-4 mr-1" /> Email ({filterByType("email").length})
              </TabsTrigger>
              <TabsTrigger value="smb">
                <Server className="h-4 w-4 mr-1" /> SMB ({filterByType("smb").length})
              </TabsTrigger>
              <TabsTrigger value="ftp">
                <FolderOpen className="h-4 w-4 mr-1" /> FTP ({filterByType("ftp").length})
              </TabsTrigger>
            </TabsList>
            {(["email", "smb", "ftp"] as const).map((t) => (
              <TabsContent key={t} value={t}>
                <ScrollArea className="h-64 border rounded-md p-2">
                  <div className="space-y-1">
                    {filterByType(t).map((e, i) => (
                      <div key={i} className="text-sm border-b pb-1">
                        {e.name && <span className="font-medium mr-2">{e.name}</span>}
                        <span className="text-muted-foreground">{e.destination}</span>
                      </div>
                    ))}
                    {filterByType(t).length === 0 && (
                      <p className="text-sm text-muted-foreground">Nessuna voce trovata.</p>
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            ))}
          </Tabs>
        )}

        {meta && meta.errors.length > 0 && (
          <div className="text-xs text-muted-foreground">
            <strong>Sorgenti:</strong> {meta.sources.join(", ") || "nessuna"} ·{" "}
            <strong>Errori:</strong> {meta.errors.length}
          </div>
        )}

        <DialogFooter className="gap-2">
          {entries.length > 0 && (
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4 mr-1" /> Esporta CSV
            </Button>
          )}
          <Button onClick={extract} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Estrai rubrica
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
