import { useMachineAccessories } from "@/hooks/useMachineAccessories";
import { Badge } from "@/components/ui/badge";
import { Package } from "lucide-react";
import { getAccessoryCategoryLabel } from "@/lib/modelCategories";
import { CopyableSerial } from "@/components/shared/CopyableSerial";

interface Props {
  machineId: string | null;
  title?: string;
  /** Filtro testuale (descrizione, codice, brand, S/N). Se vuoto mostra tutto. */
  searchQuery?: string;
  /** Termine da evidenziare nella matricola se corrisponde. */
  highlightTerm?: string;
}

/** Read-only summary of active accessories for a machine. Used in contracts and tickets. */
export function MachineAccessoriesSummary({ machineId, title = "Optional Installati", searchQuery = "", highlightTerm = "" }: Props) {
  const { data: accessories = [], isLoading } = useMachineAccessories(machineId);

  if (isLoading || accessories.length === 0) return null;

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? accessories.filter((a: any) =>
        [a.description, a.code, a.brand, a.serial_number, a.category]
          .filter(Boolean)
          .some((v: string) => v.toLowerCase().includes(q))
      )
    : accessories;

  const highlight = (highlightTerm || searchQuery).trim();

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium flex items-center gap-1.5">
        <Package className="h-3.5 w-3.5" /> {title}
        {q && (
          <span className="ml-auto text-[10px] text-muted-foreground font-normal">
            {filtered.length}/{accessories.length}
          </span>
        )}
      </h4>
      {q && filtered.length === 0 && (
        <p className="text-[11px] text-muted-foreground italic">Nessun optional corrispondente a "{searchQuery}"</p>
      )}
      <div className="space-y-1.5">
        {filtered.map(acc => {
          const isMatch = highlight && acc.serial_number && acc.serial_number.toLowerCase().includes(highlight.toLowerCase());
          return (
          <div
            key={acc.id}
            data-accessory-serial={acc.serial_number || undefined}
            role="button"
            tabIndex={0}
            aria-label={`Optional ${acc.description || acc.code || ""}${acc.serial_number ? ` matricola ${acc.serial_number}` : ""}`.trim()}
            aria-current={isMatch ? "true" : undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                (e.currentTarget as HTMLDivElement).click();
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              const el = e.currentTarget;
              // Evita reflow sincroni: posticipa lo scroll al prossimo frame
              // e applica il flash insieme per ridurre invalidazioni layout.
              requestAnimationFrame(() => {
                // Skippa lo scroll se l'elemento è già ampiamente visibile
                const rect = el.getBoundingClientRect();
                const vh = window.innerHeight || document.documentElement.clientHeight;
                const fullyVisible = rect.top >= 0 && rect.bottom <= vh;
                if (!fullyVisible) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                }
                el.setAttribute("data-flash", "true");
                window.setTimeout(() => el.removeAttribute("data-flash"), 1400);
              });
            }}
            className={`flex flex-wrap items-center gap-1.5 text-sm min-w-0 rounded transition-colors cursor-pointer hover:bg-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${isMatch ? "bg-yellow-100 dark:bg-yellow-900/30 ring-1 ring-yellow-400/60 px-1.5 py-1" : "px-1.5 py-1"} data-[match-active=true]:ring-2 data-[match-active=true]:ring-orange-500 data-[match-active=true]:bg-orange-100 dark:data-[match-active=true]:bg-orange-900/40 data-[flash=true]:animate-pulse data-[flash=true]:ring-2 data-[flash=true]:ring-primary`}
          >
            <Badge variant="outline" className="text-[10px] shrink-0 px-1.5 py-0">
              {getAccessoryCategoryLabel(acc.category)}
            </Badge>
            <span className="text-xs truncate min-w-0 flex-1">
              {acc.code && <span className="font-mono mr-1">{acc.code}</span>}
              {acc.description || "-"}
            </span>
            {acc.serial_number && (
              <span className="text-[10px] text-muted-foreground shrink-0 basis-full sm:basis-auto sm:ml-auto">
                <CopyableSerial value={acc.serial_number} label="S/N optional" showPrefix />
              </span>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
