import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useTicketEditHistory } from "@/hooks/useTicketEditHistory";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TicketMachineContractInfo } from "./TicketMachineContractInfo";
import { ExpandedActivitiesRow } from "./ExpandedActivitiesRow";
import { downloadBlankRapportino } from "@/lib/blankRapportinoGenerator";
import { useTicketClosure } from "@/hooks/useTicketContext";
import { toast } from "sonner";
import type { LogTicket } from "@/hooks/useLogs";
import type { TicketStatus, TicketPriority } from "@/hooks/useTickets";
import { useTicketContactDirectory } from "@/hooks/useTicketContactDirectory";
import { TicketContactsList } from "@/components/shared/TicketContactsList";
import { TicketStatusManager } from "./TicketStatusManager";
import { TicketAttachmentsPanel } from "./TicketAttachmentsPanel";
import { PlanningNotesInline } from "./planning/PlanningNotesInline";

function LogContactsSection({ ticket }: { ticket: LogTicket }) {
  const { phoneEntries } = useTicketContactDirectory({
    clientId: (ticket as any)?.client_id ?? ticket.client?.id ?? null,
    locationId: (ticket as any)?.client_location_id ?? null,
    inlineFallback: [
      { number: (ticket as any)?.requester_phone, label: "Richiedente" },
      { number: (ticket as any)?.client?.phone, label: "Cliente · Telefono" },
    ],
  });
  if (phoneEntries.length === 0) return null;
  return (
    <div className="pt-2">
      <TicketContactsList entries={phoneEntries} />
    </div>
  );
}
import {
  Clock,
  AlertTriangle,
  Wrench,
  Phone,
  Mail,
  Building,
  Printer,
  UserPlus,
  ExternalLink,
  ListTodo,
  Loader2,
  Download,
  Route,
  Timer,
  Pencil,
  CheckCircle,
  User,
  Calendar,
  MapPin,
  Hash,
  FileText,
  Plus,
  Info,
  Activity,
  History,
  StickyNote,
  Paperclip,
} from "lucide-react";

const priorityConfig: Record<TicketPriority, { label: string; color: string; bgColor: string; dotColor: string }> = {
  bassa: { label: "Bassa", color: "text-slate-700", bgColor: "bg-slate-100", dotColor: "bg-slate-400" },
  normale: { label: "Normale", color: "text-blue-700", bgColor: "bg-blue-100", dotColor: "bg-blue-500" },
  alta: { label: "Alta", color: "text-orange-700", bgColor: "bg-orange-100", dotColor: "bg-orange-500" },
  fermo_macchina: { label: "Fermo Macchina", color: "text-red-700", bgColor: "bg-red-100", dotColor: "bg-red-500" },
};

const statusConfig: Record<TicketStatus, { label: string; color: string; bgColor: string }> = {
  aperto: { label: "Aperto", color: "text-yellow-700", bgColor: "bg-yellow-100" },
  assegnato: { label: "Assegnato", color: "text-blue-700", bgColor: "bg-blue-100" },
  in_lavorazione: { label: "In Lavorazione", color: "text-purple-700", bgColor: "bg-purple-100" },
  in_attesa_ricambi: { label: "Attesa Ricambi", color: "text-orange-700", bgColor: "bg-orange-100" },
  risolto: { label: "Risolto", color: "text-green-700", bgColor: "bg-green-100" },
  chiuso: { label: "Chiuso", color: "text-slate-700", bgColor: "bg-slate-100" },
};

const typeConfig: Record<string, { label: string; icon: React.ElementType }> = {
  guasto: { label: "Guasto", icon: AlertTriangle },
  manutenzione: { label: "Manutenzione", icon: Wrench },
  installazione: { label: "Installazione", icon: Printer },
  ritiro: { label: "Ritiro", icon: Building },
  formazione: { label: "Formazione", icon: User },
  altro: { label: "Altro", icon: Clock },
};

function ClosureSummaryInline({ ticketId, ticket }: { ticketId: string; ticket: LogTicket }) {
  const { data: closureData } = useTicketClosure(ticketId);
  const interventionNotes = (ticket as any).intervention_notes as string | null | undefined;
  const hasAnyData = !!closureData || !!(interventionNotes && interventionNotes.trim().length > 0);
  if (!hasAnyData) {
    return (
      <p className="text-xs text-muted-foreground italic">
        Nessun dato strutturato di chiusura disponibile.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {interventionNotes && interventionNotes.trim().length > 0 && (
        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-medium text-blue-700 dark:text-blue-400">Note tecnico</span>
          </div>
          <p className="text-sm whitespace-pre-wrap leading-relaxed">{interventionNotes}</p>
        </div>
      )}
      {closureData?.solution_applied && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3">
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Soluzione applicata</span>
          <p className="text-sm mt-1">{closureData.solution_applied}</p>
        </div>
      )}
      {closureData?.root_cause && (
        <div className="bg-muted/50 rounded-lg p-3">
          <span className="text-xs font-medium text-muted-foreground">Causa radice</span>
          <p className="text-sm mt-1">{closureData.root_cause}</p>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {ticket.labor_hours != null && ticket.labor_hours > 0 && (
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Timer className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className="font-semibold text-sm">{ticket.labor_hours}h</p>
            <p className="text-[10px] text-muted-foreground">Intervento</p>
          </div>
        )}
        {(ticket as any).travel_km != null && (ticket as any).travel_km > 0 && (
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Route className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className="font-semibold text-sm">{(ticket as any).travel_km} km</p>
            <p className="text-[10px] text-muted-foreground">Viaggio</p>
          </div>
        )}
        {(ticket as any).travel_time_minutes != null && (ticket as any).travel_time_minutes > 0 && (
          <div className="bg-muted/50 rounded-lg p-2.5 text-center">
            <Clock className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
            <p className="font-semibold text-sm">
              {(ticket as any).travel_time_minutes < 60
                ? `${(ticket as any).travel_time_minutes}min`
                : `${Math.floor((ticket as any).travel_time_minutes / 60)}h${(ticket as any).travel_time_minutes % 60 > 0 ? `${(ticket as any).travel_time_minutes % 60}m` : ""}`}
            </p>
            <p className="text-[10px] text-muted-foreground">Tempo viaggio</p>
          </div>
        )}
      </div>
      {closureData?.resolution_type && (
        <Badge variant="outline" className="text-xs">{closureData.resolution_type}</Badge>
      )}
      {ticket.closed_at && (
        <p className="text-xs text-muted-foreground">
          Chiuso il {format(new Date(ticket.closed_at), "dd/MM/yyyy HH:mm", { locale: it })}
        </p>
      )}
    </div>
  );
}

interface LogDetailDialogProps {
  ticket: LogTicket | null;
  open: boolean;
  onClose: () => void;
  onStatusChange: (ticket: LogTicket, status: TicketStatus) => void;
  onEdit: (ticket: LogTicket) => void;
  onAssign: () => void;
  onCloseLog: () => void;
  onRequestOTP: (ticket: LogTicket) => void;
  onElabora: (ticket: LogTicket) => void;
  onAddActivity: (ticket: LogTicket) => void;
  onActivityClick: (activity: LogTicket) => void;
}

export function LogDetailDialog({
  ticket,
  open,
  onClose,
  onStatusChange,
  onEdit,
  onAssign,
  onCloseLog,
  onRequestOTP,
  onElabora,
  onAddActivity,
  onActivityClick,
}: LogDetailDialogProps) {
  const { data: editHistory = [] } = useTicketEditHistory(ticket?.id || null);

  if (!ticket) return null;

  const typeInfo = typeConfig[ticket.ticket_type] || typeConfig.altro;
  const TypeIcon = typeInfo.icon;
  const prio = priorityConfig[ticket.priority];
  const statusInfo = statusConfig[ticket.status];
  const isClosed = ["chiuso", "risolto"].includes(ticket.status);
  const timeAgo = formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true, locale: it });
  
  const fieldLabels: Record<string, string> = {
    subject: "Oggetto",
    description: "Descrizione",
  };

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0 bg-muted/30">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <span className="font-mono text-base font-semibold">{ticket.ticket_number}</span>
                <Badge className={cn(prio.bgColor, prio.color, "text-xs gap-1")}>
                  <span className={cn("w-1.5 h-1.5 rounded-full", prio.dotColor)} />
                  {prio.label}
                </Badge>
                <Badge className={cn(statusInfo.bgColor, statusInfo.color, "text-xs")}>
                  {statusInfo.label}
                </Badge>
                <Badge variant="outline" className="text-xs gap-1">
                  <TypeIcon className="h-3 w-3" />
                  {typeInfo.label}
                </Badge>
                {!isClosed && (
                  <TicketStatusManager
                    ticketId={ticket.id}
                    currentStatus={ticket.status}
                    onChanged={(s) => onStatusChange(ticket, s)}
                  />
                )}
              </div>
              <DialogTitle className="text-lg leading-snug">{ticket.subject}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                <Calendar className="h-3 w-3" />
                {format(new Date(ticket.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                <span className="text-muted-foreground/60">·</span>
                {timeAgo}
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Content with Tabs */}
        <Tabs defaultValue="dettagli" className="flex-1 flex flex-col min-h-0">
          <TabsList className="mx-6 mt-3 mb-0 bg-muted/50 self-start">
            <TabsTrigger value="dettagli" className="gap-1.5 text-xs">
              <Info className="h-3.5 w-3.5" />
              Dettagli
            </TabsTrigger>
            {ticket.ticket_category === "log" && (
              <TabsTrigger value="attivita" className="gap-1.5 text-xs">
                <Activity className="h-3.5 w-3.5" />
                Attività
                {(ticket.activity_count ?? 0) > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
                    {ticket.activity_count}
                  </Badge>
                )}
              </TabsTrigger>
            )}
            <TabsTrigger value="note" className="gap-1.5 text-xs">
              <StickyNote className="h-3.5 w-3.5" />
              Note
            </TabsTrigger>
            <TabsTrigger value="allegati" className="gap-1.5 text-xs">
              <Paperclip className="h-3.5 w-3.5" />
              Allegati
            </TabsTrigger>
            {editHistory.length > 0 && (
              <TabsTrigger value="storico_modifiche" className="gap-1.5 text-xs">
                <History className="h-3.5 w-3.5" />
                Modifiche
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">
                  {editHistory.length}
                </Badge>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="dettagli" className="flex-1 overflow-y-auto px-6 py-4 space-y-4 min-h-0 mt-0">
            {/* Description */}
            {ticket.description && (
              <div className="bg-muted/30 border rounded-lg p-3">
                <p className="text-sm leading-relaxed">{ticket.description}</p>
              </div>
            )}

            {/* Info Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Client Card */}
              <div className="border rounded-lg p-3 space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cliente</h4>
                <div className="flex items-center gap-2">
                  <Building className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-sm font-medium truncate">{ticket.client?.company_name || "N/D"}</span>
                </div>
                {ticket.requester_name && (
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm truncate">{ticket.requester_name}</span>
                  </div>
                )}
                {ticket.requester_phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                    <a href={`tel:${ticket.requester_phone}`} className="text-sm text-primary hover:underline">
                      {ticket.requester_phone}
                    </a>
                  </div>
                )}
                {ticket.requester_email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                    <a href={`mailto:${ticket.requester_email}`} className="text-sm text-primary hover:underline truncate">
                      {ticket.requester_email}
                    </a>
                  </div>
                )}
                <LogContactsSection ticket={ticket} />
              </div>

              {/* Assignment Card */}
              <div className="border rounded-lg p-3 space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assegnazione</h4>
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-sm font-medium">
                    {ticket.assignee
                      ? `${ticket.assignee.first_name} ${ticket.assignee.last_name}`
                      : "Non assegnato"}
                  </span>
                </div>
                {ticket.assigned_at && (
                  <p className="text-xs text-muted-foreground pl-6">
                    Assegnato il {format(new Date(ticket.assigned_at), "dd/MM/yyyy HH:mm", { locale: it })}
                  </p>
                )}
                <Separator className="my-1" />
                <div className="flex items-start gap-2">
                  <span className="text-xs text-muted-foreground">Stato:</span>
                  <Select
                    value={ticket.status}
                    onValueChange={(v) => onStatusChange(ticket, v as TicketStatus)}
                  >
                    <SelectTrigger className="h-7 text-xs w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      {Object.entries(statusConfig).map(([key, config]) => (
                        <SelectItem key={key} value={key} className="text-xs">
                          {config.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* SLA compact inline */}
                {((ticket as any).sla_response_due_at || ticket.sla_due_at) && (
                  <>
                    <Separator className="my-1" />
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">SLA</span>
                      {(ticket as any).sla_response_due_at && (
                        <div className={cn(
                          "flex items-center gap-1.5 text-[11px] rounded px-2 py-1",
                          (ticket as any).sla_response_breached
                            ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400"
                            : new Date((ticket as any).sla_response_due_at) > new Date()
                              ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400"
                              : "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400"
                        )}>
                          <Phone className="h-3 w-3 shrink-0" />
                          <span className="font-medium">Risposta:</span>
                          <span>{format(new Date((ticket as any).sla_response_due_at), "dd/MM HH:mm", { locale: it })}</span>
                          <span className="ml-auto text-[10px] opacity-75">
                            {(ticket as any).sla_response_breached 
                              ? "⚠️" 
                              : ticket.first_response_at ? "✅" : "⏳"}
                          </span>
                        </div>
                      )}
                      {ticket.sla_due_at && (
                        <div className={cn(
                          "flex items-center gap-1.5 text-[11px] rounded px-2 py-1",
                          ticket.sla_breached
                            ? "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400"
                            : new Date(ticket.sla_due_at) > new Date()
                              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"
                              : "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400"
                        )}>
                          <Wrench className="h-3 w-3 shrink-0" />
                          <span className="font-medium">Risoluzione:</span>
                          <span>{format(new Date(ticket.sla_due_at), "dd/MM HH:mm", { locale: it })}</span>
                          <span className="ml-auto text-[10px] opacity-75">
                            {ticket.sla_breached 
                              ? "⚠️" 
                              : (ticket.resolved_at || ticket.closed_at) ? "✅" : "⏳"}
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Machine & Contract */}
            {ticket.machine && (
              <TicketMachineContractInfo
                machineId={ticket.machine.id}
                contractId={ticket.contract_id}
                serialNumber={ticket.machine.serial_number}
                installationAddress={(ticket.machine as any).installation_address}
                installationCity={(ticket.machine as any).installation_city}
                machineCategory={(ticket.machine as any).category}
              />
            )}
            {ticket.notes && (
              <div className="border rounded-lg p-3">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Note</h4>
                <p className="text-sm">{ticket.notes}</p>
              </div>
            )}

            {/* Closure Summary */}
            {isClosed && (
              <div className="border border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
                <h4 className="font-semibold text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-400 mb-3">
                  <CheckCircle className="h-4 w-4" />
                  Riepilogo Chiusura
                </h4>
                <ClosureSummaryInline ticketId={ticket.id} ticket={ticket} />
              </div>
            )}
          </TabsContent>

          {ticket.ticket_category === "log" && (
            <TabsContent value="attivita" className="flex-1 overflow-y-auto px-6 py-4 min-h-0 mt-0">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-sm flex items-center gap-2">
                  <ListTodo className="h-4 w-4" />
                  Attività del LOG
                </h4>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAddActivity(ticket)}
                  className="gap-1.5"
                >
                  <Plus className="h-3 w-3" />
                  Nuova Attività
                </Button>
              </div>
              <ExpandedActivitiesRow
                logId={ticket.id}
                onActivityClick={onActivityClick}
                onAddActivity={() => onAddActivity(ticket)}
              />
            </TabsContent>
          )}

          <TabsContent value="note" className="flex-1 overflow-y-auto px-6 py-4 min-h-0 mt-0">
            <PlanningNotesInline ticketId={ticket.id} companyId={(ticket as any).company_id} />
          </TabsContent>

          <TabsContent value="allegati" className="flex-1 overflow-y-auto px-6 py-4 min-h-0 mt-0">
            <TicketAttachmentsPanel ticketId={ticket.id} />
          </TabsContent>

          {editHistory.length > 0 && (
            <TabsContent value="storico_modifiche" className="flex-1 overflow-y-auto px-6 py-4 min-h-0 mt-0">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-4">
                <History className="h-4 w-4" />
                Storico Modifiche
              </h4>
              <div className="space-y-3">
                {editHistory.map((entry) => (
                  <div key={entry.id} className="border rounded-lg p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-xs">
                        {fieldLabels[entry.field_name] || entry.field_name}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(entry.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                      </span>
                    </div>
                    <div className="text-xs space-y-1">
                      <div className="flex gap-2">
                        <span className="text-muted-foreground shrink-0">Prima:</span>
                        <span className="line-through text-muted-foreground">{entry.old_value || "—"}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-muted-foreground shrink-0">Dopo:</span>
                        <span className="font-medium">{entry.new_value || "—"}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1 border-t">
                      <User className="h-3 w-3" />
                      <span>{entry.edited_by_email || "Utente sconosciuto"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>
          )}
        </Tabs>

        {/* Footer Actions */}
        <div className="px-6 py-3 border-t shrink-0 bg-muted/20">
          <div className="flex flex-col md:flex-row justify-between gap-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await downloadBlankRapportino(ticket.id);
                    toast.success("PDF LOG scaricato");
                  } catch {
                    toast.error("Errore nel download del PDF");
                  }
                }}
                className="gap-1.5"
              >
                <Download className="h-4 w-4" />
                PDF LOG
              </Button>
            </div>

            <div className="flex flex-col md:flex-row gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onEdit(ticket)}
                className="w-full md:w-auto gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" />
                Modifica
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={onAssign}
                className="w-full md:w-auto gap-1.5"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assegna
              </Button>
              {isClosed ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRequestOTP(ticket)}
                  className="w-full md:w-auto gap-1.5"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Firma OTP
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onCloseLog}
                  className="w-full md:w-auto gap-1.5"
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                  Chiudi LOG
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => onElabora(ticket)}
                className="w-full md:w-auto gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {ticket.ticket_category === "attivita" ? "Elabora Attività" : "Elabora LOG"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
