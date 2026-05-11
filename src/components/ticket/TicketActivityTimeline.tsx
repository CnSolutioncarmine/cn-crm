import { 
  Plus, Eye, UserCheck, RefreshCw, AlertTriangle, TrendingUp, 
  Clock, AlertCircle, MessageSquare, MessageCircle, Paperclip,
  GitMerge, Link, Tag, X, CheckCircle, RotateCcw, Workflow,
  FileText, BookOpen, EyeOff, Star, Activity, Wrench, Route, Timer, MapPin
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useTicketActivityLog, actionConfig, TicketAction, TicketActivityLogEntry } from '@/hooks/useTicketActivityLog';
import { useMPSDeviceCacheBySerial } from '@/hooks/useMPSCacheBySerial';
import { TicketMPSLogEntry } from './TicketMPSLogEntry';
import { useTicket } from '@/hooks/useTickets';
import { useTicketClosure } from '@/hooks/useTicketContext';

interface TicketActivityTimelineProps {
  ticketId: string;
  includeInternal?: boolean;
  maxHeight?: string;
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Plus, Eye, UserCheck, RefreshCw, AlertTriangle, TrendingUp,
  Clock, AlertCircle, MessageSquare, MessageCircle, Paperclip,
  GitMerge, Link, Tag, X, CheckCircle, RotateCcw, Workflow,
  FileText, BookOpen, EyeOff, Star, Activity
};

export function TicketActivityTimeline({ 
  ticketId, 
  includeInternal = false,
  maxHeight = "400px" 
}: TicketActivityTimelineProps) {
  const { data: activities, isLoading: activitiesLoading } = useTicketActivityLog(ticketId, { includeInternal });
  const { data: ticket } = useTicket(ticketId);
  const { data: closureData } = useTicketClosure(ticket?.status === 'chiuso' ? ticketId : null);
  
  // Get MPS data based on machine serial number
  const serialNumber = ticket?.machine?.serial_number || null;
  const { data: mpsData, isLoading: mpsLoading } = useMPSDeviceCacheBySerial(serialNumber);

  const isLoading = activitiesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
      </div>
    );
  }

  const getIcon = (action: TicketAction) => {
    const config = actionConfig[action];
    const IconComponent = iconMap[config?.icon] || Clock;
    return <IconComponent className={cn("h-4 w-4", config?.color)} />;
  };

  const formatActivityMessage = (activity: TicketActivityLogEntry) => {
    const config = actionConfig[activity.action];
    let message = config?.label || activity.action;

    if (activity.field_changed) {
      if (activity.old_value && activity.new_value) {
        message += `: ${activity.old_value} → ${activity.new_value}`;
      } else if (activity.new_value) {
        message += `: ${activity.new_value}`;
      }
    }

    return message;
  };

  const getActorInitials = (name: string | null) => {
    if (!name) return 'SYS';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getActorTypeLabel = (type: string) => {
    switch (type) {
      case 'system': return 'Sistema';
      case 'user': return 'Operatore';
      case 'customer': return 'Cliente';
      case 'automation': return 'Automazione';
      default: return type;
    }
  };

  return (
    <div className="space-y-4">
      {/* MPS Device Data Section */}
      {serialNumber && (
        <Collapsible defaultOpen={!!mpsData}>
          <CollapsibleTrigger className="flex items-center gap-2 w-full p-2 rounded-lg bg-primary/5 hover:bg-primary/10 transition-colors">
            <Activity className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Dati MPS Monitor</span>
            {mpsLoading && (
              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary ml-2" />
            )}
            {mpsData && !mpsLoading && (
              <Badge variant="secondary" className="ml-auto text-xs">
                S/N: {serialNumber}
              </Badge>
            )}
            {!mpsData && !mpsLoading && (
              <Badge variant="outline" className="ml-auto text-xs text-muted-foreground">
                Nessun dato disponibile
              </Badge>
            )}
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-3">
            {mpsData ? (
              <TicketMPSLogEntry mpsData={mpsData} />
            ) : (
              <div className="text-sm text-muted-foreground p-3 bg-muted/30 rounded-lg">
                <p>Nessun dato MPS trovato per la matricola: <strong>{serialNumber}</strong></p>
                <p className="text-xs mt-1">Verifica che il dispositivo sia sincronizzato con MPS Monitor.</p>
              </div>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* Closure Summary */}
      {ticket?.status === 'chiuso' && closureData && (
        <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-primary" />
            <span className="font-semibold text-sm">Riepilogo Chiusura</span>
            {ticket.closed_at && (
              <Badge variant="secondary" className="ml-auto text-xs">
                {format(new Date(ticket.closed_at), 'dd MMM yyyy HH:mm', { locale: it })}
              </Badge>
            )}
          </div>

          {closureData.solution_applied && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Soluzione applicata</p>
              <p className="text-sm">{closureData.solution_applied}</p>
            </div>
          )}

          {closureData.root_cause && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Causa radice</p>
              <p className="text-sm">{closureData.root_cause}</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-sm">
              <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Intervento:</span>
              <span className="font-medium">{(ticket as any).labor_hours || 0}h</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <Route className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Viaggio:</span>
              <span className="font-medium">{(ticket as any).travel_km || 0} km</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <Timer className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">Tempo:</span>
              <span className="font-medium">
                {(ticket as any).travel_time_minutes 
                  ? `${Math.floor((ticket as any).travel_time_minutes / 60)}h ${(ticket as any).travel_time_minutes % 60}m`
                  : '0m'}
              </span>
            </div>
          </div>

          {closureData.resolution_type && (
            <Badge variant="outline" className="text-xs">
              {closureData.resolution_type === 'fixed' ? 'Risolto' : 
               closureData.resolution_type === 'deferred' ? 'Differito' :
               closureData.resolution_type === 'replaced_part' ? 'Parte sostituita' : 
               closureData.resolution_type === 'installation' ? 'Installazione' :
               closureData.resolution_type}
            </Badge>
          )}
        </div>
      )}

      {/* Activity Timeline */}
      <ScrollArea style={{ maxHeight }} className="pr-4">
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />

          {(!activities || activities.length === 0) ? (
            <div className="text-center py-8 text-muted-foreground pl-10">
              Nessuna attività registrata
            </div>
          ) : (
            <div className="space-y-4">
              {activities.map((activity, index) => (
                <div key={activity.id} className="relative flex gap-4 pl-10">
                  {/* Timeline dot */}
                  <div className="absolute left-2 top-1 w-4 h-4 rounded-full bg-background border-2 border-border flex items-center justify-center">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      activity.action === 'created' ? 'bg-green-500' :
                      activity.action === 'closed' ? 'bg-blue-500' :
                      activity.action === 'sla_breached' ? 'bg-destructive' :
                      activity.action === 'escalated' ? 'bg-orange-500' :
                      'bg-muted-foreground'
                    )} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {getIcon(activity.action)}
                        <span className="text-sm font-medium truncate">
                          {formatActivityMessage(activity)}
                        </span>
                      </div>
                      <time className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(activity.created_at), 'dd MMM HH:mm', { locale: it })}
                      </time>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <Avatar className="h-5 w-5">
                        <AvatarFallback className="text-[10px]">
                          {getActorInitials(activity.actor_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs text-muted-foreground">
                        {activity.actor_name || getActorTypeLabel(activity.actor_type)}
                      </span>
                      {activity.is_internal && (
                        <Badge variant="outline" className="text-[10px] h-4">
                          Interno
                        </Badge>
                      )}
                    </div>

                    {/* Additional metadata */}
                    {activity.metadata && Object.keys(activity.metadata).length > 0 && (
                      <div className="mt-2 text-xs text-muted-foreground bg-muted/50 rounded p-2">
                        {activity.metadata.response_time_minutes && (
                          <span>Tempo risposta: {Math.round(activity.metadata.response_time_minutes)} min</span>
                        )}
                        {activity.metadata.channel && (
                          <span>Canale: {activity.metadata.channel}</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
