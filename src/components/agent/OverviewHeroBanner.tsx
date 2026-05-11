import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Wifi, WifiOff, AlertTriangle, RefreshCw, Truck, Plus,
  MessageSquare, Activity, Clock, Sparkles, Zap
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface OverviewHeroBannerProps {
  isOffline: boolean;
  lastUpdate?: string | null;
  panelMessage?: string | null;
  errorMessage?: string | null;
  openAlerts: number;
  openTickets: number;
  onRefresh?: () => void;
  onNewTicket?: () => void;
  onNewDelivery?: () => void;
  onAskSara?: () => void;
  onTriggerScan?: () => void;
  refreshing?: boolean;
  triggeringScan?: boolean;
}

export function OverviewHeroBanner({
  isOffline, lastUpdate, panelMessage, errorMessage,
  openAlerts, openTickets,
  onRefresh, onNewTicket, onNewDelivery, onAskSara, onTriggerScan,
  refreshing, triggeringScan
}: OverviewHeroBannerProps) {
  const statusColor = isOffline
    ? "from-destructive/15 to-destructive/5 border-destructive/40"
    : errorMessage
      ? "from-warning/15 to-warning/5 border-warning/40"
      : "from-green-500/15 to-green-500/5 border-green-500/40";

  return (
    <Card className={cn("border-2 shadow-md bg-gradient-to-br p-4", statusColor)}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Status block */}
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <div className={cn(
            "h-14 w-14 rounded-xl flex items-center justify-center shadow-sm shrink-0",
            isOffline ? "bg-destructive/20" : errorMessage ? "bg-warning/20" : "bg-green-500/20"
          )}>
            {isOffline ? (
              <WifiOff className="h-7 w-7 text-destructive" />
            ) : errorMessage ? (
              <AlertTriangle className="h-7 w-7 text-warning" />
            ) : (
              <Wifi className="h-7 w-7 text-green-700 dark:text-green-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold">
                {isOffline ? "Dispositivo Offline" : errorMessage ? "Attenzione richiesta" : "Operativo"}
              </h2>
              {!isOffline && (
                <Badge variant="outline" className="bg-background/80 font-semibold gap-1">
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  LIVE
                </Badge>
              )}
              {openAlerts > 0 && (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="h-3 w-3" /> {openAlerts} alert
                </Badge>
              )}
              {openTickets > 0 && (
                <Badge variant="secondary" className="gap-1 font-semibold">
                  {openTickets} ticket aperti
                </Badge>
              )}
            </div>

            {(panelMessage || errorMessage) && (
              <div className="mt-2 flex items-start gap-2 bg-background/60 rounded-md px-3 py-2 border">
                <MessageSquare className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                <div className="text-sm">
                  <span className="text-muted-foreground font-medium">Pannello: </span>
                  <span className={cn("font-semibold", errorMessage && "text-warning")}>
                    {errorMessage || panelMessage}
                  </span>
                </div>
              </div>
            )}

            {lastUpdate && (
              <div className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                Ultima sincronizzazione {formatDistanceToNow(new Date(lastUpdate), { addSuffix: true, locale: it })}
              </div>
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap gap-2 lg:flex-nowrap shrink-0">
          {onTriggerScan && (
            <Button
              onClick={onTriggerScan}
              disabled={triggeringScan || isOffline}
              size="sm"
              className="font-semibold gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90 shadow-[0_0_20px_hsl(38,92%,50%,0.4)]"
              title={isOffline ? "Agent offline, impossibile inviare comando" : "Forza scan immediato all'agent (letture, stato, supplies)"}
            >
              <Zap className={cn("h-4 w-4", triggeringScan && "animate-pulse")} />
              {triggeringScan ? "Invio..." : "Scan ora"}
            </Button>
          )}
          {onRefresh && (
            <Button onClick={onRefresh} disabled={refreshing} variant="outline" size="sm" className="bg-background/80 font-semibold gap-1.5">
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
              Aggiorna
            </Button>
          )}
          {onNewTicket && (
            <Button onClick={onNewTicket} variant="outline" size="sm" className="bg-background/80 font-semibold gap-1.5">
              <Plus className="h-4 w-4" /> Ticket
            </Button>
          )}
          {onNewDelivery && (
            <Button onClick={onNewDelivery} variant="outline" size="sm" className="bg-background/80 font-semibold gap-1.5">
              <Truck className="h-4 w-4" /> Consegna
            </Button>
          )}
          {onAskSara && (
            <Button onClick={onAskSara} size="sm" className="font-semibold gap-1.5 bg-primary">
              <Sparkles className="h-4 w-4" /> Chiedi a Sara
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
