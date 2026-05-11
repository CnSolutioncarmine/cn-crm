import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { History, FileClock, PlayCircle, MessageCircle, CheckCircle2, XCircle, PauseCircle, CalendarClock } from "lucide-react";
import { format, differenceInMinutes } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface SLATimelineCardProps {
  ticket: {
    id: string;
    priority?: string | null;
    created_at: string;
    first_response_at?: string | null;
    resolved_at?: string | null;
    closed_at?: string | null;
    sla_policy_id?: string | null;
    sla_response_due_at?: string | null;
    sla_due_at?: string | null;
    sla_response_met_at?: string | null;
    sla_response_breached?: boolean | null;
    sla_breached?: boolean | null;
    sla_paused_at?: string | null;
    sla_pause_reason?: string | null;
    sla_total_paused_minutes?: number | null;
  };
  className?: string;
}

const DAY_LABELS = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

function fmtMinutes(min?: number | null) {
  if (!min || min <= 0) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  return format(new Date(iso), "dd/MM/yyyy HH:mm", { locale: it });
}

export function SLATimelineCard({ ticket, className }: SLATimelineCardProps) {
  const { data: policy } = useQuery({
    queryKey: ["sla_policy", ticket.sla_policy_id],
    enabled: !!ticket.sla_policy_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sla_policies")
        .select("*")
        .eq("id", ticket.sla_policy_id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const priority = (ticket.priority ?? "normal").toLowerCase();
  const respKey = `response_time_${priority}` as keyof typeof policy;
  const resoKey = `resolution_time_${priority}` as keyof typeof policy;
  const respMin = policy ? (policy as any)[respKey] : null;
  const resoMin = policy ? (policy as any)[resoKey] : null;

  const events: Array<{
    icon: React.ReactNode;
    label: string;
    time?: string | null;
    detail?: string;
    tone?: "default" | "success" | "danger" | "warning" | "muted";
  }> = [
    {
      icon: <PlayCircle className="h-3.5 w-3.5" />,
      label: "Apertura ticket",
      time: ticket.created_at,
      tone: "default",
    },
    {
      icon: <CalendarClock className="h-3.5 w-3.5" />,
      label: "Scadenza prima risposta",
      time: ticket.sla_response_due_at,
      tone: ticket.sla_response_breached ? "danger" : "muted",
    },
    {
      icon: <MessageCircle className="h-3.5 w-3.5" />,
      label: "Prima risposta",
      time: ticket.sla_response_met_at ?? ticket.first_response_at,
      tone: ticket.first_response_at
        ? (ticket.sla_response_breached ? "warning" : "success")
        : "muted",
      detail: (() => {
        if (!ticket.first_response_at || !ticket.sla_response_due_at) return undefined;
        const diff = differenceInMinutes(new Date(ticket.first_response_at), new Date(ticket.sla_response_due_at));
        return diff <= 0 ? `In tempo (${fmtMinutes(-diff)} di anticipo)` : `In ritardo di ${fmtMinutes(diff)}`;
      })(),
    },
    {
      icon: <CalendarClock className="h-3.5 w-3.5" />,
      label: "Scadenza risoluzione",
      time: ticket.sla_due_at,
      tone: ticket.sla_breached ? "danger" : "muted",
    },
    {
      icon: ticket.sla_breached ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />,
      label: "Chiusura",
      time: ticket.resolved_at ?? ticket.closed_at,
      tone: (ticket.resolved_at || ticket.closed_at)
        ? (ticket.sla_breached ? "danger" : "success")
        : "muted",
      detail: (() => {
        const closed = ticket.resolved_at ?? ticket.closed_at;
        if (!closed || !ticket.sla_due_at) return undefined;
        const diff = differenceInMinutes(new Date(closed), new Date(ticket.sla_due_at));
        return diff <= 0 ? `In tempo (${fmtMinutes(-diff)} di anticipo)` : `In ritardo di ${fmtMinutes(diff)}`;
      })(),
    },
  ];

  if (ticket.sla_paused_at) {
    events.splice(events.length - 1, 0, {
      icon: <PauseCircle className="h-3.5 w-3.5" />,
      label: "SLA in pausa",
      time: ticket.sla_paused_at,
      tone: "warning",
      detail: ticket.sla_pause_reason ?? undefined,
    });
  }

  const toneClass = (tone?: string) => {
    switch (tone) {
      case "success": return "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200/50";
      case "danger": return "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border-red-200/50";
      case "warning": return "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border-amber-200/50";
      case "muted": return "text-muted-foreground bg-muted/40 border-border/50";
      default: return "text-foreground bg-card border-border";
    }
  };

  const workingDaysLabel = policy?.working_days?.length
    ? policy.working_days.map((d: number) => DAY_LABELS[d]).join(" · ")
    : "—";

  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <FileClock className="h-4 w-4" />
          Cronologia SLA
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Policy block */}
        <div className="rounded-lg border bg-muted/30 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold">
              {policy?.name ?? (ticket.sla_policy_id ? "Policy applicata" : "Nessuna policy SLA")}
            </span>
            <Badge variant="outline" className="text-[10px] uppercase">
              Priorità: {priority}
            </Badge>
          </div>
          {policy && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div>
                <span className="text-muted-foreground">Risposta: </span>
                <span className="font-medium">{fmtMinutes(respMin as number)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Risoluzione: </span>
                <span className="font-medium">{fmtMinutes(resoMin as number)}</span>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Calcolo: </span>
                <span className="font-medium">
                  {policy.business_hours_only
                    ? `Business ${policy.business_start?.slice(0,5)}–${policy.business_end?.slice(0,5)}`
                    : "24/7"}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">Giorni lavorativi: </span>
                <span className="font-medium">{workingDaysLabel}</span>
              </div>
              {!!ticket.sla_total_paused_minutes && (
                <div className="col-span-2">
                  <span className="text-muted-foreground">Tempo in pausa: </span>
                  <span className="font-medium">{fmtMinutes(ticket.sla_total_paused_minutes)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <Separator />

        {/* Timeline */}
        <ol className="relative space-y-2">
          {events.map((ev, idx) => (
            <li key={idx} className={cn("flex items-start gap-2 rounded-md border px-2.5 py-1.5", toneClass(ev.tone))}>
              <div className="mt-0.5 shrink-0">{ev.icon}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-medium">{ev.label}</span>
                  <span className="text-[11px] tabular-nums opacity-90">{fmtDate(ev.time)}</span>
                </div>
                {ev.detail && (
                  <p className="text-[10px] opacity-80 mt-0.5">{ev.detail}</p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}