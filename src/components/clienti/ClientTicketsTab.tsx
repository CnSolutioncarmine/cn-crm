import { useNavigate } from "react-router-dom";
import { Ticket, Plus, Loader2, Clock, AlertTriangle, CheckCircle, Wrench, ArrowRight, User, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useTicketsByClient, type Ticket as TicketType } from "@/hooks/useTickets";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

const priorityConfig: Record<string, { bg: string; text: string; label: string; icon: React.ElementType; ring: string }> = {
  bassa: { bg: "bg-muted", text: "text-muted-foreground", label: "Bassa", icon: Clock, ring: "" },
  normale: { bg: "bg-blue-500/10", text: "text-blue-600", label: "Normale", icon: Clock, ring: "" },
  alta: { bg: "bg-amber-500/10", text: "text-amber-600", label: "Alta", icon: AlertTriangle, ring: "ring-2 ring-amber-500/20" },
  fermo_macchina: { bg: "bg-red-500/10", text: "text-red-600", label: "Fermo Macchina", icon: AlertTriangle, ring: "ring-2 ring-red-500/30 animate-pulse" },
};

const statusConfig: Record<string, { bg: string; text: string; label: string; progress: number; border: string }> = {
  aperto: { bg: "bg-blue-500/10", text: "text-blue-600", label: "Aperto", progress: 10, border: "border-l-blue-500" },
  assegnato: { bg: "bg-amber-500/10", text: "text-amber-600", label: "Assegnato", progress: 30, border: "border-l-amber-500" },
  in_lavorazione: { bg: "bg-purple-500/10", text: "text-purple-600", label: "In Lavorazione", progress: 60, border: "border-l-purple-500" },
  in_attesa_ricambi: { bg: "bg-orange-500/10", text: "text-orange-600", label: "Attesa Ricambi", progress: 50, border: "border-l-orange-500" },
  risolto: { bg: "bg-status-active/10", text: "text-status-active", label: "Risolto", progress: 100, border: "border-l-status-active" },
  chiuso: { bg: "bg-muted", text: "text-muted-foreground", label: "Chiuso", progress: 100, border: "border-l-muted-foreground" },
};

const typeConfig: Record<string, { label: string; icon: string; color: string }> = {
  guasto: { label: "Guasto", icon: "⚠️", color: "bg-red-500" },
  manutenzione: { label: "Manutenzione", icon: "🔧", color: "bg-blue-500" },
  installazione: { label: "Installazione", icon: "📦", color: "bg-green-500" },
  ritiro: { label: "Ritiro", icon: "🚚", color: "bg-orange-500" },
  formazione: { label: "Formazione", icon: "📚", color: "bg-purple-500" },
  altro: { label: "Altro", icon: "📋", color: "bg-gray-500" },
};

interface ClientTicketsTabProps {
  clientId: string;
}

export function ClientTicketsTab({ clientId }: ClientTicketsTabProps) {
  const navigate = useNavigate();
  const { data: tickets = [], isLoading } = useTicketsByClient(clientId);

  const openTickets = tickets.filter(t => !["risolto", "chiuso"].includes(t.status));
  const resolvedTickets = tickets.filter(t => t.status === "risolto");
  const urgentTickets = openTickets.filter(t => ["alta", "fermo_macchina"].includes(t.priority));
  const waitingParts = tickets.filter(t => t.status === "in_attesa_ricambi");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-lg">Ticket Assistenza</h3>
          <p className="text-sm text-muted-foreground">
            {openTickets.length} aperti 
            {urgentTickets.length > 0 && <span className="text-red-600 font-medium"> • {urgentTickets.length} urgenti</span>}
            {waitingParts.length > 0 && <span className="text-orange-600"> • {waitingParts.length} in attesa ricambi</span>}
            <span className="text-status-active"> • {resolvedTickets.length} risolti</span>
          </p>
        </div>
        <Button size="sm" onClick={() => navigate("/ticket")} className="gap-2">
          <Plus className="w-4 h-4" />
          Nuovo Ticket
        </Button>
      </div>

      {tickets.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
              <Ticket className="w-8 h-8 text-muted-foreground/50" />
            </div>
            <h4 className="font-medium text-foreground mb-1">Nessun ticket</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Non ci sono richieste di assistenza per questo cliente
            </p>
            <Button 
              variant="outline" 
              onClick={() => navigate("/ticket")}
            >
              <Plus className="w-4 h-4 mr-2" />
              Crea ticket
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => {
            const priority = priorityConfig[ticket.priority] || priorityConfig.normale;
            const status = statusConfig[ticket.status] || statusConfig.aperto;
            const typeInfo = typeConfig[ticket.ticket_type] || typeConfig.altro;
            const PriorityIcon = priority.icon;
            const isClosed = ["risolto", "chiuso"].includes(ticket.status);
            const isUrgent = ["alta", "fermo_macchina"].includes(ticket.priority);

            return (
              <Card 
                key={ticket.id} 
                className={cn(
                  "cursor-pointer hover:shadow-lg transition-all duration-200 border-l-4 overflow-hidden group",
                  status.border,
                  priority.ring,
                  isClosed && "opacity-70"
                )}
                onClick={() => navigate(`/ticket`)}
              >
                <CardContent className="p-0">
                  {/* Header */}
                  <div className={cn(
                    "px-4 py-3 flex items-center justify-between",
                    "bg-gradient-to-r from-muted/50 to-transparent"
                  )}>
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-lg",
                        isUrgent ? "bg-red-500/20 animate-pulse" : "bg-muted"
                      )}>
                        {typeInfo.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-foreground">
                            {ticket.ticket_number}
                          </p>
                          <Badge 
                            variant="outline"
                            className={cn("text-[10px]", priority.bg, priority.text)}
                          >
                            <PriorityIcon className="w-3 h-3 mr-1" />
                            {priority.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {typeInfo.label} • {formatDistanceToNow(new Date(ticket.opened_at), { addSuffix: true, locale: it })}
                        </p>
                      </div>
                    </div>
                    <Badge 
                      variant="outline"
                      className={cn("text-[10px] font-medium", status.bg, status.text)}
                    >
                      {isClosed ? <CheckCircle className="w-3 h-3 mr-1" /> : <Clock className="w-3 h-3 mr-1" />}
                      {status.label}
                    </Badge>
                  </div>

                  {/* Main Content */}
                  <div className="p-4 space-y-3">
                    {/* Subject */}
                    <p className="font-medium text-foreground">
                      {ticket.subject}
                    </p>

                    {/* Machine Info */}
                    {ticket.machine && (
                      <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-lg px-3 py-2">
                        <span className="text-lg">🖨️</span>
                        <div>
                          <p className="font-medium text-foreground">
                            {ticket.machine.brand} {ticket.machine.model}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            S/N: {ticket.machine.serial_number}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Progress Bar */}
                    {!isClosed && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Avanzamento</span>
                          <span className="font-medium">{status.progress}%</span>
                        </div>
                        <Progress value={status.progress} className="h-1.5" />
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      {/* Assignee */}
                      {ticket.assignee ? (
                        <div className="flex items-center gap-2">
                          <Avatar className="w-6 h-6">
                            <AvatarFallback className="text-xs bg-primary/10 text-primary">
                              {ticket.assignee.first_name?.[0]}{ticket.assignee.last_name?.[0]}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs text-muted-foreground">
                            {ticket.assignee.first_name} {ticket.assignee.last_name}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <User className="w-4 h-4" />
                          <span>Non assegnato</span>
                        </div>
                      )}

                      {/* Quick Action */}
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-xs text-primary flex items-center gap-1">
                          Visualizza dettagli <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
