import { useState, useMemo } from "react";
import { format, addDays, subDays, isToday, startOfDay } from "date-fns";
import { it } from "date-fns/locale";
import { 
  ChevronLeft, 
  ChevronRight, 
  CalendarDays, 
  MapPin, 
  Phone, 
  Clock, 
  Navigation, 
  Loader2,
  RefreshCw,
  Building2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useScheduledTickets, useOptimizeRoute, useDayStats, ScheduledTicket } from "@/hooks/useDayPlanning";
import { TecnicoScheduleAppointment } from "./TecnicoScheduleAppointment";
import { useNavigate } from "react-router-dom";

export function TecnicoDayPlanner() {
  const [selectedDate, setSelectedDate] = useState<Date>(startOfDay(new Date()));
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [selectedTicketForSchedule, setSelectedTicketForSchedule] = useState<string | null>(null);
  const navigate = useNavigate();

  const { data: tickets, isLoading, refetch } = useScheduledTickets(selectedDate);
  const optimizeRoute = useOptimizeRoute();
  const dayStats = useDayStats(selectedDate);

  // Separate on-site and hotline tickets
  const { onSiteTickets, hotlineTickets } = useMemo(() => {
    const onSite = tickets?.filter(t => t.intervention_type === "on_site") || [];
    const hotline = tickets?.filter(t => t.intervention_type !== "on_site") || [];
    return { onSiteTickets: onSite, hotlineTickets: hotline };
  }, [tickets]);

  // Combined timeline (on-site first, then hotline based on time)
  const timeline = useMemo(() => {
    const all = [...(tickets || [])];
    return all.sort((a, b) => {
      // Sort by scheduled_order first, then by time
      if (a.scheduled_order !== null && b.scheduled_order !== null) {
        return a.scheduled_order - b.scheduled_order;
      }
      if (a.scheduled_time && b.scheduled_time) {
        return a.scheduled_time.localeCompare(b.scheduled_time);
      }
      return 0;
    });
  }, [tickets]);

  const handlePrevDay = () => setSelectedDate(subDays(selectedDate, 1));
  const handleNextDay = () => setSelectedDate(addDays(selectedDate, 1));
  const handleToday = () => setSelectedDate(startOfDay(new Date()));

  const handleOptimize = async () => {
    if (!tickets || onSiteTickets.length < 2) return;
    
    try {
      const result = await optimizeRoute.mutateAsync(tickets);
      if (result) {
        // Refetch to get updated order
        await refetch();
      }
    } catch (error) {
      console.error("Optimization failed:", error);
    }
  };

  const handleTicketClick = (ticketId: string) => {
    navigate(`/tecnico/ticket/${ticketId}`);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "critica": return "bg-red-500";
      case "alta": return "bg-orange-500";
      case "media": return "bg-yellow-500";
      default: return "bg-green-500";
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Date Navigation */}
      <div className="p-4 border-b bg-background sticky top-0 z-10">
        <div className="flex items-center justify-between mb-3">
          <Button variant="ghost" size="icon" onClick={handlePrevDay}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          
          <div className="text-center">
            <h2 className="font-semibold">
              {format(selectedDate, "EEEE d MMMM", { locale: it })}
            </h2>
            {isToday(selectedDate) && (
              <Badge variant="secondary" className="text-xs">Oggi</Badge>
            )}
          </div>
          
          <Button variant="ghost" size="icon" onClick={handleNextDay}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleToday}
            className="flex-1"
          >
            <CalendarDays className="h-4 w-4 mr-1" />
            Oggi
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleOptimize}
            disabled={optimizeRoute.isPending || onSiteTickets.length < 2}
            className="flex-1"
          >
            {optimizeRoute.isPending ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4 mr-1" />
            )}
            Ottimizza
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="px-4 py-3 bg-muted/30 border-b">
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="text-lg font-bold">{dayStats.total_interventions}</p>
            <p className="text-xs text-muted-foreground">Interventi</p>
          </div>
          <div>
            <p className="text-lg font-bold text-blue-600">{dayStats.on_site_count}</p>
            <p className="text-xs text-muted-foreground">On-Site</p>
          </div>
          <div>
            <p className="text-lg font-bold text-purple-600">{dayStats.remote_count}</p>
            <p className="text-xs text-muted-foreground">Remoto</p>
          </div>
          <div>
            <p className="text-lg font-bold">{Math.round(dayStats.total_work_minutes / 60)}h</p>
            <p className="text-xs text-muted-foreground">Lavoro</p>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <ScrollArea className="flex-1">
        <div className="p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : timeline.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <CalendarDays className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Nessun intervento pianificato</p>
              <p className="text-sm">per {format(selectedDate, "d MMMM", { locale: it })}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {timeline.map((ticket, index) => (
                <TimelineCard
                  key={ticket.id}
                  ticket={ticket}
                  index={index + 1}
                  onClick={() => handleTicketClick(ticket.id)}
                  getPriorityColor={getPriorityColor}
                />
              ))}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Schedule Appointment Dialog */}
      {selectedTicketForSchedule && (
        <TecnicoScheduleAppointment
          open={showScheduleDialog}
          onOpenChange={(open) => {
            setShowScheduleDialog(open);
            if (!open) setSelectedTicketForSchedule(null);
          }}
          ticketId={selectedTicketForSchedule}
        />
      )}
    </div>
  );
}

interface TimelineCardProps {
  ticket: ScheduledTicket;
  index: number;
  onClick: () => void;
  getPriorityColor: (priority: string) => string;
}

function TimelineCard({ ticket, index, onClick, getPriorityColor }: TimelineCardProps) {
  const isOnSite = ticket.intervention_type === "on_site";
  const isHotline = !isOnSite;

  return (
    <Card 
      className={cn(
        "cursor-pointer hover:shadow-md transition-shadow",
        isHotline && "border-purple-200 dark:border-purple-800"
      )}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex gap-3">
          {/* Index/Type indicator */}
          <div className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0",
            isOnSite 
              ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
              : "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300"
          )}>
            {isOnSite ? index : <Phone className="h-4 w-4" />}
          </div>

          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-1">
              <div className="flex items-center gap-2">
                {ticket.scheduled_time && (
                  <span className="text-sm font-semibold">
                    {ticket.scheduled_time.slice(0, 5)}
                  </span>
                )}
                <Badge 
                  variant="outline" 
                  className={cn(
                    "text-xs",
                    isOnSite ? "border-blue-300 text-blue-700" : "border-purple-300 text-purple-700"
                  )}
                >
                  {isOnSite ? "On-Site" : "Da Remoto"}
                </Badge>
              </div>
              <div className={cn("w-2 h-2 rounded-full shrink-0", getPriorityColor(ticket.priority))} />
            </div>

            {/* Client & Subject */}
            <div className="flex items-center gap-1 mb-1">
              <Building2 className="h-3 w-3 text-muted-foreground shrink-0" />
              <p className="font-medium text-sm truncate">
                {ticket.client?.company_name || "Cliente"}
              </p>
            </div>
            <p className="text-sm text-muted-foreground line-clamp-1 mb-2">
              {ticket.subject}
            </p>

            {/* Footer */}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>~{ticket.estimated_duration_minutes || 60} min</span>
              </div>
              
              {isOnSite && ticket.client?.installation_address && (
                <div className="flex items-center gap-1 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{ticket.client.installation_address}</span>
                </div>
              )}

              {ticket.appointment_confirmed && (
                <Badge variant="secondary" className="text-xs bg-green-100 text-green-700">
                  Confermato
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
