import React from 'react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { useNavigate } from 'react-router-dom';
import { 
  ExternalLink, 
  UserPlus, 
  XCircle, 
  Clock, 
  Building2, 
  Printer, 
  User,
  Calendar,
  AlertCircle,
  Pencil,
  Download,
  CheckCircle,
  Route,
  Timer
} from 'lucide-react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { Ticket } from '@/hooks/useTickets';
import { useTicketClosure } from '@/hooks/useTicketContext';
interface TicketQuickViewSheetProps {
  ticket: Ticket | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAssign: (ticket: Ticket) => void;
  onClose: (ticket: Ticket) => void;
  onEdit?: (ticket: Ticket) => void;
  priorityConfig: Record<string, { label: string; color: string; bgColor: string }>;
  statusConfig: Record<string, { label: string; color: string; bgColor: string }>;
  typeConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }>;
}

export function TicketQuickViewSheet({
  ticket,
  open,
  onOpenChange,
  onAssign,
  onClose,
  onEdit,
  priorityConfig,
  statusConfig,
  typeConfig,
}: TicketQuickViewSheetProps) {
  const navigate = useNavigate();
  const { data: closureData } = useTicketClosure(ticket?.status === 'chiuso' ? ticket.id : null);

  if (!ticket) return null;

  const priorityInfo = priorityConfig[ticket.priority] || priorityConfig.media;
  const statusInfo = statusConfig[ticket.status] || statusConfig.aperto;
  const typeInfo = typeConfig[ticket.ticket_type] || typeConfig.guasto;
  const TypeIcon = typeInfo.icon;

  const handleGoToDetail = () => {
    onOpenChange(false);
    navigate(`/ticket/${ticket.id}`);
  };

  const handleAssign = () => {
    onOpenChange(false);
    onAssign(ticket);
  };

  const handleClose = () => {
    onOpenChange(false);
    onClose(ticket);
  };

  const handleEdit = () => {
    if (onEdit) {
      onEdit(ticket);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="text-left">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TypeIcon className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">
                #{ticket.ticket_number}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Badge 
                variant="outline" 
                className={cn("text-xs", priorityInfo.color, priorityInfo.bgColor)}
              >
                {priorityInfo.label}
              </Badge>
              <Badge 
                variant="secondary" 
                className={cn("text-xs", statusInfo.color, statusInfo.bgColor)}
              >
                {statusInfo.label}
              </Badge>
            </div>
          </div>
          <DrawerTitle className="text-lg mt-2">
            {ticket.subject}
          </DrawerTitle>
          <DrawerDescription className="text-sm">
            {typeInfo.label}
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4 pb-4 overflow-y-auto">
          {/* Info Cards */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            {/* Client */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Building2 className="h-4 w-4" />
                <span className="text-xs">Cliente</span>
              </div>
              <p className="text-sm font-medium line-clamp-2">
                {ticket.client?.company_name || 'Non specificato'}
              </p>
            </div>

            {/* Machine */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Printer className="h-4 w-4" />
                <span className="text-xs">Macchina</span>
              </div>
              <p className="text-sm font-medium line-clamp-2">
                {ticket.machine ? `${ticket.machine.brand} ${ticket.machine.model}` : 'Non specificata'}
              </p>
            </div>

            {/* Assignee */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <User className="h-4 w-4" />
                <span className="text-xs">Assegnato a</span>
              </div>
              <p className="text-sm font-medium">
                {ticket.assignee 
                  ? `${ticket.assignee.first_name} ${ticket.assignee.last_name}`
                  : 'Non assegnato'}
              </p>
            </div>

            {/* Created */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Calendar className="h-4 w-4" />
                <span className="text-xs">Creato il</span>
              </div>
              <p className="text-sm font-medium">
                {format(new Date(ticket.created_at), 'dd MMM yyyy', { locale: it })}
              </p>
            </div>
          </div>

          {/* Description */}
          {ticket.description && (
            <>
              <Separator className="my-3" />
              <div>
                <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  Descrizione
                </h4>
                <p className="text-sm text-muted-foreground line-clamp-4">
                  {ticket.description}
                </p>
              </div>
            </>
          )}

          {/* Closure Summary */}
          {ticket.status === 'chiuso' && closureData && (
            <>
              <Separator className="my-3" />
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  Riepilogo Chiusura
                </h4>
                {closureData.solution_applied && (
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    <span className="font-medium text-foreground">Soluzione:</span> {closureData.solution_applied}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(ticket as any).labor_hours != null && (
                    <div className="bg-muted/50 rounded-lg p-2 text-center">
                      <Timer className="h-3 w-3 mx-auto mb-1 text-muted-foreground" />
                      <p className="font-medium">{(ticket as any).labor_hours}h</p>
                      <p className="text-muted-foreground">Intervento</p>
                    </div>
                  )}
                  {(ticket as any).travel_km != null && (
                    <div className="bg-muted/50 rounded-lg p-2 text-center">
                      <Route className="h-3 w-3 mx-auto mb-1 text-muted-foreground" />
                      <p className="font-medium">{(ticket as any).travel_km} km</p>
                      <p className="text-muted-foreground">Viaggio</p>
                    </div>
                  )}
                  {(ticket as any).travel_time_minutes != null && (
                    <div className="bg-muted/50 rounded-lg p-2 text-center">
                      <Clock className="h-3 w-3 mx-auto mb-1 text-muted-foreground" />
                      <p className="font-medium">
                        {(() => {
                          const mins = (ticket as any).travel_time_minutes;
                          if (mins < 60) return `${mins}min`;
                          const h = Math.floor(mins / 60);
                          const m = mins % 60;
                          return m > 0 ? `${h}h${m}m` : `${h}h`;
                        })()}
                      </p>
                      <p className="text-muted-foreground">Tempo</p>
                    </div>
                  )}
                </div>
                {ticket.closed_at && (
                  <p className="text-xs text-muted-foreground">
                    Chiuso il {format(new Date(ticket.closed_at), 'dd/MM/yyyy HH:mm', { locale: it })}
                  </p>
                )}
              </div>
            </>
          )}

          {ticket.sla_due_at && (
            <>
              <Separator className="my-3" />
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">SLA:</span>
                <span className={cn(
                  "font-medium",
                  new Date(ticket.sla_due_at) < new Date() && ticket.status !== 'chiuso' 
                    ? "text-destructive" 
                    : "text-foreground"
                )}>
                  {format(new Date(ticket.sla_due_at), 'dd/MM/yyyy HH:mm', { locale: it })}
                </span>
              </div>
            </>
          )}
        </div>

        <DrawerFooter className="flex-row flex-wrap gap-2 pt-2">
          {ticket.status !== 'chiuso' && (
            <>
              {onEdit && (
                <Button 
                  variant="outline" 
                  className="flex-1 min-w-[45%]" 
                  onClick={handleEdit}
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Modifica
                </Button>
              )}
              <Button 
                variant="outline" 
                className="flex-1 min-w-[45%]" 
                onClick={handleAssign}
              >
                <UserPlus className="h-4 w-4 mr-2" />
                Assegna
              </Button>
              <Button 
                variant="outline" 
                className="flex-1 min-w-[45%] text-destructive hover:text-destructive" 
                onClick={handleClose}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Chiudi
              </Button>
            </>
          )}
          <Button 
            variant="outline"
            className="flex-1 min-w-[45%]" 
            onClick={async () => {
              const { downloadBlankRapportino } = await import('@/lib/blankRapportinoGenerator');
              const { toast } = await import('sonner');
              try {
                await downloadBlankRapportino(ticket.id);
                toast.success('Rapportino scaricato');
              } catch {
                toast.error('Errore nel download');
              }
            }}
          >
            <Download className="h-4 w-4 mr-2" />
            Rapportino
          </Button>
          <Button className="flex-1 min-w-[45%]" onClick={handleGoToDetail}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Elabora Ticket
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
