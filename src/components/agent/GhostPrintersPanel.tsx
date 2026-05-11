import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Ghost, RotateCcw, Trash2, Loader2, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface GhostPrintersPanelProps {
  companyId?: string;
}

interface GhostDevice {
  id: string;
  mps_device_id: string;
  product_brand: string | null;
  product_model: string | null;
  serial_number: string | null;
  ip_address: string | null;
  last_seen_at: string | null;
  quarantined_at: string | null;
  quarantine_status: string;
  quarantine_reason: string | null;
}

export function GhostPrintersPanel({ companyId }: GhostPrintersPanelProps) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [running, setRunning] = useState(false);

  const { data: devices = [], isLoading } = useQuery({
    queryKey: ["ghost-printers", companyId],
    queryFn: async () => {
      let q = supabase
        .from("mps_device_cache")
        .select("id, mps_device_id, product_brand, product_model, serial_number, ip_address, last_seen_at, quarantined_at, quarantine_status, quarantine_reason")
        .eq("quarantine_status", "ghost")
        .order("quarantined_at", { ascending: false });
      if (companyId) q = q.eq("company_id", companyId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as GhostDevice[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: "active" | "dismissed" }) => {
      const update: Record<string, unknown> = { quarantine_status: status };
      if (status === "active") {
        update.quarantined_at = null;
        update.quarantine_reason = null;
      }
      const { error } = await supabase
        .from("mps_device_cache")
        .update(update)
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      toast.success(vars.status === "active" ? "Riattivati" : "Dismessi");
      setSelected(new Set());
      qc.invalidateQueries({ queryKey: ["ghost-printers"] });
    },
    onError: (e) => toast.error("Errore: " + (e as Error).message),
  });

  const runScan = async () => {
    setRunning(true);
    try {
      await supabase.functions.invoke("quarantine-ghost-printers", {
        body: { manual: true, company_id: companyId },
      });
      toast.success("Scansione quarantena completata");
      qc.invalidateQueries({ queryKey: ["ghost-printers"] });
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const toggleAll = () => {
    if (selected.size === devices.length) setSelected(new Set());
    else setSelected(new Set(devices.map((d) => d.id)));
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Ghost className="h-4 w-4 text-muted-foreground" />
          Stampanti Fantasma
          {devices.length > 0 && <Badge variant="secondary">{devices.length}</Badge>}
        </CardTitle>
        <div className="flex gap-2">
          {selected.size > 0 && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateStatus.mutate({ ids: Array.from(selected), status: "active" })}
                disabled={updateStatus.isPending}
              >
                <RotateCcw className="h-4 w-4 mr-1" /> Riattiva ({selected.size})
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => updateStatus.mutate({ ids: Array.from(selected), status: "dismissed" })}
                disabled={updateStatus.isPending}
              >
                <Trash2 className="h-4 w-4 mr-1" /> Dismetti ({selected.size})
              </Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={runScan} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            <span className="ml-1">Scansiona ora</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Caricamento...</p>
        ) : devices.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Nessuna stampante fantasma. Tutte attive!
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={selected.size === devices.length && devices.length > 0}
                    onCheckedChange={toggleAll}
                  />
                </TableHead>
                <TableHead>Dispositivo</TableHead>
                <TableHead>Seriale</TableHead>
                <TableHead>IP</TableHead>
                <TableHead>Ultimo contatto</TableHead>
                <TableHead>Quarantena</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {devices.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    <Checkbox checked={selected.has(d.id)} onCheckedChange={() => toggleOne(d.id)} />
                  </TableCell>
                  <TableCell className="font-medium">
                    {d.product_brand || ""} {d.product_model || "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{d.serial_number || "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{d.ip_address || "—"}</TableCell>
                  <TableCell className="text-xs">
                    {d.last_seen_at ? format(new Date(d.last_seen_at), "dd/MM/yyyy", { locale: it }) : "Mai"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {d.quarantined_at ? format(new Date(d.quarantined_at), "dd/MM/yyyy", { locale: it }) : "—"}
                    {d.quarantine_reason && <div className="text-[10px]">{d.quarantine_reason}</div>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default GhostPrintersPanel;
