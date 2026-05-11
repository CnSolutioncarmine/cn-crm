import { useState } from "react";
import { Phone } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useTicketContactDirectory } from "@/hooks/useTicketContactDirectory";
import { TicketContactsList } from "./TicketContactsList";

interface Props {
  clientId?: string | null;
  locationId?: string | null;
  inlineFallback?: Array<{ number?: string | null; label: string }>;
  /** Visual variant for the trigger pill. */
  variant?: "pill" | "ghost";
}

/**
 * Compact "Recapiti" trigger that opens a popover with the full
 * tap-to-call / copy contacts list. Loads data only on first open.
 */
export function TicketContactsPopover({
  clientId,
  locationId,
  inlineFallback = [],
  variant = "pill",
}: Props) {
  const [open, setOpen] = useState(false);
  const { phoneEntries, isLoading } = useTicketContactDirectory({
    clientId,
    locationId,
    enabled: open,
    inlineFallback,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className={
            variant === "pill"
              ? "inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/5 text-primary px-2 py-0.5 text-[11px] font-medium hover:bg-primary/10 active:scale-[0.97] transition-all"
              : "inline-flex items-center gap-1 text-primary text-xs hover:underline"
          }
          aria-label="Mostra recapiti telefonici"
        >
          <Phone className="h-3 w-3" />
          Recapiti
          {!isLoading && phoneEntries.length > 0 && (
            <Badge variant="secondary" className="text-[9px] px-1 py-0 ml-0.5">
              {phoneEntries.length}
            </Badge>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        sideOffset={8}
        className="w-[300px] p-2 z-[60] border-2 border-primary/30 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {isLoading && phoneEntries.length === 0 ? (
          <p className="text-xs text-muted-foreground p-3 text-center">Caricamento…</p>
        ) : phoneEntries.length === 0 ? (
          <p className="text-xs text-muted-foreground p-3 text-center">
            Nessun recapito disponibile
          </p>
        ) : (
          <TicketContactsList entries={phoneEntries} bare compact />
        )}
      </PopoverContent>
    </Popover>
  );
}