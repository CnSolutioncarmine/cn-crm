import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  Plus, UserCheck, Clock, Wrench, CheckCircle, RotateCcw, 
  Shield, DollarSign, AlertTriangle, TrendingUp, MessageSquare
} from 'lucide-react';
import { format, formatDistanceStrict } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useTicketActivityLog, TicketActivityLogEntry } from '@/hooks/useTicketActivityLog';

interface TicketLifecycleTimelineProps {
  ticketId: string;
}

// Lifecycle phases with their visual config
const lifecyclePhases = [
  { key: 'created', label: 'Apertura', icon: Plus, colorClass: 'bg-green-500' },
  { key: 'assigned', label: 'Assegnazione', icon: UserCheck, colorClass: 'bg-blue-500' },
  { key: 'in_lavorazione', label: 'Lavorazione', icon: Wrench, colorClass: 'bg-orange-500' },
  { key: 'otp_verified', label: 'Verifica OTP', icon: Shield, colorClass: 'bg-indigo-500' },
  { key: 'closed', label: 'Chiusura', icon: CheckCircle, colorClass: 'bg-emerald-600' },
  { key: 'billing', label: 'Fatturazione', icon: DollarSign, colorClass: 'bg-amber-500' },
  { key: 'reopened', label: 'Riapertura', icon: RotateCcw, colorClass: 'bg-red-500' },
] as const;

interface PhaseData {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  reached: boolean;
  timestamp: string | null;
  actor: string | null;
  details?: string;
  duration?: string; // time from previous phase
}

export function TicketLifecycleTimeline({ ticketId }: TicketLifecycleTimelineProps) {
  const { data: activities, isLoading } = useTicketActivityLog(ticketId, { includeInternal: true });

  const phases = useMemo(() => {
    if (!activities || activities.length === 0) return [];

    // Sort chronologically
    const sorted = [...activities].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    const findActivity = (action: string): TicketActivityLogEntry | undefined =>
      sorted.find(a => a.action === action);

    const findStatusChange = (newStatus: string): TicketActivityLogEntry | undefined =>
      sorted.find(a => a.action === 'status_changed' && a.new_value === newStatus);

    // Build phase data
    const created = findActivity('created');
    const assigned = findActivity('assigned');
    const inLavorazione = findStatusChange('in_lavorazione');
    const closed = findActivity('closed') || findStatusChange('chiuso') || findStatusChange('risolto');
    const reopened = findActivity('reopened');
    const escalated = findActivity('escalated');

    // Check billing status changes from metadata or field_changed
    const billingReady = sorted.find(a => 
      a.action === 'status_changed' && a.field_changed === 'billing_status'
    );

    const result: PhaseData[] = [];
    let prevTimestamp: Date | null = null;

    const addPhase = (
      phase: typeof lifecyclePhases[number],
      activity: TicketActivityLogEntry | undefined,
      details?: string
    ) => {
      const timestamp = activity ? new Date(activity.created_at) : null;
      let duration: string | undefined;
      if (timestamp && prevTimestamp) {
        duration = formatDistanceStrict(timestamp, prevTimestamp, { locale: it });
      }
      if (timestamp) prevTimestamp = timestamp;

      result.push({
        ...phase,
        reached: !!activity,
        timestamp: activity?.created_at || null,
        actor: activity?.actor_name || null,
        details,
        duration,
      });
    };

    addPhase(lifecyclePhases[0], created, created?.metadata?.channel ? `Canale: ${created.metadata.channel}` : undefined);
    addPhase(lifecyclePhases[1], assigned, assigned?.new_value ? `A: ${assigned.new_value}` : undefined);
    addPhase(lifecyclePhases[2], inLavorazione);
    
    // OTP - only show if there was an OTP verification
    const otpActivity = sorted.find(a => 
      a.metadata?.otp_verified || a.action === 'status_changed' && a.metadata?.otp
    );
    // We'll check the ticket directly for OTP
    addPhase(lifecyclePhases[3], otpActivity);
    
    addPhase(lifecyclePhases[4], closed);
    addPhase(lifecyclePhases[5], billingReady, billingReady?.new_value ? `Stato: ${billingReady.new_value}` : undefined);
    
    if (reopened) {
      addPhase(lifecyclePhases[6], reopened, reopened.metadata?.reason ? `Motivo: ${reopened.metadata.reason}` : undefined);
    }

    // Also add escalation if present
    if (escalated) {
      result.splice(3, 0, {
        key: 'escalated',
        label: 'Escalation',
        icon: TrendingUp,
        colorClass: 'bg-red-500',
        reached: true,
        timestamp: escalated.created_at,
        actor: escalated.actor_name,
        details: escalated.new_value ? `Livello: ${escalated.new_value}` : undefined,
        duration: undefined,
      });
    }

    return result;
  }, [activities]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (phases.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Nessun dato disponibile per la timeline</p>
        </CardContent>
      </Card>
    );
  }

  // Find the last reached phase index
  const lastReachedIdx = phases.reduce((acc, p, i) => p.reached ? i : acc, -1);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Ciclo di Vita Ticket
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Horizontal progress bar (desktop) */}
        <div className="hidden md:block mb-6">
          <div className="flex items-center justify-between relative">
            {/* Background line */}
            <div className="absolute top-5 left-6 right-6 h-1 bg-muted rounded-full" />
            {/* Progress line */}
            {lastReachedIdx >= 0 && (
              <div 
                className="absolute top-5 left-6 h-1 bg-primary rounded-full transition-all duration-700"
                style={{ width: `calc(${(lastReachedIdx / Math.max(phases.length - 1, 1)) * 100}% - 48px)` }}
              />
            )}
            
            {phases.map((phase, idx) => {
              const Icon = phase.icon;
              return (
                <div key={phase.key + idx} className="flex flex-col items-center z-10 relative" style={{ flex: 1 }}>
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300",
                    phase.reached 
                      ? `${phase.colorClass} border-transparent text-white shadow-md` 
                      : "bg-muted border-border text-muted-foreground"
                  )}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className={cn(
                    "text-xs mt-2 font-medium text-center",
                    phase.reached ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {phase.label}
                  </span>
                  {phase.timestamp && (
                    <span className="text-[10px] text-muted-foreground mt-0.5">
                      {format(new Date(phase.timestamp), 'dd/MM HH:mm')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Vertical detail list */}
        <div className="space-y-0">
          {phases.map((phase, idx) => {
            const Icon = phase.icon;
            const isLast = idx === phases.length - 1;

            return (
              <div key={phase.key + idx} className="flex gap-3 relative">
                {/* Vertical connector */}
                {!isLast && (
                  <div className={cn(
                    "absolute left-[19px] top-10 bottom-0 w-0.5",
                    phase.reached && phases[idx + 1]?.reached ? "bg-primary" : "bg-border"
                  )} />
                )}

                {/* Icon */}
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 z-10",
                  phase.reached 
                    ? `${phase.colorClass} border-transparent text-white` 
                    : "bg-background border-border text-muted-foreground"
                )}>
                  <Icon className="h-4 w-4" />
                </div>

                {/* Content */}
                <div className={cn(
                  "flex-1 pb-5 min-w-0",
                  !phase.reached && "opacity-50"
                )}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={cn(
                      "text-sm font-semibold",
                      phase.reached ? "text-foreground" : "text-muted-foreground"
                    )}>
                      {phase.label}
                    </span>
                    {phase.duration && (
                      <Badge variant="outline" className="text-[10px] h-5 font-normal">
                        +{phase.duration}
                      </Badge>
                    )}
                  </div>

                  {phase.reached && phase.timestamp && (
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <time>
                        {format(new Date(phase.timestamp), "EEEE dd MMMM yyyy 'alle' HH:mm", { locale: it })}
                      </time>
                    </div>
                  )}

                  {phase.actor && (
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <Avatar className="h-5 w-5">
                        <AvatarFallback className="text-[9px] bg-muted">
                          {phase.actor.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-xs text-muted-foreground">{phase.actor}</span>
                    </div>
                  )}

                  {phase.details && (
                    <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded px-2 py-1 inline-block">
                      {phase.details}
                    </p>
                  )}

                  {!phase.reached && (
                    <span className="text-xs text-muted-foreground italic">In attesa...</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
