import { useTicketActivityLog, actionConfig } from "@/hooks/useTicketActivityLog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, AlertCircle } from "lucide-react";
import * as Icons from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface TecnicoTicketAuditTrailProps {
  ticketId: string;
}

export function TecnicoTicketAuditTrail({ ticketId }: TecnicoTicketAuditTrailProps) {
  const { data: activities, isLoading } = useTicketActivityLog(ticketId, { includeInternal: true });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Cronologia azioni
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!activities || activities.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Cronologia azioni
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4 justify-center">
            <AlertCircle className="h-4 w-4" />
            Nessuna attività registrata
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2 justify-between">
          <span className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Cronologia azioni
          </span>
          <span className="text-xs font-normal text-muted-foreground">
            {activities.length} eventi
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[60vh] px-4 pb-4">
          <div className="relative">
            <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" />
            {activities.map((entry) => {
              const config = actionConfig[entry.action as keyof typeof actionConfig] ?? {
                label: entry.action,
                icon: "Activity",
                color: "text-muted-foreground",
              };
              const IconComp = (Icons as any)[config.icon] ?? Icons.Activity;
              const date = new Date(entry.created_at);
              return (
                <div key={entry.id} className="flex gap-3 py-2 relative">
                  <div className={cn(
                    "h-8 w-8 rounded-full bg-card border-2 border-border flex items-center justify-center shrink-0 z-10",
                    config.color
                  )}>
                    <IconComp className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium leading-tight">
                        {config.label}
                      </p>
                      <span className="text-[10px] text-muted-foreground shrink-0">
                        {formatDistanceToNow(date, { locale: it, addSuffix: true })}
                      </span>
                    </div>
                    {entry.actor_name && (
                      <p className="text-xs text-muted-foreground truncate">
                        {entry.actor_name}
                      </p>
                    )}
                    {(entry.old_value || entry.new_value) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {entry.field_changed && <span className="font-medium">{entry.field_changed}: </span>}
                        {entry.old_value && <span className="line-through opacity-60">{entry.old_value}</span>}
                        {entry.old_value && entry.new_value && <span className="mx-1">→</span>}
                        {entry.new_value && <span className="text-foreground">{entry.new_value}</span>}
                      </p>
                    )}
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {format(date, "dd/MM/yyyy HH:mm:ss", { locale: it })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
