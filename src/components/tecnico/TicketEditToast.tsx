import { Pencil, ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SummarizedChange } from "@/lib/ticketFieldLabels";

interface TicketEditToastProps {
  ticketNumber: string | null;
  ticketSubject?: string | null;
  editorName: string;
  changes: SummarizedChange[];
  onOpen: () => void;
  onDismiss: () => void;
}

const MAX_VISIBLE = 5;

export function TicketEditToast({
  ticketNumber,
  ticketSubject,
  editorName,
  changes,
  onOpen,
  onDismiss,
}: TicketEditToastProps) {
  const visible = changes.slice(0, MAX_VISIBLE);
  const extra = Math.max(0, changes.length - MAX_VISIBLE);

  return (
    <div className="w-[360px] max-w-[92vw] rounded-lg border border-border bg-card text-card-foreground shadow-lg p-3 space-y-2">
      <div className="flex items-start gap-2">
        <div className="rounded-md bg-primary/10 p-1.5 text-primary shrink-0">
          <Pencil className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold truncate">
              Ticket {ticketNumber ?? ""} modificato
            </p>
            <button
              onClick={onDismiss}
              className="text-muted-foreground hover:text-foreground transition"
              aria-label="Chiudi notifica"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            da <span className="font-medium text-foreground">{editorName}</span>
            {ticketSubject ? ` · ${ticketSubject}` : ""}
          </p>
        </div>
      </div>

      <ul className="space-y-1 text-xs">
        {visible.map((c, i) => (
          <li
            key={`${c.field}-${i}`}
            className="flex items-start gap-1.5 leading-tight"
          >
            <span className="font-semibold text-foreground shrink-0">{c.label}:</span>
            <span className="line-through text-muted-foreground truncate max-w-[100px]">
              {c.oldDisplay}
            </span>
            <ArrowRight className="h-3 w-3 mt-0.5 text-muted-foreground shrink-0" />
            <span className="font-semibold text-primary truncate flex-1">
              {c.newDisplay}
            </span>
          </li>
        ))}
        {extra > 0 && (
          <li className="text-muted-foreground italic">+ altre {extra} modifiche</li>
        )}
      </ul>

      <div className="flex justify-end gap-2 pt-1">
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Chiudi
        </Button>
        <Button size="sm" onClick={onOpen}>
          Apri ticket
        </Button>
      </div>
    </div>
  );
}