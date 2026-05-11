import { useEffect, useRef } from "react";
import { AlertTriangle, Clock, Play, X, Satellite } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MissedStartInfo, GpsQuality } from "@/hooks/useProximityDetection";

interface MissedStartBannerProps {
  info: MissedStartInfo;
  onStartWithArrivalTime: () => void;
  onStartNow: () => void;
  onDismiss: () => void;
  /**
   * Called once when the technician has been inside the geofence for more
   * than `alertManagerAfterMinutes` minutes without starting. Used to notify
   * the technical manager via fleet_alerts.
   */
  onManagerAlertThreshold?: () => void;
  alertManagerAfterMinutes?: number;
  /**
   * Current GPS quality from useProximityDetection. When 'acquiring' or
   * 'unstable' the banner switches to a neutral grey "verifying position"
   * variant and suppresses both the action CTAs and the manager-alert
   * threshold to avoid false positives.
   */
  gpsQuality?: GpsQuality;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function MissedStartBanner({
  info,
  onStartWithArrivalTime,
  onStartNow,
  onDismiss,
  onManagerAlertThreshold,
  alertManagerAfterMinutes = 10,
  gpsQuality = 'stable',
}: MissedStartBannerProps) {
  const notifiedManagerRef = useRef(false);
  const lastPushRef = useRef(0);

  const isUnstableGps = gpsQuality !== 'stable';

  // Browser push notification — re-fire every 3 minutes
  useEffect(() => {
    if (isUnstableGps) return; // Don't push when we're not sure.
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") {
      // Ask once non-intrusively
      Notification.requestPermission().catch(() => undefined);
    }
    if (Notification.permission !== "granted") return;

    const now = Date.now();
    if (now - lastPushRef.current >= 3 * 60 * 1000) {
      lastPushRef.current = now;
      try {
        new Notification("Intervento da avviare", {
          body: `Sei presso ${info.ticket.client?.company_name || "il cliente"} da ${info.minutesInside} min. Avvia l'intervento.`,
          tag: `missed-start-${info.ticket.id}`,
          requireInteraction: false,
        });
      } catch {
        // ignore
      }
    }
  }, [info.minutesInside, info.ticket.id, info.ticket.client?.company_name, isUnstableGps]);

  // Manager alert threshold
  useEffect(() => {
    if (isUnstableGps) return; // Don't escalate on noisy GPS.
    if (notifiedManagerRef.current) return;
    if (info.minutesInside >= alertManagerAfterMinutes) {
      notifiedManagerRef.current = true;
      onManagerAlertThreshold?.();
    }
  }, [info.minutesInside, alertManagerAfterMinutes, onManagerAlertThreshold, isUnstableGps]);

  const isUrgent = info.minutesInside >= alertManagerAfterMinutes;

  // ── Neutral GPS-verifying variant ───────────────────────────────────────
  if (isUnstableGps) {
    return (
      <div
        className="sticky top-0 z-30 border-b shadow-sm bg-muted text-muted-foreground border-border"
        role="status"
      >
        <div className="px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex items-center gap-2.5">
            <Satellite className="h-4 w-4 shrink-0 animate-pulse text-foreground/70" />
            <div className="flex-1 min-w-0 text-xs sm:text-sm">
              <span className="font-medium text-foreground">Verifica posizione…</span>{" "}
              <span className="opacity-80">
                {gpsQuality === 'acquiring'
                  ? "GPS in acquisizione"
                  : "segnale GPS instabile"}
                . Conferma in corso presso{" "}
                <span className="font-medium">
                  {info.ticket.client?.company_name || "il cliente"}
                </span>.
              </span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={onDismiss}
              className="h-7 px-2 text-foreground/70 hover:text-foreground"
              aria-label="Chiudi"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`sticky top-0 z-30 border-b shadow-md ${
        isUrgent
          ? "bg-destructive text-destructive-foreground border-destructive/30"
          : "bg-orange-500 text-white border-orange-600/30 dark:bg-orange-600"
      }`}
      role="alert"
    >
      <div className="px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 mt-0.5 shrink-0 animate-pulse" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm sm:text-base leading-tight">
              {isUrgent ? "Intervento ancora non avviato!" : "Hai dimenticato di avviare l'intervento?"}
            </div>
            <div className="text-xs sm:text-sm opacity-95 mt-0.5">
              Sei presso <span className="font-medium">{info.ticket.client?.company_name || "il cliente"}</span>
              {" "}da{" "}
              <span className="font-medium">{info.minutesInside} min</span>
              {" "}(arrivo {formatTime(info.arrivalTimestamp)})
            </div>

            <div className="flex flex-wrap gap-2 mt-2.5">
              <Button
                size="sm"
                onClick={onStartWithArrivalTime}
                className="h-9 bg-white text-foreground hover:bg-white/90"
              >
                <Clock className="h-4 w-4 mr-1.5" />
                Avvia con orario arrivo ({formatTime(info.arrivalTimestamp)})
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={onStartNow}
                className="h-9"
              >
                <Play className="h-4 w-4 mr-1.5" />
                Avvia ora
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={onDismiss}
                className="h-9 text-white hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4 mr-1" />
                Non sono qui
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}