import { useState } from "react";
import { Phone, Copy, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { PhoneEntry } from "@/hooks/useTicketContactDirectory";

interface Props {
  entries: PhoneEntry[];
  /** Header title. Defaults to "Recapiti telefonici". */
  title?: string;
  /** When true, show as compact single-line variant (no card wrapper). */
  compact?: boolean;
  /** Hide the wrapper card; render rows only. */
  bare?: boolean;
  className?: string;
}

/**
 * Tap-to-call list with per-row copy button. Used across:
 *  - Tecnico ticket preview drawer
 *  - Tecnico ticket list cards
 *  - Planning ticket popup
 *  - LogDetailDialog (CRM desktop)
 */
export function TicketContactsList({
  entries,
  title = "Recapiti telefonici",
  compact = false,
  bare = false,
  className,
}: Props) {
  const [copied, setCopied] = useState<string | null>(null);

  if (!entries || entries.length === 0) return null;

  const handleCopy = async (e: React.MouseEvent, number: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(number);
      setCopied(number);
      toast.success(`Numero ${number} copiato`);
      setTimeout(() => setCopied((curr) => (curr === number ? null : curr)), 2000);
    } catch {
      toast.error("Impossibile copiare il numero");
    }
  };

  const rows = (
    <div className={cn("space-y-1.5", className)}>
      {entries.map((p, idx) => (
        <div
          key={`${p.number}-${idx}`}
          className="flex items-stretch gap-1 rounded-md border border-border bg-background overflow-hidden"
        >
          <a
            href={`tel:${p.number}`}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "flex-1 flex items-center gap-2 hover:bg-accent active:scale-[0.99] transition-all min-w-0",
              compact ? "px-2 py-1.5" : "px-2.5 py-2"
            )}
            aria-label={`Chiama ${p.number}`}
          >
            <Badge
              variant={p.group === "sede" ? "default" : "outline"}
              className="text-[9px] uppercase tracking-wide shrink-0"
            >
              {p.group === "sede" ? "Sede" : "Anagrafica"}
            </Badge>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted-foreground truncate leading-tight">{p.label}</p>
              <p className={cn("font-mono font-medium truncate", compact ? "text-xs" : "text-sm")}>
                {p.number}
              </p>
            </div>
            <Phone className="h-4 w-4 text-primary shrink-0" />
          </a>
          <button
            type="button"
            onClick={(e) => handleCopy(e, p.number)}
            className={cn(
              "px-3 flex items-center justify-center border-l border-border transition-colors active:scale-[0.97]",
              copied === p.number
                ? "bg-green-500/10 text-green-600 dark:text-green-400"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
            aria-label={`Copia ${p.number}`}
          >
            {copied === p.number ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      ))}
    </div>
  );

  if (bare) return rows;

  return (
    <div className="p-3 bg-muted/50 rounded-lg">
      <div className="flex items-center gap-2 mb-2">
        <Phone className="h-4 w-4 text-muted-foreground" />
        <h4 className="text-sm font-medium">{title}</h4>
        <Badge variant="secondary" className="text-[10px] ml-auto">
          {entries.length}
        </Badge>
      </div>
      {rows}
    </div>
  );
}