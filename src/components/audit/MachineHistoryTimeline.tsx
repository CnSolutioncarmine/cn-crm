import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  MapPin,
  ArrowRightLeft,
  Wrench,
  Power,
  FileText,
  AlertTriangle,
  Trash2,
  PackagePlus,
  Clock,
  Building2,
  Ticket
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { MachineHistoryEvent, MachineEventType } from "@/hooks/useMachineHistory";

interface MachineHistoryTimelineProps {
  events: MachineHistoryEvent[];
  isLoading?: boolean;
  title?: string;
  maxHeight?: string;
}

const eventConfig: Record<MachineEventType, {
  icon: typeof MapPin;
  label: string;
  color: string;
  bgColor: string;
}> = {
  installation: {
    icon: PackagePlus,
    label: "Installazione",
    color: "text-green-600",
    bgColor: "bg-green-100"
  },
  relocation: {
    icon: ArrowRightLeft,
    label: "Spostamento",
    color: "text-blue-600",
    bgColor: "bg-blue-100"
  },
  replacement: {
    icon: ArrowRightLeft,
    label: "Sostituzione",
    color: "text-purple-600",
    bgColor: "bg-purple-100"
  },
  repair: {
    icon: Wrench,
    label: "Riparazione",
    color: "text-orange-600",
    bgColor: "bg-orange-100"
  },
  status_change: {
    icon: Power,
    label: "Cambio Stato",
    color: "text-yellow-600",
    bgColor: "bg-yellow-100"
  },
  contract_change: {
    icon: FileText,
    label: "Cambio Contratto",
    color: "text-indigo-600",
    bgColor: "bg-indigo-100"
  },
  counter_anomaly: {
    icon: AlertTriangle,
    label: "Anomalia Contatore",
    color: "text-red-600",
    bgColor: "bg-red-100"
  },
  decommission: {
    icon: Trash2,
    label: "Dismissione",
    color: "text-gray-600",
    bgColor: "bg-gray-100"
  },
};

const statusLabels: Record<string, string> = {
  installed: "Installata",
  active: "Attiva",
  suspended: "Sospesa",
  decommissioned: "Dismessa",
  in_stock: "In Magazzino",
};

interface EventItemProps {
  event: MachineHistoryEvent;
}

const EventItem = ({ event }: EventItemProps) => {
  const config = eventConfig[event.event_type];
  const Icon = config.icon;

  const renderEventDetails = () => {
    switch (event.event_type) {
      case "relocation":
        return (
          <div className="mt-2 text-sm space-y-1">
            {event.from_client && event.to_client && (
              <div className="flex items-center gap-2">
                <Building2 className="h-3 w-3 text-muted-foreground" />
                <span className="text-red-600 line-through">{event.from_client.company_name}</span>
                <span className="text-muted-foreground">→</span>
                <span className="text-green-600">{event.to_client.company_name}</span>
              </div>
            )}
            {(event.from_location || event.to_location) && (
              <div className="flex items-center gap-2">
                <MapPin className="h-3 w-3 text-muted-foreground" />
                {event.from_location && (
                  <span className="text-red-600 line-through text-xs">{event.from_location}</span>
                )}
                {event.from_location && event.to_location && (
                  <span className="text-muted-foreground">→</span>
                )}
                {event.to_location && (
                  <span className="text-green-600 text-xs">{event.to_location}</span>
                )}
              </div>
            )}
          </div>
        );

      case "status_change":
        return (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <Badge variant="outline" className="text-red-600 line-through">
              {statusLabels[event.from_status || ""] || event.from_status}
            </Badge>
            <span className="text-muted-foreground">→</span>
            <Badge variant="outline" className="text-green-600">
              {statusLabels[event.to_status || ""] || event.to_status}
            </Badge>
          </div>
        );

      case "installation":
        return (
          <div className="mt-2 text-sm space-y-1">
            {event.to_client && (
              <div className="flex items-center gap-2">
                <Building2 className="h-3 w-3 text-muted-foreground" />
                <span>{event.to_client.company_name}</span>
              </div>
            )}
            {event.to_location && (
              <div className="flex items-center gap-2">
                <MapPin className="h-3 w-3 text-muted-foreground" />
                <span className="text-xs">{event.to_location}</span>
              </div>
            )}
          </div>
        );

      case "repair":
        return event.related_ticket && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <Ticket className="h-3 w-3 text-muted-foreground" />
            <span>{event.related_ticket.subject}</span>
          </div>
        );

      case "contract_change":
        return event.related_contract && (
          <div className="mt-2 flex items-center gap-2 text-sm">
            <FileText className="h-3 w-3 text-muted-foreground" />
            <span>Contratto: {event.related_contract.contract_number}</span>
          </div>
        );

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

export const MachineHistoryTimeline = ({
  events,
  isLoading,
  title = "Storico Macchina",
  maxHeight = "400px"
}: MachineHistoryTimelineProps) => {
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
