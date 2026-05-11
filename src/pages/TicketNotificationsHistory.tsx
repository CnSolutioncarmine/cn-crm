import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  ArrowLeft,
  Bell,
  CalendarIcon,
  Download,
  Search,
  X,
  Loader2,
  Mail,
  ExternalLink,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface NotificationRow {
  id: string;
  created_at: string;
  notification_type: string | null;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean | null;
  recipient_user_id: string;
  recipient_email: string | null;
  recipient_name: string | null;
  ticket_id: string | null;
  ticket_number: string | null;
  ticket_subject: string | null;
  client_id: string | null;
  client_name: string | null;
}

const TYPE_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  info: "secondary",
  success: "default",
  warning: "outline",
  error: "destructive",
};

const TYPE_LABEL: Record<string, string> = {
  info: "Info",
  success: "Successo",
  warning: "Avviso",
  error: "Errore",
};

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value).replace(/\r?\n/g, " ").trim();
  if (/[",;]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export default function TicketNotificationsHistory() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [clientId, setClientId] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d;
  });
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [type, setType] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Lista clienti per il selettore
  const { data: clients = [] } = useQuery({
    queryKey: ["clients-min-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("id, company_name")
        .order("company_name", { ascending: true })
        .limit(2000);
      if (error) throw error;
      return (data || []) as { id: string; company_name: string }[];
    },
  });

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: [
      "ticket-notifications-history",
      clientId,
      dateFrom?.toISOString() ?? null,
      dateTo?.toISOString() ?? null,
      type,
    ],
    queryFn: async () => {
      const dateToEnd = dateTo
        ? new Date(dateTo.getFullYear(), dateTo.getMonth(), dateTo.getDate(), 23, 59, 59, 999)
        : null;
      const { data, error } = await supabase.rpc("get_ticket_notifications_history", {
        p_client_id: clientId || null,
        p_date_from: dateFrom ? dateFrom.toISOString() : null,
        p_date_to: dateToEnd ? dateToEnd.toISOString() : null,
        p_notification_type: type === "all" ? null : type,
        p_limit: 2000,
      });
      if (error) throw error;
      return (data || []) as NotificationRow[];
    },
  });

  const filtered = useMemo(() => {
    if (!search.trim()) return data || [];
    const q = search.trim().toLowerCase();
    return (data || []).filter(
      (r) =>
        r.title?.toLowerCase().includes(q) ||
        r.message?.toLowerCase().includes(q) ||
        r.ticket_number?.toLowerCase().includes(q) ||
        r.ticket_subject?.toLowerCase().includes(q) ||
        r.client_name?.toLowerCase().includes(q) ||
        r.recipient_name?.toLowerCase().includes(q) ||
        r.recipient_email?.toLowerCase().includes(q)
    );
  }, [data, search]);

  const handleExportCSV = () => {
    if (!filtered.length) {
      toast({
        title: "Nessun dato da esportare",
        variant: "destructive",
      });
      return;
    }
    const headers = [
      "Data",
      "Ora",
      "Tipo",
      "Letta",
      "Cliente",
      "Ticket",
      "Oggetto Ticket",
      "Destinatario",
      "Email",
      "Titolo",
      "Messaggio",
      "Link",
    ];
    const rows = filtered.map((r) => {
      const dt = new Date(r.created_at);
      return [
        format(dt, "dd/MM/yyyy"),
        format(dt, "HH:mm:ss"),
        TYPE_LABEL[r.notification_type || "info"] || r.notification_type || "",
        r.is_read ? "Sì" : "No",
        r.client_name || "",
        r.ticket_number || "",
        r.ticket_subject || "",
        r.recipient_name || "",
        r.recipient_email || "",
        r.title || "",
        r.message || "",
        r.link || "",
      ]
        .map(csvEscape)
        .join(";");
    });
    const csv = "\uFEFF" + [headers.join(";"), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `storico-notifiche-${format(new Date(), "yyyyMMdd-HHmm")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      title: "Esportazione completata",
      description: `${filtered.length} notifiche esportate`,
    });
  };

  const resetFilters = () => {
    setClientId("");
    const d = new Date();
    d.setDate(d.getDate() - 30);
    setDateFrom(d);
    setDateTo(undefined);
    setType("all");
    setSearch("");
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/ticket")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" />
            Storico Notifiche
          </h1>
          <p className="text-sm text-muted-foreground">
            Tutte le notifiche inviate sui ticket, filtrabili per cliente e periodo
          </p>
        </div>
        <Button onClick={handleExportCSV} disabled={!filtered.length} className="gap-2">
          <Download className="h-4 w-4" />
          Esporta CSV
        </Button>
      </div>

      {/* Filtri */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filtri</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-5">
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs">Cliente</Label>
            <Select value={clientId || "all"} onValueChange={(v) => setClientId(v === "all" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Tutti i clienti" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i clienti</SelectItem>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.company_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Dal</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !dateFrom && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dateFrom ? format(dateFrom, "dd MMM yyyy", { locale: it }) : "Seleziona"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={dateFrom}
                  onSelect={setDateFrom}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Al</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !dateTo && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {dateTo ? format(dateTo, "dd MMM yyyy", { locale: it }) : "Oggi"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={dateTo}
                  onSelect={setDateTo}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Tipo</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="success">Successo</SelectItem>
                <SelectItem value="warning">Avviso</SelectItem>
                <SelectItem value="error">Errore</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-4 space-y-1.5">
            <Label className="text-xs">Ricerca testuale</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca in titolo, messaggio, ticket, destinatario…"
                className="pl-9"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <Button variant="outline" onClick={resetFilters} className="w-full gap-2">
              <X className="h-4 w-4" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Risultati */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <CardTitle className="text-base">
            {isLoading || isFetching ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Caricamento…
              </span>
            ) : (
              <>
                {filtered.length} notifich{filtered.length === 1 ? "a" : "e"}
                {filtered.length !== (data?.length || 0) && (
                  <span className="text-muted-foreground font-normal text-sm ml-2">
                    (filtrate da {data?.length || 0})
                  </span>
                )}
              </>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Data/Ora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Destinatario</TableHead>
                  <TableHead>Titolo / Messaggio</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!isLoading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                      Nessuna notifica trovata per i filtri selezionati
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((row) => {
                  const dt = new Date(row.created_at);
                  const variant = TYPE_VARIANT[row.notification_type || "info"] || "secondary";
                  return (
                    <TableRow key={row.id} className={!row.is_read ? "bg-primary/5" : undefined}>
                      <TableCell className="whitespace-nowrap text-xs">
                        <div className="font-medium">{format(dt, "dd/MM/yyyy")}</div>
                        <div className="text-muted-foreground">{format(dt, "HH:mm")}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={variant} className="text-[10px]">
                          {TYPE_LABEL[row.notification_type || "info"] || row.notification_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {row.client_name || <span className="text-muted-foreground italic">—</span>}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {row.ticket_number ? (
                          <span className="font-mono text-xs">{row.ticket_number}</span>
                        ) : (
                          <span className="text-muted-foreground italic text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                          <div>
                            <div className="font-medium">{row.recipient_name || "—"}</div>
                            {row.recipient_email && (
                              <div className="text-[10px] text-muted-foreground">
                                {row.recipient_email}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <div className="font-medium text-sm truncate">{row.title}</div>
                        <div className="text-xs text-muted-foreground line-clamp-2">
                          {row.message}
                        </div>
                      </TableCell>
                      <TableCell>
                        {row.link && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => navigate(row.link!)}
                            title="Apri"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}