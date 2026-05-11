import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sun,
  Cloud,
  CloudRain,
  CloudSnow,
  Calendar,
  Truck,
  Megaphone,
  Play,
  Clock,
  MapPin,
  AlertTriangle,
  Wind,
  Thermometer,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  useMorningBriefingData,
  useMorningBriefingTrigger,
} from "@/hooks/useMorningBriefing";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

function WeatherIcon({ code, className }: { code: number; className?: string }) {
  if (code <= 3) return <Sun className={cn("text-yellow-500", className)} />;
  if (code <= 48) return <Cloud className={cn("text-muted-foreground", className)} />;
  if (code <= 67) return <CloudRain className={cn("text-blue-500", className)} />;
  if (code <= 77) return <CloudSnow className={cn("text-sky-300", className)} />;
  return <CloudRain className={cn("text-blue-600", className)} />;
}

function weatherDescription(code: number): string {
  if (code === 0) return "Sereno";
  if (code <= 3) return "Poco nuvoloso";
  if (code <= 48) return "Nuvoloso";
  if (code <= 55) return "Pioggia leggera";
  if (code <= 67) return "Pioggia";
  if (code <= 77) return "Neve";
  return "Temporale";
}

/**
 * Modal automatico mostrato al primo accesso del giorno.
 * Riassume meteo, ticket pianificati, stato furgone e comunicazioni urgenti.
 */
export function TecnicoMorningBriefing() {
  const navigate = useNavigate();
  const { data: employee } = useCurrentEmployee();
  const { shouldShow, dismiss } = useMorningBriefingTrigger(employee?.id ?? null);
  const { data, isLoading } = useMorningBriefingData(shouldShow);

  const today = format(new Date(), "EEEE d MMMM", { locale: it });
  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Buongiorno";
    if (h < 18) return "Buon pomeriggio";
    return "Buonasera";
  })();

  const handleStart = () => {
    logTecnicoEvent({
      event_name: "morning_briefing_start_day",
      event_category: "session",
      metadata: {
        ticket_count: data?.todayTickets.length ?? 0,
        first_ticket_id: data?.firstTicketId,
      },
    });
    dismiss();
    if (data?.firstTicketId) {
      navigate(`/tecnico/ticket/${data.firstTicketId}`);
    }
  };

  const handleSkip = () => {
    logTecnicoEvent({
      event_name: "morning_briefing_skip",
      event_category: "session",
    });
    dismiss();
  };

  if (!shouldShow) return null;
  // Fix #5: se non ci sono ticket pianificati, attivi né comunicazioni urgenti,
  // non mostrare il briefing modale (auto-dismiss una volta caricati i dati).
  const isEmpty =
    !isLoading &&
    (data?.todayTickets.length ?? 0) === 0 &&
    (data?.bulletin.length ?? 0) === 0;
  if (isEmpty) {
    // Marca come visto per oggi senza disturbare il tecnico
    queueMicrotask(() => dismiss());
    return null;
  }

  return (
    <Dialog open={shouldShow} onOpenChange={(o) => { if (!o) handleSkip(); }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0 gap-0">
        {/* Header con saluto */}
        <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 pb-4">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="text-xl font-bold">
              {greeting}{employee?.first_name ? `, ${employee.first_name}` : ""}!
            </DialogTitle>
            <p className="text-sm text-muted-foreground capitalize">{today}</p>
          </DialogHeader>
        </div>

        <div className="p-5 pt-3 space-y-3">
          {/* Meteo */}
          {isLoading ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : data?.weather ? (
            <Card className="p-3 flex items-center justify-between bg-muted/40 border-0">
              <div className="flex items-center gap-3">
                <WeatherIcon code={data.weather.code} className="h-9 w-9" />
                <div>
                  <p className="text-sm font-medium">{weatherDescription(data.weather.code)}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-2">
                    <Thermometer className="h-3 w-3" />{data.weather.temp}°C
                    <Wind className="h-3 w-3 ml-1" />{data.weather.wind} km/h
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          {/* Ticket di oggi */}
          <Card className="p-3 border-0 bg-muted/40">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold">
                {isLoading ? "Caricamento ticket..." :
                  data?.todayTickets.length === 0
                    ? "Nessun ticket oggi"
                    : `${data?.todayTickets.length} ticket oggi`}
              </p>
            </div>

            {isLoading ? (
              <Skeleton className="h-12 w-full" />
            ) : data && data.todayTickets.length > 0 ? (
              <div className="space-y-1.5">
                {data.todayTickets.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-start gap-2 text-xs bg-background/60 rounded p-2"
                  >
                    {t.scheduled_time && (
                      <Badge variant="outline" className="shrink-0 text-[10px] py-0 px-1.5 h-5">
                        <Clock className="h-2.5 w-2.5 mr-1" />
                        {t.scheduled_time.slice(0, 5)}
                      </Badge>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{t.client_name ?? "Cliente"}</p>
                      <p className="text-muted-foreground truncate text-[11px]">
                        {t.subject}
                      </p>
                    </div>
                    {t.priority === "urgente" || t.priority === "alta" ? (
                      <Badge variant="destructive" className="text-[10px] py-0 px-1.5 h-5 shrink-0">
                        {t.priority}
                      </Badge>
                    ) : null}
                  </div>
                ))}
                {data.todayTickets.length > 3 && (
                  <p className="text-[11px] text-muted-foreground text-center pt-1">
                    + altri {data.todayTickets.length - 3}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nessun ticket pianificato. Buona giornata!
              </p>
            )}
          </Card>

          {/* Furgone */}
          {data?.vehicle && (
            <Card className="p-3 border-0 bg-muted/40">
              <div className="flex items-center gap-2 mb-1.5">
                <Truck className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold">Furgone {data.vehicle.plate}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {data.vehicle.odometer_km != null && (
                  <div>
                    <p className="text-muted-foreground text-[11px]">Km attuali</p>
                    <p className="font-medium">{data.vehicle.odometer_km.toLocaleString("it-IT")}</p>
                  </div>
                )}
                {data.vehicle.next_service_km != null && data.vehicle.odometer_km != null && (
                  <div>
                    <p className="text-muted-foreground text-[11px]">Tagliando tra</p>
                    <p className={cn(
                      "font-medium",
                      (data.vehicle.next_service_km - data.vehicle.odometer_km) < 1000 && "text-orange-500"
                    )}>
                      {Math.max(0, data.vehicle.next_service_km - data.vehicle.odometer_km).toLocaleString("it-IT")} km
                    </p>
                  </div>
                )}
              </div>
              {data.vehicle.days_to_inspection != null && data.vehicle.days_to_inspection < 30 && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-orange-600 dark:text-orange-400">
                  <AlertTriangle className="h-3 w-3" />
                  Revisione tra {data.vehicle.days_to_inspection} giorni
                </div>
              )}
            </Card>
          )}

          {/* Comunicazioni urgenti */}
          {data?.bulletin && data.bulletin.length > 0 && (
            <Card className="p-3 border-0 bg-orange-500/10 border-l-2 border-l-orange-500">
              <div className="flex items-center gap-2 mb-1.5">
                <Megaphone className="h-4 w-4 text-orange-600" />
                <p className="text-sm font-semibold">Comunicazioni</p>
              </div>
              <ul className="space-y-1">
                {data.bulletin.map((b) => (
                  <li key={b.id} className="text-xs flex items-start gap-1.5">
                    <span className="text-orange-600 mt-0.5">•</span>
                    <span className="flex-1">{b.title}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <DialogFooter className="p-5 pt-2 gap-2 flex-row sm:flex-row">
          <Button variant="outline" onClick={handleSkip} className="flex-1">
            Salta
          </Button>
          <Button
            onClick={handleStart}
            className="flex-1"
            disabled={isLoading || !data?.firstTicketId}
          >
            <Play className="h-4 w-4 mr-1.5" />
            {data?.firstTicketId ? "Inizia" : "Ok"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
