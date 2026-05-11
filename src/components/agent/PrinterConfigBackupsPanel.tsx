import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { HardDriveDownload, FileJson, GitCompare } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  printerSerial: string;
  agentInstanceId?: string;
}

export function PrinterConfigBackupsPanel({ printerSerial, agentInstanceId }: Props) {
  const [backups, setBackups] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [diffOpen, setDiffOpen] = useState(false);
  const [diff, setDiff] = useState<any>(null);
  const [viewBackup, setViewBackup] = useState<any>(null);

  useEffect(() => {
    if (printerSerial) void load();
  }, [printerSerial]);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("printer_config_backups")
      .select("*")
      .eq("printer_serial", printerSerial)
      .order("captured_at", { ascending: false });
    setLoading(false);
    if (!error) setBackups(data || []);
  }

  async function requestBackup() {
    if (!agentInstanceId) {
      toast.error("Nessun agent associato a questa stampante");
      return;
    }
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "printer_config_backup",
          payload: { printer_serial: printerSerial, methods: ["snmp", "http"] },
          requested_by: userData?.user?.id,
        },
      });
      if (error) throw error;
      toast.success("Backup richiesto. L'agent eseguirà a breve.");
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    }
  }

  async function compareDiff() {
    if (selected.length !== 2) {
      toast.error("Seleziona esattamente 2 backup");
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke("printer-config-backup/diff", {
        body: { backup_id_a: selected[0], backup_id_b: selected[1] },
      });
      if (error) throw error;
      setDiff(data);
      setDiffOpen(true);
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-2),
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Backup configurazione stampante</CardTitle>
        <div className="flex gap-2">
          {selected.length === 2 && (
            <Button size="sm" variant="outline" onClick={compareDiff}>
              <GitCompare className="h-4 w-4 mr-1" /> Confronta
            </Button>
          )}
          <Button size="sm" onClick={requestBackup}>
            <HardDriveDownload className="h-4 w-4 mr-1" /> Backup ora
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-sm text-muted-foreground">Caricamento...</p>
        ) : backups.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            Nessun backup disponibile. Richiedi un backup (richiede agent v4.4.0+).
          </p>
        ) : (
          <div className="space-y-2">
            {backups.map((b) => (
              <div
                key={b.id}
                className={`flex items-center justify-between p-3 border rounded-md cursor-pointer ${
                  selected.includes(b.id) ? "border-primary bg-primary/5" : ""
                }`}
                onClick={() => toggleSelect(b.id)}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(b.id)}
                    onChange={() => toggleSelect(b.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div>
                    <p className="text-sm font-medium">
                      {format(new Date(b.captured_at), "dd MMM yyyy HH:mm", { locale: it })}
                    </p>
                    <div className="flex gap-2 mt-1">
                      <Badge variant="outline" className="text-xs">
                        {b.backup_method}
                      </Badge>
                      {b.backup_size_bytes && (
                        <Badge variant="secondary" className="text-xs">
                          {(b.backup_size_bytes / 1024).toFixed(1)} KB
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setViewBackup(b);
                  }}
                >
                  <FileJson className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!viewBackup} onOpenChange={() => setViewBackup(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Dettaglio backup</DialogTitle>
          </DialogHeader>
          <pre className="text-xs bg-muted p-3 rounded max-h-[60vh] overflow-auto">
            {JSON.stringify(viewBackup?.backup_data, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>

      <Dialog open={diffOpen} onOpenChange={setDiffOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Differenze tra backup</DialogTitle>
          </DialogHeader>
          {diff && (
            <div className="space-y-3 max-h-[60vh] overflow-auto">
              {diff.diff.added?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-green-600">
                    + Aggiunte ({diff.diff.added.length})
                  </p>
                  <pre className="text-xs bg-green-500/10 p-2 rounded mt-1">
                    {diff.diff.added.join("\n")}
                  </pre>
                </div>
              )}
              {diff.diff.removed?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-red-600">
                    − Rimosse ({diff.diff.removed.length})
                  </p>
                  <pre className="text-xs bg-red-500/10 p-2 rounded mt-1">
                    {diff.diff.removed.join("\n")}
                  </pre>
                </div>
              )}
              {diff.diff.changed?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-yellow-600">
                    ~ Modificate ({diff.diff.changed.length})
                  </p>
                  <div className="space-y-1 mt-1">
                    {diff.diff.changed.map((c: any, i: number) => (
                      <div key={i} className="text-xs bg-yellow-500/10 p-2 rounded">
                        <p className="font-mono font-medium">{c.key}</p>
                        <p className="text-red-600">- {JSON.stringify(c.from)}</p>
                        <p className="text-green-600">+ {JSON.stringify(c.to)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
