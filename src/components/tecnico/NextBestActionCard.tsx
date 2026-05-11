import { forwardRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, ChevronRight, Clock, MapPin, FileText, AlertTriangle, Sparkles } from "lucide-react";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useTechnicianTickets, type TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { localTodayString } from "@/lib/technicianTicketsLogic";

/**
 * Card "Next Best Action" mostrata in cima alla lista ticket del tecnico.
 * Riduce le decisioni manuali: mostra una sola azione consigliata in base
 * a sessione attiva → primo appuntamento di oggi → ticket più urgente.
 */
export const NextBestActionCard = forwardRef<HTMLDivElement>((_, ref) => {
  const navigate = useNavigate();
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const { data: tickets } = useTechnicianTickets();

  const suggestion = useMemo(() => {
    // 1. C'è una sessione attiva → torna al ticket
    if (activeSession) {
      return {
        kind: "resume" as const,
        ticketId: (activeSession as any).ticket_id,
        title: "Riprendi intervento in corso",
        subtitle: (activeSession as any).ticket?.client?.company_name ?? "Cliente",
        cta: "Vai al ticket",
        icon: Play,
        tone: "emerald" as const,
      };
    }

    if (!tickets || tickets.length === 0) return null;

    // Data odierna in fuso LOCALE (Europe/Rome). toISOString() darebbe UTC,
    // sbagliando giorno tra mezzanotte locale e l'1/2 di notte.
    const todayStr = localTodayString();

    // Soglia oraria: appuntamenti già passati da più di 30 minuti vengono ignorati
    // (tolleranza per appuntamenti appena iniziati a cui il tecnico sta arrivando).
    const now = new Date();
    const cutoffMinutes = now.getHours() * 60 + now.getMinutes() - 30;
    const cutoffHHMM = `${String(Math.max(0, Math.floor(cutoffMinutes / 60))).padStart(2, "0")}:${String(Math.max(0, cutoffMinutes % 60)).padStart(2, "0")}`;

    // 2. Prossimo appuntamento confermato di oggi
    const todays = tickets
      .filter(
        (t: TechnicianTicket) =>
          t.status !== "chiuso" &&
          t.scheduled_date === todayStr &&
          !!t.scheduled_time &&
          (t.scheduled_time as string).slice(0, 5) >= cutoffHHMM,
      )
      .sort((a, b) =>
        (a.scheduled_time ?? "99:99").localeCompare(b.scheduled_time ?? "99:99"),
      );

    if (todays.length > 0) {
      const next = todays[0];
      return {
        kind: "appointment" as const,
        ticketId: next.id,
        title: `Appuntamento ${next.scheduled_time?.slice(0, 5) ?? ""}`,
        subtitle: `${next.client?.company_name ?? "Cliente"} · ${next.subject ?? ""}`,
        cta: "Apri",
        icon: Clock,
        tone: "blue" as const,
      };
    }

    // 3. Ticket più urgente non chiuso
    const open = tickets.filter((t) => t.status !== "chiuso");
    const priorityOrder: Record<string, number> = {
      critica: 0,
      alta: 1,
      media: 2,
      bassa: 3,
    };
    open.sort(
      (a, b) =>
        (priorityOrder[a.priority] ?? 5) - (priorityOrder[b.priority] ?? 5),
    );
    const top = open[0];
    if (!top) return null;

    return {
      kind: "urgent" as const,
      ticketId: top.id,
      title:
        top.priority === "critica" || top.priority === "alta"
          ? "Intervento prioritario"
          : "Prossimo intervento",
      subtitle: `${top.client?.company_name ?? "Cliente"} · ${top.subject ?? ""}`,
      cta: "Apri",
      icon: top.priority === "critica" ? AlertTriangle : MapPin,
      tone:
        top.priority === "critica"
          ? ("red" as const)
          : top.priority === "alta"
            ? ("amber" as const)
            : ("slate" as const),
    };
  }, [activeSession, tickets]);

  if (!suggestion) return null;

  const Icon = suggestion.icon;
  const toneClasses: Record<string, string> = {
    emerald: "border-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-800",
    blue: "border-sky-300 bg-sky-50/60 dark:bg-sky-950/20 dark:border-sky-800",
    amber: "border-amber-300 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-800",
    red: "border-red-300 bg-red-50/60 dark:bg-red-950/20 dark:border-red-800",
    slate: "border-border bg-muted/40",
  };

  return (
    <Card ref={ref} className={toneClasses[suggestion.tone]}>
      <CardContent className="p-3 flex items-center gap-3">
        <div className="flex items-center justify-center h-9 w-9 rounded-full bg-background shadow-sm shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3 w-3 text-muted-foreground" />
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
              Suggerito ora
            </p>
          </div>
          <p className="text-sm font-semibold truncate">{suggestion.title}</p>
          <p className="text-xs text-muted-foreground truncate">{suggestion.subtitle}</p>
        </div>
        <Button
          size="sm"
          onClick={() => navigate(`/tecnico/ticket/${suggestion.ticketId}`)}
          className="shrink-0"
        >
          {suggestion.cta}
          <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
        </Button>
      </CardContent>
    </Card>
  );
});
NextBestActionCard.displayName = "NextBestActionCard";