import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Search, Shield, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

interface ProxyAuditLogPanelProps {
  companyId?: string;
}

interface AuditEntry {
  id: string;
  created_at: string;
  agent_instance_id: string;
  target_ip: string;
  target_path: string | null;
  status: string | null;
  response_size_bytes: number | null;
  duration_ms: number | null;
  requested_by: string | null;
}

export function ProxyAuditLogPanel({ companyId }: ProxyAuditLogPanelProps) {
  const [from, setFrom] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["proxy-audit-log", companyId, from, to],
    queryFn: async () => {
      let q = supabase
        .from("agent_proxy_audit_log")
        .select("id, created_at, agent_instance_id, target_ip, target_path, status, response_size_bytes, duration_ms, requested_by")
        .order("created_at", { ascending: false })
        .limit(500);
      if (companyId) q = q.eq("company_id", companyId);
      if (from) q = q.gte("created_at", from);
      if (to) q = q.lte("created_at", to + "T23:59:59");
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as AuditEntry[];
    },
  });

  const filtered = useMemo(() => {
    if (!search) return rows;
    const s = search.toLowerCase();
    return rows.filter((r) =>
      [r.target_ip, r.target_path, r.status, r.requested_by].filter(Boolean).join(" ").toLowerCase().includes(s)
    );
  }, [rows, search]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) throw new Error("Sessione scaduta");
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (companyId) params.set("company_id", companyId);
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-proxy-audit-csv?${params.toString()}`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });
      if (!res.ok) throw new Error("Export fallito");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `proxy-audit-${format(new Date(), "yyyyMMdd_HHmm")}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("CSV esportato");
    } catch (e) {
      toast.error("Errore: " + (e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Shield className="h-4 w-4" />
          Audit Proxy Agent
          {rows.length > 0 && <Badge variant="secondary">{rows.length}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <Label className="text-xs">Da</Label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">A</Label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="md:col-span-1">
            <Label className="text-xs">Cerca</Label>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-2 top-2.5 text-muted-foreground" />
              <Input
                placeholder="IP, path..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
          <Button onClick={handleExport} disabled={exporting}>
            {exporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
            Esporta CSV (GDPR)
          </Button>
        </div>

        <div className="border rounded-md max-h-[500px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Target IP</TableHead>
                <TableHead>Path</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead className="text-right">Dim. (B)</TableHead>
                <TableHead className="text-right">Durata (ms)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Caricamento...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-6">Nessun accesso registrato</TableCell></TableRow>
              ) : (
                filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {format(new Date(r.created_at), "dd/MM HH:mm:ss", { locale: it })}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.target_ip}</TableCell>
                    <TableCell className="font-mono text-xs max-w-xs truncate" title={r.target_path || ""}>{r.target_path || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === "completed" ? "default" : r.status === "failed" ? "destructive" : "secondary"} className="text-[10px]">
                        {r.status || "—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{r.response_size_bytes?.toLocaleString() || "—"}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{r.duration_ms || "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

export default ProxyAuditLogPanel;
