import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Plus,
  RefreshCw,
  Pencil,
  Pause,
  XCircle,
  Printer,
  Clock
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ContractHistoryEvent, ContractEventType } from "@/hooks/useContractHistory";

interface ContractHistoryTimelineProps {
  events: ContractHistoryEvent[];
  isLoading?: boolean;
  title?: string;
  maxHeight?: string;
}

const eventConfig: Record<ContractEventType, {
  icon: typeof Plus;
  label: string;
  color: string;
  bgColor: string;
}> = {
  created: {
    icon: Plus,
    label: "Creazione",
    color: "text-green-600",
    bgColor: "bg-green-100"
  },
  renewed: {
    icon: RefreshCw,
    label: "Rinnovo",
    color: "text-blue-600",
    bgColor: "bg-blue-100"
  },
  modified: {
    icon: Pencil,
    label: "Modifica",
    color: "text-yellow-600",
    bgColor: "bg-yellow-100"
  },
  suspended: {
    icon: Pause,
    label: "Sospensione",
    color: "text-orange-600",
    bgColor: "bg-orange-100"
  },
  terminated: {
    icon: XCircle,
    label: "Cessazione",
    color: "text-red-600",
    bgColor: "bg-red-100"
  },
  machine_changed: {
    icon: Printer,
    label: "Cambio Macchina",
    color: "text-purple-600",
    bgColor: "bg-purple-100"
  },
};

const statusLabels: Record<string, string> = {
  attivo: "Attivo",
  sospeso: "Sospeso",
  cessato: "Cessato",
  in_attesa: "In Attesa",
};

const formatCurrency = (value: number | null | undefined): string => {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR"
  }).format(value);
};

interface EventItemProps {
  event: ContractHistoryEvent;
}

const EventItem = ({ event }: EventItemProps) => {
  const config = eventConfig[event.event_type];
  const Icon = config.icon;

  const renderEventDetails = () => {
    switch (event.event_type) {
      case "machine_changed":
        return (
          <div className="mt-2 text-sm space-y-1">
            {event.from_machine && (
              <div className="flex items-center gap-2">
                <Printer className="h-3 w-3 text-muted-foreground" />
                <span className="text-red-600 line-through">
                  {event.from_machine.brand} {event.from_machine.model} ({event.from_machine.serial_number})
                </span>
              </div>
            )}
            {event.to_machine && (
              <div className="flex items-center gap-2">
                <Printer className="h-3 w-3 text-muted-foreground" />
                <span className="text-green-600">
                  {event.to_machine.brand} {event.to_machine.model} ({event.to_machine.serial_number})
                </span>
              </div>
            )}
          </div>
        );

      case "suspended":
      case "terminated":
        return event.from_status && event.to_status && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <Badge variant="outline" className="text-red-600 line-through">
              {statusLabels[event.from_status] || event.from_status}
            </Badge>
            <span className="text-muted-foreground">→</span>
            <Badge variant="outline" className="text-green-600">
              {statusLabels[event.to_status] || event.to_status}
            </Badge>
          </div>
        );

      case "modified":
        if (event.old_values && event.new_values) {
          const changes: Array<{ label: string; old: string; new: string }> = [];
          
          if (event.old_values.monthly_fee !== event.new_values.monthly_fee) {
            changes.push({
              label: "Canone",
              old: formatCurrency(event.old_values.monthly_fee as number),
              new: formatCurrency(event.new_values.monthly_fee as number)
            });
          }
          if (event.old_values.included_copies_bw !== event.new_values.included_copies_bw) {
            changes.push({
              label: "Copie B/N",
              old: String(event.old_values.included_copies_bw ?? "—"),
              new: String(event.new_values.included_copies_bw ?? "—")
            });
          }
          if (event.old_values.included_copies_color !== event.new_values.included_copies_color) {
            changes.push({
              label: "Copie Colore",
              old: String(event.old_values.included_copies_color ?? "—"),
              new: String(event.new_values.included_copies_color ?? "—")
            });
          }

          if (changes.length > 0) {
            return (
              <div className="mt-2 space-y-1">
                {changes.map((change, i) => (
                  <div key={i} className="text-sm flex items-center gap-2">
                    <span className="text-muted-foreground">{change.label}:</span>
                    <span className="text-red-600 line-through text-xs">{change.old}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-green-600 text-xs">{change.new}</span>
                  </div>
                ))}
              </div>
            );
          }
        }
        return null;

      default:
        return null;
    }
  };

  return (
    <div className="relative pl-8 pb-6 last:pb-0">
      {/* Timeline line */}
      <div className="absolute left-[11px] top-8 bottom-0 w-0.5 bg-border last:hidden" />
      
      {/* Timeline dot */}
      <div className={`absolute left-0 top-1 w-6 h-6 rounded-full flex items-center justify-center ${config.bgColor}`}>
        <Icon className={`h-3 w-3 ${config.color}`} />
      </div>

      <div className="bg-muted/30 rounded-lg p-3 border">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={config.color}>
                {config.label}
              </Badge>
            </div>
            
            <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              {format(new Date(event.event_date), "dd MMM yyyy, HH:mm", { locale: it })}
            </div>

            {renderEventDetails()}

            {event.notes && (
              <p className="mt-2 text-xs text-muted-foreground italic">
                {event.notes}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ContractHistoryTimeline = ({
  events,
  isLoading,
  title = "Storico Contratto",
  maxHeight = "400px"
}: ContractHistoryTimelineProps) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-6 w-6 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!events || events.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Nessun evento registrato
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          {title}
          <Badge variant="secondary">{events.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea style={{ maxHeight }}>
          <div className="pr-4">
            {events.map((event) => (
              <EventItem key={event.id} event={event} />
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
