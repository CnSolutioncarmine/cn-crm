import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Inbox, ArrowRight } from "lucide-react";
import { useLogs } from "@/hooks/useLogs";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useIsCompact } from "@/hooks/use-tablet";
import type { TicketPriority, TicketStatus } from "@/hooks/useTickets";

const priorityConfig: Record<TicketPriority, { label: string; className: string }> = {
  bassa: { label: "Bassa", className: "bg-slate-100 text-slate-700" },
  normale: { label: "Normale", className: "bg-blue-100 text-blue-700" },
  alta: { label: "Alta", className: "bg-orange-100 text-orange-700" },
  fermo_macchina: { label: "Fermo Macchina", className: "bg-red-100 text-red-700" },
};

const statusConfig: Record<TicketStatus, { label: string; className: string }> = {
  aperto: { label: "Aperto", className: "bg-yellow-100 text-yellow-700" },
  assegnato: { label: "Assegnato", className: "bg-blue-100 text-blue-700" },
  in_lavorazione: { label: "In Lavorazione", className: "bg-purple-100 text-purple-700" },
  in_attesa_ricambi: { label: "Attesa Ricambi", className: "bg-orange-100 text-orange-700" },
  risolto: { label: "Risolto", className: "bg-green-100 text-green-700" },
  chiuso: { label: "Chiuso", className: "bg-slate-100 text-slate-700" },
};

export default function MyTickets() {
  const navigate = useNavigate();
  const isCompact = useIsCompact();
  const { data: employee, isLoading: empLoading } = useCurrentEmployee();
  const { data: logs = [], isLoading } = useLogs();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");

  const myLogs = useMemo(() => {
    if (!employee?.id) return [];
    return logs.filter((l: any) => l.assigned_to === employee.id);
  }, [logs, employee?.id]);

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return myLogs
      .filter((log: any) => {
        const matchesSearch =
          !q ||
          log.ticket_number?.toLowerCase().includes(q) ||
          log.subject?.toLowerCase().includes(q) ||
          log.client?.company_name?.toLowerCase().includes(q);
        const matchesStatus = statusFilter === "all" || log.status === statusFilter;
        const matchesPriority = priorityFilter === "all" || log.priority === priorityFilter;
        return matchesSearch && matchesStatus && matchesPriority;
      })
      .sort((a: any, b: any) => {
        const da = new Date(a.opened_at || a.created_at).getTime();
        const db = new Date(b.opened_at || b.created_at).getTime();
        return db - da;
      });
  }, [myLogs, searchTerm, statusFilter, priorityFilter]);

  const counts = useMemo(() => {
    const open = myLogs.filter((l: any) => !["risolto", "chiuso"].includes(l.status)).length;
    const urgent = myLogs.filter(
      (l: any) => l.priority === "fermo_macchina" && !["risolto", "chiuso"].includes(l.status)
    ).length;
    return { open, urgent, total: myLogs.length };
  }, [myLogs]);

  if (empLoading) {
    return <div className="p-6 text-muted-foreground">Caricamento profilo…</div>;
  }

  if (!employee) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          Il tuo utente non è collegato a un dipendente. Contatta l'amministratore.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {!isCompact && (
        <div>
          <h1 className="text-3xl font-bold text-foreground">I miei ticket</h1>
          <p className="text-muted-foreground mt-1">
            Ticket assegnati a {employee.first_name} {employee.last_name}
          </p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Totali</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{counts.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Aperti</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{counts.open}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Fermo Macchina</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{counts.urgent}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per numero, oggetto o cliente…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto hide-scrollbar">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px] shrink-0">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">Tutti gli stati</SelectItem>
              {Object.entries(statusConfig).map(([k, c]) => (
                <SelectItem key={k} value={k}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[160px] shrink-0">
              <SelectValue placeholder="Priorità" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">Tutte le priorità</SelectItem>
              {Object.entries(priorityConfig).map(([k, c]) => (
                <SelectItem key={k} value={k}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Caricamento…</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Inbox className="h-10 w-10 mx-auto mb-3 opacity-50" />
            Nessun ticket assegnato corrispondente ai filtri.
          </CardContent>
        </Card>
      ) : isCompact ? (
        <div className="space-y-2 pb-20">
          {filtered.map((log: any) => (
            <Card
              key={log.id}
              className="cursor-pointer active:scale-[0.99] transition-transform"
              onClick={() => navigate(`/ticket/${log.id}`)}
            >
              <CardContent className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-mono text-xs text-muted-foreground">
                    {log.ticket_number}
                  </div>
                  <Badge className={priorityConfig[log.priority as TicketPriority]?.className}>
                    {priorityConfig[log.priority as TicketPriority]?.label}
                  </Badge>
                </div>
                <div className="font-medium line-clamp-2">{log.subject}</div>
                <div className="text-sm text-muted-foreground line-clamp-1">
                  {log.client?.company_name || "—"}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <Badge variant="outline" className={statusConfig[log.status as TicketStatus]?.className}>
                    {statusConfig[log.status as TicketStatus]?.label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(log.opened_at || log.created_at), "dd MMM yyyy", { locale: it })}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Lista ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numero</TableHead>
                  <TableHead>Oggetto</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Priorità</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Creato il</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((log: any) => (
                  <TableRow
                    key={log.id}
                    className="cursor-pointer"
                    onClick={() => navigate(`/ticket/${log.id}`)}
                  >
                    <TableCell className="font-mono text-xs">{log.ticket_number}</TableCell>
                    <TableCell className="max-w-[280px] truncate">{log.subject}</TableCell>
                    <TableCell className="max-w-[200px] truncate">
                      {log.client?.company_name || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge className={priorityConfig[log.priority as TicketPriority]?.className}>
                        {priorityConfig[log.priority as TicketPriority]?.label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusConfig[log.status as TicketStatus]?.className}>
                        {statusConfig[log.status as TicketStatus]?.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(log.opened_at || log.created_at), "dd MMM yyyy HH:mm", {
                        locale: it,
                      })}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon">
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}