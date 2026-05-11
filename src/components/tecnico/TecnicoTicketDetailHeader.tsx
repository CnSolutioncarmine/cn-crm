import { ArrowLeft, Info, Navigation, Clock, Camera, Package, History, Wrench, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";
import { InterventionLocationBadge } from "./InterventionLocationBadge";
import { TicketProgressBadge } from "./TicketProgressBadge";

interface TicketHeaderTicket {
  ticket_number?: string | null;
  subject?: string | null;
  ticket_category?: string | null;
  parent_ticket_id?: string | null;
  client?: { company_name?: string | null } | null;
  parent_log?: { ticket_number?: string | null; subject?: string | null } | null;
  status?: string | null;
  intervention_location?: string | null;
  scheduled_date?: string | null;
  appointment_confirmed?: boolean | null;
  assigned_at?: string | null;
  created_at?: string | null;
  ticket_type?: string | null;
}

interface TecnicoTicketDetailHeaderProps {
  ticket: TicketHeaderTicket;
  priority: { color: string; label: string };
  activeTab: string;
  onTabChange: (value: string) => void;
  onBack: () => void;
}

const TABS = [
  { id: "info", label: "Info", icon: Info },
  { id: "nav", label: "Naviga", icon: Navigation },
  { id: "work", label: "Lavoro", icon: Clock },
  { id: "parts", label: "Ricambi", icon: Package },
  { id: "photo", label: "Foto", icon: Camera },
  { id: "client", label: "Cliente", icon: Building2 },
  { id: "history", label: "Storico", icon: History },
] as const;

/**
 * Header sticky della pagina di dettaglio ticket per il tecnico.
 * Estratto da TecnicoTicketDetail per ridurre la complessità del componente padre.
 * Solo presentation, niente fetch o side effects.
 */
export function TecnicoTicketDetailHeader({
  ticket,
  priority,
  activeTab,
  onTabChange,
  onBack,
}: TecnicoTicketDetailHeaderProps) {
  const parentLog = (ticket as any).parent_log as { ticket_number?: string; subject?: string } | undefined;
  const isActivity = ticket.ticket_category === "attivita" && !!ticket.parent_ticket_id;

  return (
    <div className="sticky top-0 z-10 bg-background border-b">
      {/* Breadcrumbs */}
      <div className="px-3 pt-2 pb-0.5">
        <Breadcrumb>
          <BreadcrumbList className="flex-nowrap">
            <BreadcrumbItem>
              <BreadcrumbLink href="/tecnico" className="text-[11px]">Tecnico</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/tecnico" className="text-[11px]">Ticket</BreadcrumbLink>
            </BreadcrumbItem>
            {isActivity && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {ticket.parent_ticket_id ? (
                    <BreadcrumbLink
                      href={`/tecnico/ticket/${ticket.parent_ticket_id}`}
                      className="text-[11px]"
                    >
                      {parentLog?.ticket_number || "LOG"}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="text-[11px]">
                      {parentLog?.ticket_number || "LOG"}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </>
            )}
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="text-[11px] line-clamp-1 max-w-[120px]">
                {ticket.ticket_number || ticket.subject}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Parent LOG context banner */}
      {isActivity && (
        <div className="mx-3 mb-1 px-2 py-1 rounded-md bg-muted/60 border border-border/50 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Wrench className="h-3 w-3 shrink-0" />
          <span className="font-mono font-medium">{parentLog?.ticket_number || "LOG"}</span>
          <span className="truncate">— {parentLog?.subject || "LOG padre"}</span>
        </div>
      )}

      {/* Title bar */}
      <div className="flex items-center gap-2 px-3 pb-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={onBack}
          aria-label="Torna alla lista"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-semibold text-sm leading-tight line-clamp-1">{ticket.subject}</h1>
          <p className="text-xs text-muted-foreground line-clamp-1">
            {ticket.client?.company_name}
            {ticket.ticket_category === "attivita" && (
              <span className="ml-1 text-[10px]">(Attività)</span>
            )}
          </p>
        </div>
        <Badge className={cn(priority.color, "shrink-0 text-xs px-2 py-0.5 whitespace-nowrap")}>{priority.label}</Badge>
      </div>

      {/* Stati: tipo intervento, location, progresso */}
      <div className="flex flex-wrap items-center gap-1.5 px-3 pb-2">
        {ticket.ticket_type && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5 capitalize whitespace-nowrap">
            {ticket.ticket_type}
          </Badge>
        )}
        <InterventionLocationBadge location={ticket.intervention_location} size="sm" />
        <TicketProgressBadge
          status={ticket.status}
          scheduledDate={ticket.scheduled_date}
          appointmentConfirmed={ticket.appointment_confirmed}
          assignedAt={ticket.assigned_at}
          createdAt={ticket.created_at}
          size="sm"
          showAge={false}
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={onTabChange}>
        <TabsList className="w-full justify-start px-3 h-auto py-0 bg-transparent border-b rounded-none">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <TabsTrigger
                key={tab.id}
                value={tab.id}
                className="flex-1 data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none pb-2 pt-1"
              >
                <Icon className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline text-xs">{tab.label}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>
    </div>
  );
}