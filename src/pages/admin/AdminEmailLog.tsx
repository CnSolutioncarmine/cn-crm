import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";

interface LogRow {
  id: string;
  message_id: string | null;
  template_name: string;
  recipient_email: string;
  status: string;
  error_message: string | null;
  function_name: string | null;
  related_ticket_id: string | null;
  created_at: string;
  metadata: any;
}

const RANGES = { "24h": 1, "7d": 7, "30d": 30 } as const;
type RangeKey = keyof typeof RANGES;

const STATUS_COLORS: Record<string, string> = {
  sent: "bg-emerald-100 text-emerald-700 border-emerald-200",
  pending: "bg-blue-100 text-blue-700 border-blue-200",
  failed: "bg-red-100 text-red-700 border-red-200",
  dlq: "bg-red-200 text-red-800 border-red-300",
  bounced: "bg-orange-100 text-orange-700 border-orange-200",
  complained: "bg-purple-100 text-purple-700 border-purple-200",
  suppressed: "bg-yellow-100 text-yellow-700 border-yellow-200",
};

export default function AdminEmailLog() {
  const [rangeKey, setRangeKey] = useState<RangeKey>("7d");
  const [template, setTemplate] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState<string[]>([]);
  const [testEmail, setTestEmail] = useState("carmine.zincone@cnsolution.it");
  const [sending, setSending] = useState(false);

  const since = useMemo(() => new Date(Date.now() - RANGES[rangeKey] * 86400_000).toISOString(), [rangeKey]);

  async function load() {
    setLoading(true);
    let q = supabase.from("email_send_log").select("*").gte("created_at", since)
      .order("created_at", { ascending: false }).limit(500);
    if (template !== "all") q = q.eq("template_name", template);
    if (status !== "all") q = q.eq("status", status);
    const { data, error } = await q;
    if (error) toast.error("Errore caricamento log: " + error.message);
    else {
      // Dedup by message_id (keep latest, which is first since DESC)
      const seen = new Set<string>();
      const dedup: LogRow[] = [];
      for (const r of (data || []) as LogRow[]) {
        const key = r.message_id || r.id;
        if (!seen.has(key)) { seen.add(key); dedup.push(r); }
      }
      setRows(dedup);
    }
    setLoading(false);
  }

  async function loadTemplates() {
    const { data } = await supabase.from("email_send_log").select("template_name")
      .gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()).limit(1000);
    const set = new Set<string>();
    (data || []).forEach((r: any) => r.template_name && set.add(r.template_name));
    setTemplates([...set].sort());
  }

  useEffect(() => { loadTemplates(); }, []);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [rangeKey, template, status]);

  const filtered = useMemo(() => {
    if (!search) return rows;
    const s = search.toLowerCase();
    return rows.filter(r =>
      r.recipient_email.toLowerCase().includes(s) ||
      r.template_name.toLowerCase().includes(s) ||
      (r.function_name || "").toLowerCase().includes(s));
  }, [rows, search]);

  const stats = useMemo(() => {
    const counts = { total: rows.length, sent: 0, failed: 0, pending: 0, suppressed: 0 };
    rows.forEach(r => {
      if (r.status === "sent") counts.sent++;
      else if (r.status === "failed" || r.status === "dlq" || r.status === "bounced") counts.failed++;
      else if (r.status === "pending") counts.pending++;
      else if (r.status === "suppressed") counts.suppressed++;
    });
    return counts;
  }, [rows]);

  async function sendTest() {
    if (!testEmail) return;
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("dispatch-client-notifications", {
        body: { test: true, to: testEmail },
      });
      if (error) throw error;
      toast.success(`Test inviato (${(data as any)?.sent?.length || 0} template)`);
      setTimeout(load, 1500);
    } catch (e: any) {
      toast.error("Errore invio test: " + e.message);
    } finally { setSending(false); }
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 space-y-6 max-w-7xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">📧 Log Email</h1>
          <p className="text-sm text-muted-foreground">Storico invii e monitoraggio deliverability</p>
        </div>
        <div className="flex gap-2">
          <Input className="w-64" placeholder="email test..." value={testEmail} onChange={e => setTestEmail(e.target.value)} />
          <Button onClick={sendTest} disabled={sending || !testEmail}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
            Invia Test
          </Button>
          <Button variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Totale", value: stats.total, color: "text-foreground" },
          { label: "Inviate", value: stats.sent, color: "text-emerald-600" },
          { label: "Fallite", value: stats.failed, color: "text-red-600" },
          { label: "In Coda", value: stats.pending, color: "text-blue-600" },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground uppercase">{s.label}</div>
              <div className={`text-3xl font-bold ${s.color}`}>{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={rangeKey} onValueChange={(v) => setRangeKey(v as RangeKey)}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="24h">Ultime 24h</SelectItem>
                <SelectItem value="7d">Ultimi 7gg</SelectItem>
                <SelectItem value="30d">Ultimi 30gg</SelectItem>
              </SelectContent>
            </Select>
            <Select value={template} onValueChange={setTemplate}>
              <SelectTrigger className="w-56"><SelectValue placeholder="Template" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i template</SelectItem>
                {templates.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Stato" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti gli stati</SelectItem>
                <SelectItem value="sent">Inviate</SelectItem>
                <SelectItem value="pending">In coda</SelectItem>
                <SelectItem value="failed">Fallite</SelectItem>
                <SelectItem value="dlq">DLQ</SelectItem>
                <SelectItem value="suppressed">Soppresse</SelectItem>
              </SelectContent>
            </Select>
            <Input className="flex-1 min-w-48" placeholder="Cerca destinatario..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Destinatario</TableHead>
                  <TableHead>Funzione</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Errore</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>}
                {!loading && filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nessun record</TableCell></TableRow>}
                {filtered.map(r => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString("it-IT")}</TableCell>
                    <TableCell className="text-xs font-mono">{r.template_name}</TableCell>
                    <TableCell className="text-xs">{r.recipient_email}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.function_name || '—'}</TableCell>
                    <TableCell><Badge variant="outline" className={STATUS_COLORS[r.status] || ""}>{r.status}</Badge></TableCell>
                    <TableCell className="text-xs text-red-600 max-w-xs truncate" title={r.error_message || ''}>{r.error_message || ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}