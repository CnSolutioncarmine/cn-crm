import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface InstallationBehaviorBadgeProps {
  behavior?: string | null;
  levelBefore?: number | null;
  levelAfter?: number | null;
}

/**
 * Mostra il comportamento di installazione del cliente:
 * 🟢 puntuale (≤10%) — installa a esaurimento
 * 🟡 anticipata (11-40%) — sostituzione preventiva moderata
 * 🔴 molto_anticipata (>40%) — possibile spreco
 */
export function InstallationBehaviorBadge({
  behavior,
  levelBefore,
  levelAfter,
}: InstallationBehaviorBadgeProps) {
  if (!behavior || levelBefore == null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const config = {
    puntuale: {
      label: "🟢 Puntuale",
      className: "bg-success text-success-foreground",
      desc: "Cliente virtuoso: consumabile sfruttato fino all'esaurimento",
    },
    anticipata: {
      label: "🟡 Anticipata",
      className: "bg-warning text-warning-foreground",
      desc: "Sostituzione preventiva moderata",
    },
    molto_anticipata: {
      label: "🔴 Molto Anticipata",
      className: "bg-destructive text-destructive-foreground",
      desc: "Possibile spreco: consumabile sostituito troppo presto",
    },
  }[behavior] || {
    label: behavior,
    className: "bg-muted text-muted-foreground",
    desc: "",
  };

  const tooltip = `${config.desc}\nLivello pre-installazione: ${levelBefore}%${
    levelAfter != null ? ` → post-installazione: ${levelAfter}%` : ""
  }`;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge className={`${config.className} text-xs cursor-help`}>
            {config.label} · {levelBefore}%
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs whitespace-pre-line">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
