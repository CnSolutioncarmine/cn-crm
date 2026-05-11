import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageSquare, AlertTriangle, Activity, Clock } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

interface PanelMessageHistoryProps {
  mpsDeviceId?: string | null;
  machineId?: string | null;
  serialNumber?: string | null;
  limit?: number;
  className?: string;
}

interface PanelMessageRow {
  id: string;
  mps_device_id: string;
  serial_number: string | null;
  machine_id: string | null;
  message_type: string;
  message: string | null;
  previous_message: string | null;
  severity: string;
  is_critical: boolean;
  recorded_at: string;
}

const typeIcon = {
  panel: MessageSquare,
  error: AlertTriangle,
  status: Activity,
} as const;

const typeLabel = {
  panel: "Pannello",
  error: "Errore",
  status: "Stato",
} as const;

export function PanelMessageHistory({
  mpsDeviceId,
  machineId,
  serialNumber,
  limit = 100,
  className,
}: PanelMessageHistoryProps) {
  const { data: messages, isLoading } = useQuery({
    queryKey: ["panel-message-history", mpsDeviceId, machineId, serialNumber, limit],
    queryFn: async () => {
      let q = supabase
        .from("mps_panel_message_history")
        .select("*")
        .order("recorded_at", { ascending: false })
        .limit(limit);

      if (mpsDeviceId) q = q.eq("mps_device_id", mpsDeviceId);
      else if (machineId) q = q.eq("machine_id", machineId);
      else if (serialNumber) q = q.eq("serial_number", serialNumber);
      else return [] as PanelMessageRow[];

      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as PanelMessageRow[];
    },
    enabled: !!(mpsDeviceId || machineId || serialNumber),
    staleTime: 60_000,
  });

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" />
          Storico messaggi pannello
          {messages && messages.length > 0 && (
            <Badge variant="secondary" className="ml-auto text-xs">
              {messages.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !messages || messages.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">
            Nessun cambio messaggio registrato per questo dispositivo.
          </div>
        ) : (
          <ScrollArea className="h-[420px] pr-3">
            <ol className="relative border-l border-border ml-2 space-y-3">
              {messages.map((m) => {
                const Icon = typeIcon[m.message_type as keyof typeof typeIcon] || MessageSquare;
                const sevColor =
                  m.severity === "critical"
                    ? "bg-destructive/10 border-destructive/40 text-destructive"
                    : m.severity === "warning"
                      ? "bg-warning/10 border-warning/40 text-warning"
                      : "bg-muted border-border text-foreground";
                return (
                  <li key={m.id} className="ml-4">
                    <span
                      className={cn(
                        "absolute -left-2 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-background",
                        m.is_critical ? "bg-destructive" : m.severity === "warning" ? "bg-warning" : "bg-primary"
                      )}
                    />
                    <div className={cn("rounded-md border px-3 py-2", sevColor)}>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Icon className="h-3.5 w-3.5" />
                        <Badge variant="outline" className="text-[10px] font-semibold">
                          {typeLabel[m.message_type as keyof typeof typeLabel] || m.message_type}
                        </Badge>
                        {m.is_critical && (
                          <Badge variant="destructive" className="text-[10px]">
                            Critico
                          </Badge>
                        )}
                        <span className="text-[11px] text-muted-foreground ml-auto flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDistanceToNow(new Date(m.recorded_at), { addSuffix: true, locale: it })}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-medium break-words">
                        {translateMPSMessage(m.message || "—")}
                      </div>
                      {m.previous_message && (
                        <div className="mt-1 text-[11px] text-muted-foreground italic break-words">
                          Precedente: {translateMPSMessage(m.previous_message)}
                        </div>
                      )}
                      <div className="mt-1 text-[10px] text-muted-foreground">
                        {format(new Date(m.recorded_at), "dd MMM yyyy HH:mm:ss", { locale: it })}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
