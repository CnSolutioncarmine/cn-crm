import { useState, useCallback, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Phone, Clock, ChevronRight, AlertTriangle, Wrench, CheckCircle, CalendarClock, CalendarCheck, Search, Loader2, X, ChevronDown, ChevronUp, Timer, AlarmClock } from "lucide-react";
import { TecnicoTonerMini } from "./TecnicoTonerMini";
import { TecnicoMPSInfo } from "./TecnicoMPSInfo";
import { TecnicoTicketSkeleton } from "./TecnicoTicketSkeleton";
import { InterventionLocationBadge } from "./InterventionLocationBadge";
import { TicketProgressBadge } from "./TicketProgressBadge";
import { useTechnicianTickets, useClosedTechnicianTickets, TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useGlobalTicketSearch } from "@/hooks/useGlobalTicketSearch";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { formatDistanceToNow, format, isToday, isTomorrow, isPast } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { TecnicoTicketPreview } from "./TecnicoTicketPreview";
import { TecnicoClosedTicketsFilter, ClosedDateFilter, getDateRangeFromFilter } from "./TecnicoClosedTicketsFilter";
import { SwipeableTicketCard } from "./SwipeableTicketCard";
import { useQueryClient } from "@tanstack/react-query";
import { TicketContactsPopover } from "@/components/shared/TicketContactsPopover";
import { MachineAccessoriesBadge } from "@/components/machine/MachineAccessoriesBadge";
import { MachineAccessoriesInline } from "@/components/machine/MachineAccessoriesInline";
import { useTechAccessoriesInlineLimit, type AccessoriesInlineLimit } from "@/hooks/useTechAccessoriesInlineLimit";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Package } from "lucide-react";

const getEffectiveSchedule = (ticket: TechnicianTicket) => {
  const parentLog = ticket.parent_log as
    | (TechnicianTicket["parent_log"] & {
        scheduled_date?: string | null;
        scheduled_time?: string | null;
        appointment_confirmed?: boolean | null;
        appointment_notes?: string | null;
      })
    | null
    | undefined;

  return {
    scheduled_date: ticket.scheduled_date ?? parentLog?.scheduled_date ?? null,
    scheduled_time: ticket.scheduled_time ?? parentLog?.scheduled_time ?? null,
    appointment_confirmed: ticket.appointment_confirmed ?? parentLog?.appointment_confirmed ?? null,
    appointment_notes: ticket.appointment_notes ?? parentLog?.appointment_notes ?? null,
  };
};

interface TecnicoTicketListProps {
  onSelectTicket: (ticket: TechnicianTicket) => void;
  filter?: 'today' | 'urgent' | 'all' | 'closed';
}

const priorityConfig = {
  critica: { label: 'Critico', color: 'bg-red-500 text-white', order: 0 },
  alta: { label: 'Alta', color: 'bg-orange-500 text-white', order: 1 },
  media: { label: 'Media', color: 'bg-yellow-500 text-black', order: 2 },
  bassa: { label: 'Bassa', color: 'bg-green-500 text-white', order: 3 },
};

const ticketTypeConfig: Record<string, { label: string; icon: typeof Wrench }> = {
  guasto: { label: 'Guasto', icon: AlertTriangle },
  manutenzione: { label: 'Manutenzione', icon: Wrench },
  installazione: { label: 'Installazione', icon: Wrench },
  consulenza: { label: 'Consulenza', icon: Wrench },
};

export function TecnicoTicketList({ onSelectTicket, filter = 'today' }: TecnicoTicketListProps) {
  const queryClient = useQueryClient();
  const { data: tickets, isLoading, error } = useTechnicianTickets();
  const [activeFilter, setActiveFilter] = useState(filter);
  const [closedDateFilter, setClosedDateFilter] = useState<ClosedDateFilter>({ type: "today" });
  const [previewTicket, setPreviewTicket] = useState<TechnicianTicket | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const { limit: accessoriesLimit, setLimit: setAccessoriesLimit } = useTechAccessoriesInlineLimit();

  // Pull-to-refresh
  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
    await queryClient.invalidateQueries({ queryKey: ["closed_technician_tickets"] });
  }, [queryClient]);

  const {
    pullDistance,
    isRefreshing,
    containerRef,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  } = usePullToRefresh({ onRefresh: handleRefresh });

  // Get date range for closed tickets query
  const closedDateRange = getDateRangeFromFilter(closedDateFilter);
  const { data: closedTickets, isLoading: isLoadingClosed } = useClosedTechnicianTickets(
    closedDateRange.from,
    closedDateRange.to
  );

  // Use closed tickets when filter is "closed", otherwise use regular tickets
  const displayTickets = activeFilter === 'closed' ? closedTickets : tickets;
  const displayLoading = activeFilter === 'closed' ? isLoadingClosed : isLoading;

  const filteredTickets = displayTickets?.filter((ticket) => {
    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        ticket.subject?.toLowerCase().includes(q) ||
        ticket.client?.company_name?.toLowerCase().includes(q) ||
        ticket.ticket_number?.toLowerCase().includes(q) ||
        ticket.machine?.brand?.toLowerCase().includes(q) ||
        ticket.machine?.model?.toLowerCase().includes(q) ||
        ticket.machine?.serial_number?.toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }

    if (activeFilter === 'closed') {
      return true;
    }
    if (activeFilter === 'urgent') {
      return ticket.priority === 'critica' || ticket.priority === 'alta';
    }
    if (activeFilter === 'today') {
      // "Oggi" = ticket schedulati per oggi OPPURE ticket senza pianificazione
      // ma già attivi (assegnato / in lavorazione / in attesa ricambi).
      // I ticket solo "aperti" senza scheduled_date NON appartengono a oggi.
      // Usa la data locale (Europe/Rome) e NON UTC, altrimenti dopo mezzanotte
      // italiana mostra ancora la data di ieri.
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const schedule = getEffectiveSchedule(ticket);
      const isScheduledToday = !!schedule.scheduled_date && schedule.scheduled_date.slice(0, 10) === today;
      const isUnscheduledActive =
        !schedule.scheduled_date &&
        ['assegnato', 'in_lavorazione', 'in_attesa_ricambi'].includes(ticket.status);
      return isScheduledToday || isUnscheduledActive;
    }
    return true;
  }).sort((a, b) => {
    if (activeFilter === 'closed') {
      return new Date(b.closed_at || b.resolved_at || 0).getTime() - new Date(a.closed_at || a.resolved_at || 0).getTime();
    }
    // Ordina per orario pianificato (più presto prima); ticket senza orario
    // vanno in fondo. A parità di orario (o entrambi senza), ordina per priorità.
    const aTime = getEffectiveSchedule(a).scheduled_time;
    const bTime = getEffectiveSchedule(b).scheduled_time;
    if (aTime && bTime) {
      if (aTime !== bTime) return aTime < bTime ? -1 : 1;
    } else if (aTime && !bTime) {
      return -1;
    } else if (!aTime && bTime) {
      return 1;
    }
    return (priorityConfig[a.priority]?.order ?? 99) - (priorityConfig[b.priority]?.order ?? 99);
  });

  // Ricerca globale on-demand: cerca anche ticket NON assegnati al tecnico
  // (sola lettura). Si attiva con search query >= 3 caratteri.
  const localIds = (tickets ?? []).map(t => t.id);
  const { data: globalResults, isFetching: isGlobalSearching } = useGlobalTicketSearch(
    searchQuery,
    localIds
  );

  // Conteggi per i badge dei filtri (esclusi "closed")
  const _now = new Date();
  const todayStr = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;
  const todayCount = tickets?.filter(t => {
    const schedule = getEffectiveSchedule(t);
    const isScheduledToday = !!schedule.scheduled_date && schedule.scheduled_date.slice(0, 10) === todayStr;
    const isUnscheduledActive =
      !schedule.scheduled_date &&
      ['assegnato', 'in_lavorazione', 'in_attesa_ricambi'].includes(t.status);
    return isScheduledToday || isUnscheduledActive;
  }).length ?? 0;
  const urgentCount = tickets?.filter(t => t.priority === 'critica' || t.priority === 'alta').length ?? 0;
  const allCount = tickets?.length ?? 0;

  const handleTicketClick = (ticket: TechnicianTicket) => {
    setPreviewTicket(ticket);
    setPreviewOpen(true);
  };

  if (displayLoading) {
    return (
      <div className="space-y-3 p-4">
        <TecnicoTicketSkeleton count={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-center text-destructive">
        Errore nel caricamento dei ticket
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Filter tabs + search toggle */}
      <div data-tour="ticket-filters" className="flex items-center gap-1.5 px-3 sm:px-4 py-2 overflow-x-auto scrollbar-none">
        {[
          { id: 'today', label: 'Oggi' },
          { id: 'urgent', label: 'Urgenti' },
          { id: 'all', label: 'Tutti' },
          { id: 'closed', label: 'Chiusi', icon: CheckCircle },
        ].map((f) => {
          const Icon = 'icon' in f ? f.icon : null;
          const count =
            f.id === 'today' ? todayCount :
            f.id === 'urgent' ? urgentCount :
            f.id === 'all' ? allCount :
            null;
          return (
            <Button
              key={f.id}
              variant={activeFilter === f.id ? "default" : "ghost"}
              size="sm"
              onClick={() => setActiveFilter(f.id as typeof activeFilter)}
              className={cn(
                "whitespace-nowrap rounded-full h-8 px-3 text-xs font-medium transition-all",
                activeFilter !== f.id && "bg-muted/50"
              )}
            >
              {Icon && <Icon className="h-3.5 w-3.5 mr-1" />}
              {f.label}
              {count !== null && count > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 min-w-4 px-1 text-[10px]">
                  {count}
                </Badge>
              )}
            </Button>
          );
        })}
        <Button
          variant={showSearch ? "default" : "ghost"}
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full"
          onClick={() => {
            setShowSearch(!showSearch);
            if (showSearch) setSearchQuery("");
          }}
        >
          <Search className="h-3.5 w-3.5" />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 rounded-full bg-muted/50"
              title="Optional MIF mostrati in lista"
            >
              <Package className="h-3.5 w-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 pb-2">
              Optional in lista
            </div>
            <div className="grid grid-cols-2 gap-1">
              {([
                { v: 0 as AccessoriesInlineLimit, label: "Nessuno" },
                { v: 3 as AccessoriesInlineLimit, label: "3" },
                { v: 5 as AccessoriesInlineLimit, label: "5" },
                { v: 10 as AccessoriesInlineLimit, label: "10" },
                { v: -1 as AccessoriesInlineLimit, label: "Tutti" },
              ]).map(opt => (
                <Button
                  key={opt.v}
                  size="sm"
                  variant={accessoriesLimit === opt.v ? "default" : "outline"}
                  className="h-7 text-xs"
                  onClick={() => setAccessoriesLimit(opt.v)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground mt-2 px-1">
              Quanti optional mostrare sotto ogni ticket.
            </p>
          </PopoverContent>
        </Popover>
      </div>

      {/* Search bar */}
      {showSearch && (
        <div className="px-3 sm:px-4 pb-2 animate-fade-in">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca per cliente, ticket, macchina..."
              className="pl-9 pr-8 h-9 text-sm rounded-full bg-muted/50"
              autoFocus
            />
            {searchQuery && (
              <button
                className="absolute right-3 top-1/2 -translate-y-1/2"
                onClick={() => setSearchQuery("")}
              >
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Closed tickets date sub-filters */}
      {activeFilter === 'closed' && (
        <div className="px-4 pb-2">
          <TecnicoClosedTicketsFilter 
            value={closedDateFilter} 
            onChange={setClosedDateFilter} 
          />
        </div>
      )}

      {/* Pull-to-refresh indicator */}
      <div
        className="flex justify-center overflow-hidden transition-all duration-200"
        style={{ height: pullDistance > 10 ? pullDistance : 0, opacity: pullDistance > 10 ? 1 : 0 }}
      >
        <div className={cn(
          "flex items-center gap-2 text-xs text-muted-foreground py-1",
          pullDistance >= 60 && "text-primary font-medium"
        )}>
          <Loader2 className={cn("h-4 w-4", isRefreshing ? "animate-spin" : pullDistance >= 60 ? "text-primary" : "")} />
          {isRefreshing ? "Aggiornamento..." : pullDistance >= 60 ? "Rilascia per aggiornare" : "Tira per aggiornare"}
        </div>
      </div>

      {/* Ticket list */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto px-3 sm:px-4 pt-1 space-y-2.5 pb-20"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {filteredTickets?.length === 0 ? (
          <div className="text-center text-muted-foreground py-12 animate-fade-in">
            <ClipboardEmpty className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>
              {searchQuery ? `Nessun ticket assegnato a te per "${searchQuery}"` :
                activeFilter === 'today' ? 'Nessun ticket per oggi' :
                activeFilter === 'urgent' ? 'Nessun ticket urgente' :
                activeFilter === 'all' ? 'Nessun ticket assegnato' :
                'Nessun ticket chiuso nel periodo selezionato'}
            </p>
          </div>
        ) : (
          filteredTickets?.map((ticket, index) => (
            <div
              key={ticket.id}
              data-tour={index === 0 ? "ticket-card" : undefined}
              className="animate-fade-in"
              style={{ animationDelay: `${index * 50}ms`, animationFillMode: 'both' }}
            >
              <SwipeableTicketCard
                onSwipeRight={
                  ticket.client?.installation_address
                    ? () => {
                        const addr = encodeURIComponent(ticket.client!.installation_address!);
                        window.open(`https://www.google.com/maps/dir/?api=1&destination=${addr}`, '_blank');
                      }
                    : undefined
                }
                onSwipeLeft={
                  (ticket.client?.tech_contact_phone || ticket.client?.phone)
                    ? () => window.open(`tel:${ticket.client!.tech_contact_phone || ticket.client!.phone}`, '_self')
                    : undefined
                }
              >
                <TicketCard
                  ticket={ticket}
                  onClick={() => handleTicketClick(ticket)}
                  showClosedDate={activeFilter === 'closed'}
                  accessoriesLimit={accessoriesLimit}
                />
              </SwipeableTicketCard>
            </div>
          ))
        )}

        {/* Risultati ricerca globale: ticket NON assegnati al tecnico */}
        {searchQuery.trim().length >= 3 && (
          <div className="pt-2">
            <div className="flex items-center gap-2 px-1 pb-2 pt-3 border-t border-border/60">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Altri ticket (non assegnati a te)
              </span>
              {isGlobalSearching && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
              {globalResults && globalResults.length > 0 && (
                <Badge variant="secondary" className="h-4 min-w-4 px-1 text-[10px]">
                  {globalResults.length}
                </Badge>
              )}
            </div>
            {!isGlobalSearching && (!globalResults || globalResults.length === 0) ? (
              <p className="text-xs text-muted-foreground px-1 py-2">
                Nessun altro ticket trovato.
              </p>
            ) : (
              <div className="space-y-2.5">
                {globalResults?.map((ticket, index) => (
                  <div
                    key={`global-${ticket.id}`}
                    className="animate-fade-in relative"
                    style={{ animationDelay: `${index * 30}ms`, animationFillMode: 'both' }}
                  >
                    <div className="absolute top-2 right-2 z-10">
                      <Badge variant="outline" className="text-[10px] bg-background/90">
                        Non assegnato a te
                      </Badge>
                    </div>
                    <div className="opacity-90">
                      <TicketCard
                        ticket={ticket}
                        onClick={() => handleTicketClick(ticket)}
                        accessoriesLimit={accessoriesLimit}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Preview Drawer */}
      <TecnicoTicketPreview
        ticket={previewTicket}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        onViewDetails={onSelectTicket}
      />
    </div>
  );
}

function TicketCard({ ticket, onClick, showClosedDate = false, accessoriesLimit = 3 }: { ticket: TechnicianTicket; onClick: () => void; showClosedDate?: boolean; accessoriesLimit?: number }) {
  const priority = priorityConfig[ticket.priority] || priorityConfig.media;
  const ticketType = ticketTypeConfig[ticket.ticket_type] || ticketTypeConfig.guasto;
  const TypeIcon = ticketType.icon;
  const isActivity = ticket.ticket_category === 'attivita';
  const schedule = getEffectiveSchedule(ticket);

  // Status indicator dot color
  const statusDotColor = {
    aperto: "bg-blue-500",
    assegnato: "bg-amber-500",
    in_lavorazione: "bg-green-500",
    in_viaggio: "bg-cyan-500",
    in_attesa_ricambi: "bg-orange-400",
    chiuso: "bg-muted-foreground",
    risolto: "bg-green-600",
  }[ticket.status] || "bg-muted-foreground";

  return (
    <Card
      className={cn(
        "p-3 sm:p-4 cursor-pointer active:scale-[0.98] transition-all duration-150 shadow-sm hover:shadow-md",
        ticket.priority === 'critica' && "border-l-4 border-l-red-500",
        showClosedDate && "border-l-4 border-l-green-500",
        isActivity && "border-l-4 border-l-blue-500"
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Parent LOG reference for activities */}
          {isActivity && ticket.parent_log && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1.5 bg-muted/50 px-2 py-1 rounded">
              <Wrench className="h-3 w-3 shrink-0" />
              <span className="font-mono">{ticket.parent_log.ticket_number}</span>
              <span className="truncate">— {ticket.parent_log.subject}</span>
            </div>
          )}
          
          {/* Header with priority, type, status dot and ticket number */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full shrink-0", statusDotColor)} />
              <span className="font-mono text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                {ticket.ticket_number || (isActivity ? 'ATT' : 'LOG')}
              </span>
            </div>
            <Badge className={cn("text-xs", showClosedDate ? "bg-green-500 text-white" : priority.color)}>
              {showClosedDate ? "Chiuso" : priority.label}
            </Badge>
            <Badge variant="outline" className="text-xs">
              <TypeIcon className="h-3 w-3 mr-1" />
              {ticketType.label}
            </Badge>
            <InterventionLocationBadge location={ticket.intervention_location} />
            <TicketProgressBadge
              status={ticket.status}
              scheduledDate={schedule.scheduled_date}
              appointmentConfirmed={schedule.appointment_confirmed}
              assignedAt={ticket.assigned_at}
              createdAt={ticket.created_at}
            />
            {isActivity && (
              <Badge variant="secondary" className="text-xs">
                Attività
              </Badge>
            )}
          </div>

          {/* Title */}
          <div className="flex items-start gap-2 mb-1 flex-wrap">
            <h3 className="font-semibold text-sm break-words flex-1 min-w-0">
              {ticket.subject}
            </h3>
            {!showClosedDate && (
              <SlaBadge
                responseDueAt={ticket.response_due_at}
                resolutionDueAt={ticket.resolution_due_at}
                firstResponseAt={ticket.first_response_at}
                resolvedAt={ticket.resolved_at}
                status={ticket.status}
              />
            )}
          </div>

          {/* Description (collassabile se lunga) */}
          {ticket.description && (
            <TicketDescription text={ticket.description} />
          )}

          {/* Client */}
          <p className="text-sm text-muted-foreground line-clamp-1 mb-2">
            {ticket.client?.company_name || 'Cliente non specificato'}
          </p>

          {/* Meta info */}
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            {(() => {
              const machineAddr = [ticket.machine?.installation_address, ticket.machine?.installation_city]
                .filter(Boolean)
                .join(", ");
              const address = ticket.client?.installation_address || machineAddr || null;
              if (!address) return null;
              return (
                <span className="flex items-start gap-1 w-full">
                  <MapPin className="h-3 w-3 mt-0.5 shrink-0" />
                  <span className="line-clamp-2 break-words">
                    {address}
                  </span>
                </span>
              );
            })()}
            {!showClosedDate && (ticket.client?.tech_contact_phone || ticket.client?.phone) && (
              <a
                href={`tel:${ticket.client.tech_contact_phone || ticket.client.phone}`}
                className="flex items-center gap-1 text-primary"
                onClick={(e) => e.stopPropagation()}
              >
                <Phone className="h-3 w-3" />
                {ticket.client.tech_contact_phone || ticket.client.phone}
              </a>
            )}
            {!showClosedDate && ticket.client?.id && (
              <TicketContactsPopover
                clientId={ticket.client.id}
                locationId={ticket.client_location_id}
                inlineFallback={[
                  { number: ticket.client?.phone, label: "Cliente · Telefono" },
                  { number: ticket.client?.tech_contact_phone, label: "Referente tecnico" },
                  { number: ticket.client?.admin_contact_phone, label: "Referente amministrativo" },
                ]}
              />
            )}
          </div>

          {/* Toner levels + MPS panel messages */}
          {ticket.machine?.id && (
            <>
              <TecnicoTonerMini machineId={ticket.machine.id} />
              <TecnicoMPSInfo machineId={ticket.machine.id} variant="compact" />
            </>
          )}

          {/* Optional MIF (badge compatto) */}
          {ticket.machine?.id && (
            <div className="mt-1.5">
              <MachineAccessoriesBadge machineId={ticket.machine.id} />
              <MachineAccessoriesInline machineId={ticket.machine.id} maxItems={accessoriesLimit} />
            </div>
          )}

          {/* Appointment indicator — solo se l'RT ha esplicitamente impostato un appuntamento */}
          {schedule.scheduled_date && schedule.appointment_confirmed && (
            <AppointmentBadge
              date={schedule.scheduled_date}
              time={schedule.scheduled_time}
              confirmed={schedule.appointment_confirmed}
            />
          )}

          {/* Time */}
          <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
            <Clock className="h-3 w-3" />
            {showClosedDate && (ticket.closed_at || ticket.resolved_at) ? (
              <span>
                Chiuso {format(new Date(ticket.closed_at || ticket.resolved_at!), "d MMM yyyy 'alle' HH:mm", { locale: it })}
              </span>
            ) : (
              formatDistanceToNow(new Date(ticket.created_at), {
                addSuffix: true,
                locale: it,
              })
            )}
          </div>
        </div>

        <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-1" />
      </div>
    </Card>
  );
}

function AppointmentBadge({ date, time, confirmed }: { date: string; time: string | null; confirmed: boolean | null }) {
  const apptDate = new Date(date + "T00:00:00");
  const isApptToday = isToday(apptDate);
  const isApptTomorrow = isTomorrow(apptDate);
  const isApptPast = isPast(apptDate) && !isApptToday;
  
  const dateLabel = isApptToday
    ? "Oggi"
    : isApptTomorrow
    ? "Domani"
    : format(apptDate, "d MMM", { locale: it });

  const timeLabel = time ? time.slice(0, 5) : "";
  const Icon = confirmed ? CalendarCheck : CalendarClock;

  return (
    <div className={cn(
      "flex items-center gap-1.5 mt-1.5 px-2 py-1 rounded-md text-xs font-medium",
      confirmed
        ? "bg-primary/10 text-primary"
        : "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
      isApptPast && !confirmed && "bg-destructive/10 text-destructive"
    )}>
      <Icon className="h-3.5 w-3.5 flex-shrink-0" />
      <span>
        {confirmed ? "Appuntamento confermato" : "Appuntamento"}: {dateLabel}
        {timeLabel && ` alle ${timeLabel}`}
      </span>
    </div>
  );
}

function TicketDescription({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const THRESHOLD = 180;
  const isLong = text.length > THRESHOLD;
  const displayed = !isLong || expanded ? text : text.slice(0, THRESHOLD).trimEnd() + "…";

  return (
    <div className="mb-2">
      <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">
        {displayed}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((v) => !v);
          }}
          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3 w-3" /> Nascondi descrizione
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" /> Mostra descrizione
            </>
          )}
        </button>
      )}
    </div>
  );
}

function SlaBadge({
  responseDueAt,
  resolutionDueAt,
  firstResponseAt,
  resolvedAt,
  status,
}: {
  responseDueAt?: string | null;
  resolutionDueAt?: string | null;
  firstResponseAt?: string | null;
  resolvedAt?: string | null;
  status?: string;
}) {
  // Scegli lo SLA pertinente: prima la risposta (se non ancora data),
  // poi la risoluzione (se non ancora risolto).
  const needsResponse = !firstResponseAt && responseDueAt;
  const needsResolution = !resolvedAt && resolutionDueAt && status !== 'chiuso' && status !== 'risolto';

  const target = needsResponse
    ? { at: responseDueAt!, label: 'Risposta' }
    : needsResolution
      ? { at: resolutionDueAt!, label: 'Risoluzione' }
      : null;

  if (!target) return null;

  const dueMs = new Date(target.at).getTime();
  if (isNaN(dueMs)) return null;

  const diffMin = Math.round((dueMs - Date.now()) / 60000);
  const overdue = diffMin < 0;
  const absMin = Math.abs(diffMin);

  let timeLabel: string;
  if (absMin < 60) timeLabel = `${absMin}m`;
  else if (absMin < 60 * 24) timeLabel = `${Math.floor(absMin / 60)}h${absMin % 60 ? ` ${absMin % 60}m` : ''}`;
  else timeLabel = `${Math.floor(absMin / (60 * 24))}g`;

  // Soglie colore: scaduto (rosso), <2h (rosso), <8h (arancione), >=8h (verde)
  const cls = overdue || absMin < 120
    ? "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40"
    : absMin < 480
      ? "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/40"
      : "bg-green-500/10 text-green-700 dark:text-green-300 border-green-500/30";

  const Icon = overdue ? AlarmClock : Timer;
  const prefix = overdue ? 'In ritardo' : 'Scade in';

  return (
    <Badge
      variant="outline"
      className={cn("text-[10px] font-medium gap-1 shrink-0 border", cls)}
      title={`${target.label}: ${prefix} ${timeLabel}`}
    >
      <Icon className="h-3 w-3" />
      {prefix} {timeLabel}
    </Badge>
  );
}

function ClipboardEmpty({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    </svg>
  );
}
