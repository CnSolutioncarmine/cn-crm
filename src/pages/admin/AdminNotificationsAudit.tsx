import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Loader2, Search, ChevronDown, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface QueueRow {
  id: string;
  created_at: string;
  event_type: string;
  template_name: string;
  channel: string;
  recipient_email: string | null;
  status: string;
  attempts: number;
  sent_at: string | null;
  scheduled_at: string | null;
  last_error: string | null;
  template_data: any;
}

interface SendLogRow {
  id: string;
  message_id: string | null;
  template_name: string;
  recipient_email: string;
  status: string;
  error_message: string | null;
  function_name: string | null;
  created_at: string;
  metadata: any;
}

interface TicketInfo {
  id: string;
  ticket_number: string;
  subject: string | null;
  status: string;
  ticket_type: string | null;
  created_at: string;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  client_id: string | null;
  assigned_to: string | null;
}

const STATUS_COLORS: Record<string, string> = {
  sent: "bg-emerald-100 text-emerald-700 border-emerald-200",
  pending: "bg-blue-100 text-blue-700 border-blue-200",
  failed: "bg-red-100 text-red-700 border-red-200",
  dlq: "bg-red-200 text-red-800 border-red-300",
  bounced: "bg-orange-100 text-orange-700 border-orange-200",
  complained: "bg-purple-100 text-purple-700 border-purple-200",
  suppressed: "bg-yellow-100 text-yellow-700 border-yellow-200",
  queued: "bg-slate-100 text-slate-700 border-slate-200",
};

const TRIGGER_INFO = [
  {
    name: "trg_tickets_notifications",
    function: "tickets_enqueue_notifications()",
    table: "tickets",
    events: "AFTER INSERT/UPDATE",
    purpose: "Inserisce in client_notifications_queue per opened/assigned/resolved",
  },
  {
    name: "dispatch-client-notifications",
    function: "Edge Function (cron 1m)",
    table: "client_notifications_queue",
    events: "Polling pending → invio Resend",
    purpose: "Renderizza template e invia email, scrive su email_send_log",
  },
  {
    name: "uq_cnq_ticket_event",
    function: "UNIQUE INDEX",
    table: "client_notifications_queue",
    events: "(related_ticket_id, template_name, event_type)",
    purpose: "Previene notifiche duplicate per lo stesso evento sullo stesso ticket",
  },
];

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={STATUS_COLORS[status] || "bg-slate-100 text-slate-700"}>
      {status}
    </Badge>
  );
}

function fmt(ts: string | null | undefined) {
  if (!ts) return "—";
  try {
    return format(new Date(ts), "dd/MM/yyyy HH:mm:ss", { locale: it });
  } catch {
    return ts;
  }
}

export default function AdminNotificationsAudit() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [ticket, setTicket] = useState<TicketInfo | null>(null);
  const [queue, setQueue] = useState<QueueRow[]>([]);
  const [sendLog, setSendLog] = useState<SendLogRow[]>([]);
  const [clientName, setClientName] = useState<string>("");
  const [techName, setTechName] = useState<string>("");

  async function search(num?: string) {
    const ticketNumber = (num ?? query).trim();
    if (!ticketNumber) {
      toast.error("Inserisci un numero LOG o ticket (es. L00079/2026)");
      return;
    }
    setLoading(true);
    setTicket(null);
    setQueue([]);
    setSendLog([]);
    try {
      const { data: tk, error: tkErr } = await supabase
        .from("tickets")
        .select("id, ticket_number, subject, status, ticket_type, created_at, scheduled_date, scheduled_time, client_id, assigned_to")
        .eq("ticket_number", ticketNumber)
        .maybeSingle();
      if (tkErr) throw tkErr;
      if (!tk) {
        toast.error(`Nessun ticket trovato con numero ${ticketNumber}`);
        setLoading(false);
        return;
      }
      setTicket(tk as TicketInfo);

      const [{ data: q }, { data: sl }, { data: client }, { data: tech }] = await Promise.all([
        supabase
          .from("client_notifications_queue")
          .select("id, created_at, event_type, template_name, channel, recipient_email, status, attempts, sent_at, scheduled_at, last_error, template_data")
          .eq("related_ticket_id", tk.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("email_send_log")
          .select("id, message_id, template_name, recipient_email, status, error_message, function_name, created_at, metadata")
          .eq("related_ticket_id", tk.id)
          .order("created_at", { ascending: true }),
        tk.client_id
          ? supabase.from("clients").select("ragione_sociale").eq("id", tk.client_id).maybeSingle()
          : Promise.resolve({ data: null }),
        tk.assigned_to
          ? supabase.from("profiles").select("full_name").eq("user_id", tk.assigned_to).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      setQueue((q || []) as QueueRow[]);
      setSendLog((sl || []) as SendLogRow[]);
      setClientName((client as any)?.ragione_sociale ?? "—");
      setTechName((tech as any)?.full_name ?? "—");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Errore durante la ricerca");
    } finally {
      setLoading(false);
    }
  }

  // Dedup send log by message_id (latest)
  const sendLogDeduped = (() => {
    const map = new Map<string, SendLogRow>();
    for (const r of sendLog) {
      const key = r.message_id || r.id;
      const prev = map.get(key);
      if (!prev || new Date(r.created_at).getTime() > new Date(prev.created_at).getTime()) {
        map.set(key, r);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  })();

  // Detect duplicates in queue: same template_name with multiple event_types
  const duplicateWarnings: string[] = [];
  const groupByTpl = new Map<string, Set<string>>();
  for (const r of queue) {
    if (!groupByTpl.has(r.template_name)) groupByTpl.set(r.template_name, new Set());
    groupByTpl.get(r.template_name)!.add(r.event_type);
  }
  for (const [tpl, evs] of groupByTpl) {
    if (evs.size > 1) {
      duplicateWarnings.push(`Template "${tpl}" enqueued con ${evs.size} event_types diversi: ${Array.from(evs).join(", ")}`);
    }
  }

  return (
    <div className="container mx-auto p-4 space-y-4 max-w-7xl">
      <div>
        <h1 className="text-2xl font-bold">Audit Notifiche Email</h1>
        <p className="text-sm text-muted-foreground">
          Per ogni LOG o ticket: notifiche candidate (coda), email inviate e trigger di origine.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
          >
            <Input
              placeholder="Numero LOG o Ticket (es. L00079/2026, A00099/2026)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="max-w-md"
            />
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span className="ml-2">Cerca</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {ticket && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Ticket {ticket.ticket_number}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <div><span className="text-muted-foreground">Tipo:</span> {ticket.ticket_type || "—"}</div>
            <div><span className="text-muted-foreground">Stato:</span> {ticket.status}</div>
            <div><span className="text-muted-foreground">Creato:</span> {fmt(ticket.created_at)}</div>
            <div><span className="text-muted-foreground">Cliente:</span> {clientName}</div>
            <div><span className="text-muted-foreground">Tecnico:</span> {techName}</div>
            <div><span className="text-muted-foreground">Appuntamento:</span> {ticket.scheduled_date ? `${ticket.scheduled_date}${ticket.scheduled_time ? " " + ticket.scheduled_time : ""}` : "—"}</div>
            <div className="md:col-span-3"><span className="text-muted-foreground">Oggetto:</span> {ticket.subject || "—"}</div>
          </CardContent>
        </Card>
      )}

      {ticket && duplicateWarnings.length > 0 && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="pt-4 flex gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm space-y-1">
              <div className="font-semibold text-amber-900">Possibili duplicati rilevati</div>
              {duplicateWarnings.map((w, i) => (
                <div key={i} className="text-amber-800">{w}</div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {ticket && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Candidate (coda notifiche) — {queue.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Created</TableHead>
                    <TableHead>Event</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Canale</TableHead>
                    <TableHead>Destinatario</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tentativi</TableHead>
                    <TableHead>Inviata</TableHead>
                    <TableHead>Errore</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.length === 0 && (
                    <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground">Nessuna notifica in coda</TableCell></TableRow>
                  )}
                  {queue.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{fmt(r.created_at)}</TableCell>
                      <TableCell><code className="text-xs">{r.event_type}</code></TableCell>
                      <TableCell><code className="text-xs">{r.template_name}</code></TableCell>
                      <TableCell>{r.channel}</TableCell>
                      <TableCell className="text-xs">{r.recipient_email || "—"}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell>{r.attempts}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{fmt(r.sent_at)}</TableCell>
                      <TableCell className="text-xs text-red-600 max-w-[200px] truncate" title={r.last_error || undefined}>{r.last_error || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {ticket && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Email inviate (dedup per message_id) — {sendLogDeduped.length}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Template</TableHead>
                    <TableHead>Destinatario</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Function</TableHead>
                    <TableHead>Errore</TableHead>
                    <TableHead>Message ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sendLogDeduped.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Nessuna email inviata</TableCell></TableRow>
                  )}
                  {sendLogDeduped.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{fmt(r.created_at)}</TableCell>
                      <TableCell><code className="text-xs">{r.template_name}</code></TableCell>
                      <TableCell className="text-xs">{r.recipient_email}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell className="text-xs">{r.function_name || "—"}</TableCell>
                      <TableCell className="text-xs text-red-600 max-w-[200px] truncate" title={r.error_message || undefined}>{r.error_message || "—"}</TableCell>
                      <TableCell className="text-xs font-mono truncate max-w-[140px]" title={r.message_id || undefined}>{r.message_id || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {sendLog.length > sendLogDeduped.length && (
              <Collapsible className="mt-3">
                <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <ChevronDown className="h-3 w-3" />
                  Vedi tutte le {sendLog.length} righe (incluse pending intermedie)
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <pre className="text-xs bg-muted p-2 rounded overflow-auto max-h-60">
                    {JSON.stringify(sendLog, null, 2)}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Trigger e origine notifiche</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Tipo / Funzione</TableHead>
                <TableHead>Tabella</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead>Scopo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {TRIGGER_INFO.map((t) => (
                <TableRow key={t.name}>
                  <TableCell><code className="text-xs">{t.name}</code></TableCell>
                  <TableCell className="text-xs">{t.function}</TableCell>
                  <TableCell className="text-xs">{t.table}</TableCell>
                  <TableCell className="text-xs">{t.events}</TableCell>
                  <TableCell className="text-xs">{t.purpose}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
