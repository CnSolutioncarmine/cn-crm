import { Badge } from "@/components/ui/badge";
import { Calendar, CalendarCheck, Clock, PlayCircle, PauseCircle, Sparkles, AlertCircle, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { useState } from "react";

interface Props {
  status: string | null | undefined;
  scheduledDate?: string | null;
  appointmentConfirmed?: boolean | null;
  /** Data di assegnazione al tecnico (assigned_at) o, in fallback, created_at */
  assignedAt?: string | null;
  createdAt?: string | null;
  size?: "sm" | "md";
  className?: string;
  /** Se true (default) mostra la pill "assegnato da Xh" accanto al badge per gli stati aperto */
  showAge?: boolean;
}

/** Ritorna una stringa human-readable dell'età in ore */
function formatAge(hours: number): string {
  if (hours < 1) return "ora";
  if (hours < 24) return `${Math.floor(hours)}h fa`;
  if (hours < 48) return "ieri";
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}g fa`;
  return `${Math.floor(days / 7)} sett. fa`;
}

/**
 * Mostra l'avanzamento operativo del ticket dal punto di vista del tecnico:
 *  - Nuovo             → status = aperto e assegnato da meno di 24h
 *  - Da prendere       → status = aperto ma assegnato da più di 24h (non più "fresco")
 *  - In ritardo        → status = aperto e assegnato da più di 72h
 *  - Da pianificare    → assegnato ma senza scheduled_date
 *  - Da confermare     → schedulato ma appointment_confirmed = false/null
 *  - Confermato        → schedulato + appointment_confirmed = true (data futura)
 *  - In arrivo         → confermato e data = oggi
 *  - In lavorazione    → status = in_lavorazione
 *  - In attesa ricambi → status = in_attesa_ricambi
 */
export function TicketProgressBadge({
  status,
  scheduledDate,
  appointmentConfirmed,
  assignedAt,
  createdAt,
  size = "sm",
  className,
  showAge = true,
}: Props) {
  const isMobile = useIsMobile();
  const [popoverOpen, setPopoverOpen] = useState(false);

  if (!status) return null;

  // Quanti ms fa è stato assegnato/aperto il ticket
  const referenceTs = assignedAt || createdAt;
  const ageHours = referenceTs
    ? (Date.now() - new Date(referenceTs).getTime()) / (1000 * 60 * 60)
    : null;

  const config = (() => {
    if (status === "in_lavorazione") {
      return {
        label: "In lavorazione",
        Icon: PlayCircle,
        classes: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
        tooltip: "Stai lavorando questo ticket: il timer di intervento è attivo.",
      };
    }
    if (status === "in_attesa_ricambi") {
      return {
        label: "Attesa ricambi",
        Icon: PauseCircle,
        classes: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
        tooltip:
          "L'intervento è sospeso in attesa di ricambi: riprende quando i pezzi sono disponibili.",
      };
    }
    if (status === "aperto") {
      // > 72h senza presa in carico → in ritardo
      if (ageHours !== null && ageHours > 72) {
        return {
          label: "In ritardo",
          Icon: AlertCircle,
          classes: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
          tooltip:
            "Ticket assegnato da più di 3 giorni e ancora non preso in carico. Va gestito al più presto.",
        };
      }
      // 24-72h → non più "nuovo", ma da prendere in carico
      if (ageHours !== null && ageHours > 24) {
        return {
          label: "Da prendere",
          Icon: Inbox,
          classes: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
          tooltip:
            "Assegnato da più di 24h: prendilo in carico o pianifica un appuntamento.",
        };
      }
      // < 24h o data sconosciuta → fresco
      return {
        label: "Nuovo",
        Icon: Sparkles,
        classes: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
        tooltip:
          "Ticket appena assegnato a te (ultime 24h). Da prendere in carico e pianificare.",
      };
    }

    // status === "assegnato" → distinguiamo per pianificazione/conferma
    if (!scheduledDate) {
      return {
        label: "Da pianificare",
        Icon: Calendar,
        classes: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30",
        tooltip:
          "Preso in carico ma senza data di intervento. Apri il ticket e fissa un appuntamento.",
      };
    }

    // Calcolo "oggi" rispetto a scheduled_date (solo data, ignorando ora)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sched = new Date(scheduledDate);
    sched.setHours(0, 0, 0, 0);
    const isToday = sched.getTime() === today.getTime();

    if (!appointmentConfirmed) {
      return {
        label: "Da confermare",
        Icon: Clock,
        classes: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30",
        tooltip:
          "Hai pianificato l'intervento ma il cliente non ha ancora confermato l'appuntamento.",
      };
    }

    if (isToday) {
      return {
        label: "In arrivo oggi",
        Icon: PlayCircle,
        classes: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
        tooltip:
          "Appuntamento confermato per oggi. Preparati a partire e avvia l'intervento al tuo arrivo.",
      };
    }

    return {
      label: "Confermato",
      Icon: CalendarCheck,
      classes: "bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30",
      tooltip:
        "Appuntamento confermato dal cliente per una data futura. Nessuna azione richiesta ora.",
    };
  })();

  const { Icon, label, classes, tooltip } = config;

  // Mostra la label "assegnato da …" solo per gli stati aperto, dove è davvero rilevante
  const isOpenStatus = status === "aperto";
  const showAgePill = showAge && isOpenStatus && ageHours !== null;
  const ageLabel = ageHours !== null ? formatAge(ageHours) : null;
  const ageColorClass =
    ageHours == null
      ? "text-muted-foreground"
      : ageHours > 72
      ? "text-red-600 dark:text-red-400"
      : ageHours > 24
      ? "text-amber-600 dark:text-amber-400"
      : "text-muted-foreground";

  // Contenuto comune per tooltip (desktop) e popover (mobile)
  const legendContent = (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-md p-1 border",
            classes
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <p className="text-sm font-bold text-foreground">{label}</p>
      </div>
      <div className="h-px bg-border" />
      <p className="text-xs leading-relaxed text-muted-foreground">{tooltip}</p>
      {ageHours !== null && (
        <div className="flex items-center gap-1.5 text-xs pt-1.5 border-t border-border/60">
          <Clock className={cn("h-3 w-3", ageColorClass)} />
          <span className={cn("font-medium", ageColorClass)}>
            Assegnato {formatAge(ageHours)}
          </span>
        </div>
      )}
    </div>
  );

  // Markup del badge (riusato in desktop e mobile)
  const badgeMarkup = (
    <span className="inline-flex items-center gap-1 flex-wrap">
      <Badge
        variant="outline"
        className={cn(
          "gap-1 font-medium cursor-help whitespace-nowrap",
          size === "sm" ? "text-[10px] px-1.5 py-0 h-5" : "text-xs px-2 py-0.5",
          isMobile && "underline decoration-dotted decoration-1 underline-offset-2",
          classes,
          className
        )}
      >
        <Icon className={cn(size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />
        {label}
      </Badge>
      {showAgePill && ageLabel && (
        <span
          className={cn(
            "inline-flex items-center gap-0.5 font-medium whitespace-nowrap",
            size === "sm" ? "text-[10px]" : "text-xs",
            ageColorClass
          )}
        >
          <Clock className={cn(size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3")} />
          {ageLabel === "ora"
            ? "appena assegnato"
            : ageLabel === "ieri"
            ? "assegnato ieri"
            : `assegnato ${ageLabel}`}
        </span>
      )}
    </span>
  );

  // Mobile → tap apre un Popover (più affidabile del tooltip su touch)
  if (isMobile) {
    return (
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setPopoverOpen((v) => !v);
            }}
            className="inline-flex items-center"
            aria-label={`Mostra dettagli stato: ${label}`}
          >
            {badgeMarkup}
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          avoidCollisions
          className="w-[280px] p-3 z-[60] border-2 border-primary/30 bg-popover text-popover-foreground shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {legendContent}
        </PopoverContent>
      </Popover>
    );
  }

  // Desktop → Tooltip su hover, ma con stile più solido
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span onClick={(e) => e.stopPropagation()}>{badgeMarkup}</span>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          sideOffset={8}
          collisionPadding={12}
          avoidCollisions
          className="max-w-[280px] px-3 py-2.5 z-[60] border-2 border-primary/30 bg-popover text-popover-foreground shadow-2xl"
        >
          {legendContent}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}