import { MapPin, MapPinOff, Loader2 } from "lucide-react";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";
import { cn } from "@/lib/utils";

/**
 * Mini indicatore stato GPS Hub. Mostra perché l'icona di sistema è accesa.
 * Visibile solo se il tracking è abilitato.
 */
export function GPSStatusIndicator({ className }: { className?: string }) {
  const { enabled, status, lastPosition } = useTechnicianGPS();
  if (!enabled) return null;

  const isTracking = status === "tracking";
  const isStarting = status === "starting";
  const isError = status === "denied" || status === "error" || status === "unsupported";

  const ageSec = lastPosition ? Math.floor((Date.now() - lastPosition.timestamp) / 1000) : null;

  const label = isTracking
    ? ageSec !== null && ageSec < 60
      ? "GPS attivo"
      : `GPS · ${ageSec ?? "?"}s fa`
    : isStarting
      ? "GPS in avvio…"
      : status === "denied"
        ? "GPS negato"
        : status === "unsupported"
          ? "GPS non supportato"
          : "GPS errore";

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-full",
        isTracking && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
        isStarting && "bg-muted text-muted-foreground",
        isError && "bg-destructive/10 text-destructive",
        className,
      )}
    >
      {isStarting ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : isError ? (
        <MapPinOff className="h-3 w-3" />
      ) : (
        <MapPin className="h-3 w-3" />
      )}
      <span>{label}</span>
    </div>
  );
}