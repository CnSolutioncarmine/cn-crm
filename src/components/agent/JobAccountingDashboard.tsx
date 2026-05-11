/**
 * JobAccountingDashboard — Sprint 3 v4.6.0 (B.2)
 * Storico job stampante con anonimizzazione GDPR.
 */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { FileBarChart, Loader2, Download, Shield } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agentInstanceId: string;
}

interface Job {
  job_id: string | null;
  user: string | null;
  document_name: string | null;
  pages_total: number | null;
  pages_color: number | null;
  pages_mono: number | null;
  status: string | null;
  gdpr_anonymized: boolean;
}

export function JobAccountingDashboard({ open, onOpenChange, agentInstanceId }: Props) {
  const [ip, setIp] = useState("");
  const [community, setCommunity] = useState("public");
  const [anonymize, setAnonymize] = useState(true);
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [partial, setPartial] = useState(false);
  const [commandId, setCommandId] = useState<string | null>(null);

  useEffect(() => {
    if (!commandId) return;
    const channel = supabase
      .channel(`cmd_${commandId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "agent_remote_commands", filter: `id=eq.${commandId}` },
        (payload: any) => {
          const cmd = payload.new;
          if (cmd.status === "completed" && cmd.result) {
            setJobs(cmd.result.jobs || []);
            setPartial(cmd.result.partial);
            setLoading(false);
            toast.success(`Recuperati ${(cmd.result.jobs || []).length} job`);
          } else if (cmd.status === "failed") {
            toast.error(cmd.error_message || "Recupero fallito");
            setLoading(false);
          }
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [commandId]);

  const collect = async () => {
    if (!ip) { toast.error("Inserisci l'IP"); return; }
    setLoading(true);
    setJobs([]);
    try {
      const { data, error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "extract_job_history",
          payload: { ip, community, anonymize, max_jobs: 500 },
          ttl_minutes: 10,
        },
      });
      if (error) throw error;
      setCommandId(data.command.id);
    } catch (e: any) {
      toast.error(e.message);
      setLoading(false);
    }
  };

  const totalPages = jobs.reduce((s, j) => s + (j.pages_total || 0), 0);
  const totalColor = jobs.reduce((s, j) => s + (j.pages_color || 0), 0);
  const totalMono = jobs.reduce((s, j) => s + (j.pages_mono || 0), 0);

  // Top utenti (escludendo null)
  const userMap = new Map<string, number>();
  for (const j of jobs) {
    if (!j.user) continue;
    userMap.set(j.user, (userMap.get(j.user) || 0) + (j.pages_total || 1));
  }
  const topUsers = Array.from(userMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);

  const exportCsv = () => {
    const rows = [
      ["job_id", "user", "document", "total", "color", "mono", "status"],
      ...jobs.map((j) => [j.job_id, j.user, j.document_name, j.pages_total, j.pages_color, j.pages_mono, j.status]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `jobs_${ip}_${Date.now()}.csv`;
    a.click();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileBarChart className="h-5 w-5" /> Job Accounting
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>IP stampante</Label>
            <Input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="192.168.1.45" />
          </div>
          <div>
            <Label>Community SNMP</Label>
            <Input value={community} onChange={(e) => setCommunity(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <Switch checked={anonymize} onCheckedChange={setAnonymize} id="anon" />
            <Label htmlFor="anon" className="flex items-center gap-1">
              <Shield className="h-4 w-4" /> Anonimizza GDPR
            </Label>
          </div>
        </div>

        {jobs.length > 0 && (
          <>
            <div className="grid grid-cols-4 gap-2 text-center text-sm">
              <div className="p-2 border rounded">
                <div className="text-2xl font-bold">{jobs.length}</div>
                <div className="text-muted-foreground">Job</div>
              </div>
              <div className="p-2 border rounded">
                <div className="text-2xl font-bold">{totalPages}</div>
                <div className="text-muted-foreground">Pagine totali</div>
              </div>
              <div className="p-2 border rounded">
                <div className="text-2xl font-bold">{totalColor}</div>
                <div className="text-muted-foreground">Colore</div>
              </div>
              <div className="p-2 border rounded">
                <div className="text-2xl font-bold">{totalMono}</div>
                <div className="text-muted-foreground">B/N</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="text-sm font-semibold mb-2">Top utenti</h4>
                <ScrollArea className="h-48 border rounded-md p-2">
                  {topUsers.map(([u, p]) => (
                    <div key={u} className="flex justify-between text-sm py-1 border-b">
                      <span className="font-mono text-xs truncate max-w-[60%]">{u}</span>
                      <Badge variant="secondary">{p}</Badge>
                    </div>
                  ))}
                  {topUsers.length === 0 && (
                    <p className="text-sm text-muted-foreground">Nessun dato utente.</p>
                  )}
                </ScrollArea>
              </div>
              <div>
                <h4 className="text-sm font-semibold mb-2">Ultimi job</h4>
                <ScrollArea className="h-48 border rounded-md p-2">
                  {jobs.slice(0, 50).map((j, i) => (
                    <div key={i} className="text-xs py-1 border-b">
                      <span className="font-medium">#{j.job_id}</span>{" "}
                      <span className="text-muted-foreground">{j.document_name || "—"}</span>{" "}
                      <Badge variant="outline">{j.pages_total ?? "?"}p</Badge>
                    </div>
                  ))}
                </ScrollArea>
              </div>
            </div>
          </>
        )}

        {partial && (
          <p className="text-xs text-muted-foreground">
            ⚠️ Risultato parziale: il device non espone job accounting via SNMP RFC 2707.
          </p>
        )}

        <DialogFooter>
          {jobs.length > 0 && (
            <Button variant="outline" onClick={exportCsv}>
              <Download className="h-4 w-4 mr-1" /> Esporta CSV
            </Button>
          )}
          <Button onClick={collect} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Recupera storico
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
