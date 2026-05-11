import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, History, XCircle, CheckCircle2, PlayCircle } from "lucide-react";
import { useTicketSessionsHistory } from "@/hooks/useInterventionSession";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface TicketSessionsHistoryProps {
  ticketId: string;
}

function formatDuration(start: string, end: string | null): string {
  if (!end) return "in corso";
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (ms <= 0) return "—";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function TicketSessionsHistory({ ticketId }: TicketSessionsHistoryProps) {
  const { data: sessions, isLoading } = useTicketSessionsHistory(ticketId);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <History className="h-4 w-4" />
          Storico interventi
          {sessions && sessions.length > 0 && (
            <Badge variant="outline" className="text-xs">
              {sessions.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {!isLoading && (!sessions || sessions.length === 0) && (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Nessuna sessione di intervento registrata.
          </p>
        )}

        {!isLoading &&
          sessions?.map((s: any) => {
            const status = s.status as "in_progress" | "completed" | "cancelled";
            const tech = s.employee
              ? `${s.employee.first_name ?? ""} ${s.employee.last_name ?? ""}`.trim()
              : "Tecnico";
            const canceller = s.canceller
              ? `${s.canceller.first_name ?? ""} ${s.canceller.last_name ?? ""}`.trim()
              : null;

            return (
              <div
                key={s.id}
                className={`rounded-lg border p-3 ${
                  status === "cancelled"
                    ? "border-destructive/30 bg-destructive/5"
                    : status === "in_progress"
                    ? "border-primary/40 bg-primary/5"
                    : "bg-muted/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {status === "completed" && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    )}
                    {status === "cancelled" && (
                      <XCircle className="h-4 w-4 text-destructive shrink-0" />
                    )}
                    {status === "in_progress" && (
                      <PlayCircle className="h-4 w-4 text-primary shrink-0 animate-pulse" />
                    )}
                    <span className="font-medium text-sm truncate">{tech}</span>
                  </div>
                  <Badge
                    variant={
                      status === "cancelled"
                        ? "destructive"
                        : status === "in_progress"
                        ? "default"
                        : "secondary"
                    }
                    className="text-[10px] shrink-0"
                  >
                    {status === "completed" && "Completato"}
                    {status === "cancelled" && "Annullato"}
                    {status === "in_progress" && "In corso"}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {format(new Date(s.started_at), "d MMM yyyy HH:mm", { locale: it })}
                  </span>
                  <span>· Durata: {formatDuration(s.started_at, s.ended_at)}</span>
                </div>

                {status === "cancelled" && s.cancellation_reason && (
                  <div className="mt-2 rounded-md bg-background/60 border border-destructive/20 p-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">
                      Motivo annullamento
                    </p>
                    <p className="text-xs">{s.cancellation_reason}</p>
                    {(canceller || s.cancelled_at) && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {canceller && <>da {canceller} </>}
                        {s.cancelled_at &&
                          `· ${format(new Date(s.cancelled_at), "d MMM HH:mm", { locale: it })}`}
                      </p>
                    )}
                  </div>
                )}

                {status !== "cancelled" && s.notes && (
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">{s.notes}</p>
                )}
              </div>
            );
          })}
      </CardContent>
    </Card>
  );
}
