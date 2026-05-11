import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useCreateTimeEntry, useTimeEntries, useTodayTimeEntries, ClockType } from "@/hooks/useTimeEntries";
import { useAppSettingsObject } from "@/hooks/useAppSettings";
import { 
  Clock, 
  LogIn, 
  LogOut, 
  Coffee, 
  MapPin,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Navigation,
  CalendarIcon,
  Timer,
  StickyNote,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { format, differenceInMinutes, isSameDay, addDays, subDays } from "date-fns";
import { it } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { TimeEntry } from "@/hooks/useTimeEntries";
import { cn } from "@/lib/utils";

interface LocationState {
  loading: boolean;
  error: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
}

const clockTypeConfig = {
  entrata: { label: "Entrata", icon: LogIn, className: "bg-emerald-500 hover:bg-emerald-600", statusLabel: "In servizio", statusColor: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" },
  uscita: { label: "Uscita", icon: LogOut, className: "bg-red-500 hover:bg-red-600", statusLabel: "Fuori servizio", statusColor: "text-muted-foreground bg-muted" },
  pausa_inizio: { label: "Inizio Pausa", icon: Coffee, className: "bg-amber-500 hover:bg-amber-600", statusLabel: "In pausa", statusColor: "text-amber-600 bg-amber-50 dark:bg-amber-950/30" },
  pausa_fine: { label: "Fine Pausa", icon: Coffee, className: "bg-blue-500 hover:bg-blue-600", statusLabel: "In servizio", statusColor: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" },
};

// Reverse geocode using Mapbox
async function reverseGeocode(lat: number, lon: number, token: string): Promise<string | null> {
  if (!token) return null;
  try {
    const res = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lon},${lat}.json?access_token=${token}&language=it&limit=1`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (data.features?.length > 0) {
      return data.features[0].place_name;
    }
    return null;
  } catch {
    return null;
  }
}

// Calculate daily summary from entries
function calcDailySummary(entries: TimeEntry[]) {
  let workedMinutes = 0;
  let breakMinutes = 0;
  let firstEntry: Date | null = null;
  let lastExit: Date | null = null;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const time = new Date(entry.clock_time);

    if (entry.clock_type === "entrata") {
      if (!firstEntry) firstEntry = time;
      // Find matching uscita or pausa_inizio
      const next = entries.slice(i + 1).find(e => e.clock_type === "uscita" || e.clock_type === "pausa_inizio");
      if (next) {
        workedMinutes += differenceInMinutes(new Date(next.clock_time), time);
      }
    }

    if (entry.clock_type === "pausa_inizio") {
      const pauseEnd = entries.slice(i + 1).find(e => e.clock_type === "pausa_fine");
      if (pauseEnd) {
        breakMinutes += differenceInMinutes(new Date(pauseEnd.clock_time), time);
      }
    }

    if (entry.clock_type === "pausa_fine") {
      // Find next uscita or pausa_inizio
      const next = entries.slice(i + 1).find(e => e.clock_type === "uscita" || e.clock_type === "pausa_inizio");
      if (next) {
        workedMinutes += differenceInMinutes(new Date(next.clock_time), time);
      }
    }

    if (entry.clock_type === "uscita") {
      lastExit = time;
    }
  }

  return { workedMinutes, breakMinutes, firstEntry, lastExit };
}

function formatMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0) return `${h}h ${m}min`;
  return `${m} min`;
}

export function TimbraturaMobile() {
  const { data: employee, isLoading: employeeLoading } = useCurrentEmployee();
  const { settings } = useAppSettingsObject();
  const mapboxToken = settings?.mapbox_token || "";

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const isToday = isSameDay(selectedDate, new Date());
  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const { data: todayEntries, isLoading: todayLoading } = useTodayTimeEntries(employee?.id || "");
  const { data: historyEntries, isLoading: historyLoading } = useTimeEntries(
    employee?.id || "",
    isToday ? undefined : dateStr
  );

  const entries = isToday ? todayEntries : historyEntries;
  const entriesLoading = isToday ? todayLoading : historyLoading;

  const createEntry = useCreateTimeEntry();
  
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState<LocationState>({
    loading: false, error: null, latitude: null, longitude: null, address: null,
  });
  const [selectedEntry, setSelectedEntry] = useState<TimeEntry | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  // Clock-in confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState(false);
  const [pendingClockType, setPendingClockType] = useState<ClockType | null>(null);
  const [clockNote, setClockNote] = useState("");

  // Addresses cache for display
  const [addresses, setAddresses] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Reverse geocode entries that have coordinates but no location_address
  useEffect(() => {
    if (!entries || !mapboxToken) return;
    entries.forEach(async (entry) => {
      if (entry.latitude && entry.longitude && !entry.location_address && !addresses[entry.id]) {
        const addr = await reverseGeocode(entry.latitude, entry.longitude, mapboxToken);
        if (addr) {
          setAddresses(prev => ({ ...prev, [entry.id]: addr }));
        }
      }
    });
  }, [entries, mapboxToken]);

  const dailySummary = useMemo(() => {
    if (!entries || entries.length === 0) return null;
    return calcDailySummary(entries);
  }, [entries]);

  const getLocation = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocalizzazione non supportata"));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true, timeout: 10000, maximumAge: 60000,
      });
    });
  };

  const getNextClockType = (): ClockType => {
    if (!todayEntries || todayEntries.length === 0) return "entrata";
    const lastEntry = todayEntries[todayEntries.length - 1];
    switch (lastEntry.clock_type) {
      case "entrata": return "pausa_inizio";
      case "pausa_inizio": return "pausa_fine";
      case "pausa_fine": return "uscita";
      case "uscita": return "entrata";
      default: return "entrata";
    }
  };

  const getCurrentStatus = () => {
    if (!todayEntries || todayEntries.length === 0) return { label: "Non ancora timbrato", color: "text-muted-foreground bg-muted" };
    const lastEntry = todayEntries[todayEntries.length - 1];
    const config = clockTypeConfig[lastEntry.clock_type];
    return { label: config.statusLabel, color: config.statusColor };
  };

  const getLocationErrorInfo = (error: GeolocationPositionError) => {
    switch (error.code) {
      case error.PERMISSION_DENIED:
        return { message: "Permesso GPS negato", isPermissionDenied: true };
      case error.POSITION_UNAVAILABLE:
        return { message: "Posizione non disponibile. Assicurati che il GPS sia attivo.", isPermissionDenied: false };
      case error.TIMEOUT:
        return { message: "Timeout GPS. Riprova in un'area con migliore segnale.", isPermissionDenied: false };
      default:
        return { message: "Errore nel recupero della posizione.", isPermissionDenied: false };
    }
  };

  const handleClockRequest = (clockType: ClockType) => {
    setPendingClockType(clockType);
    setClockNote("");
    setConfirmDialog(true);
  };

  const handleConfirmClock = async () => {
    if (!employee || !pendingClockType) return;
    setConfirmDialog(false);
    setLocation({ ...location, loading: true, error: null });
    setPermissionDenied(false);

    try {
      const position = await getLocation();
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      
      // Reverse geocode
      let locationAddress: string | undefined;
      if (mapboxToken) {
        const addr = await reverseGeocode(latitude, longitude, mapboxToken);
        if (addr) locationAddress = addr;
      }

      setLocation({ loading: false, error: null, latitude, longitude, address: locationAddress || null });

      await createEntry.mutateAsync({
        employee_id: employee.id,
        clock_type: pendingClockType,
        latitude,
        longitude,
        location_address: locationAddress,
        notes: clockNote.trim() || undefined,
      });
    } catch (error) {
      const errorInfo = error instanceof GeolocationPositionError 
        ? getLocationErrorInfo(error)
        : { message: error instanceof Error ? error.message : "Errore posizione", isPermissionDenied: false };
      
      setPermissionDenied(errorInfo.isPermissionDenied);
      setLocation({ loading: false, error: errorInfo.message, latitude: null, longitude: null, address: null });
    }
    setPendingClockType(null);
    setClockNote("");
  };

  const openInMaps = (lat: number, lon: number) => {
    window.open(`https://www.google.com/maps?q=${lat},${lon}`, "_blank");
  };

  if (employeeLoading || todayLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!employee) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="pt-6 text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-amber-500" />
          <p className="text-muted-foreground">
            Il tuo profilo dipendente non è ancora stato configurato. Contatta l'amministratore.
          </p>
        </CardContent>
      </Card>
    );
  }

  const nextClockType = getNextClockType();
  const NextIcon = clockTypeConfig[nextClockType].icon;
  const currentStatus = getCurrentStatus();

  return (
    <div className="space-y-6 max-w-lg mx-auto px-4">
      {/* Header con ora */}
      <Card className="text-center">
        <CardContent className="pt-6">
          <div className="text-5xl font-bold font-mono text-foreground mb-2">
            {format(currentTime, "HH:mm:ss")}
          </div>
          <div className="text-muted-foreground">
            {format(currentTime, "EEEE d MMMM yyyy", { locale: it })}
          </div>
          <div className="mt-4 text-lg font-medium">
            {employee.first_name} {employee.last_name}
          </div>
          <div className={`mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium ${currentStatus.color}`}>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-current" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-current" />
            </span>
            {currentStatus.label}
          </div>
        </CardContent>
      </Card>

      {/* Pulsante principale timbratura */}
      <Card>
        <CardContent className="pt-6">
          <Button
            onClick={() => handleClockRequest(nextClockType)}
            disabled={createEntry.isPending || location.loading}
            className={`w-full h-24 text-xl font-bold text-white ${clockTypeConfig[nextClockType].className}`}
          >
            {createEntry.isPending || location.loading ? (
              <Loader2 className="w-8 h-8 animate-spin mr-3" />
            ) : (
              <NextIcon className="w-8 h-8 mr-3" />
            )}
            {clockTypeConfig[nextClockType].label}
          </Button>

          {location.error && (
            <div className="mt-3 text-sm bg-red-50 dark:bg-red-950/30 p-4 rounded-lg border border-red-200 dark:border-red-900">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-medium mb-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>Timbratura non effettuata</span>
              </div>
              <p className="text-red-600 dark:text-red-400 mb-3">{location.error}</p>
              {permissionDenied && (
                <div className="bg-white dark:bg-background p-3 rounded border text-muted-foreground text-xs space-y-2">
                  <p className="font-medium text-foreground">Come abilitare il GPS:</p>
                  <p><strong>Chrome/Android:</strong> Tocca l'icona 🔒 nella barra indirizzi → Autorizzazioni → Posizione → Consenti</p>
                  <p><strong>Safari/iOS:</strong> Impostazioni → Safari → Posizione → Consenti</p>
                  <p><strong>Firefox:</strong> Tocca l'icona 🔒 → Permessi → Posizione → Consenti</p>
                </div>
              )}
            </div>
          )}

          {location.latitude && location.longitude && !location.error && (
            <div className="flex items-center gap-2 mt-3 text-sm text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-lg">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div className="flex flex-col">
                <span>Posizione GPS rilevata correttamente</span>
                {location.address && (
                  <span className="text-xs text-muted-foreground mt-0.5">{location.address}</span>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Riepilogo ore giornaliero */}
      {dailySummary && entries && entries.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-4">
              <Timer className="w-5 h-5 text-primary" />
              <span className="font-semibold">Riepilogo {isToday ? "Oggi" : format(selectedDate, "d MMM", { locale: it })}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-lg p-3 text-center">
                <div className="text-xs text-muted-foreground mb-1">Ore lavorate</div>
                <div className="text-lg font-bold text-emerald-600">{formatMinutes(dailySummary.workedMinutes)}</div>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 text-center">
                <div className="text-xs text-muted-foreground mb-1">Pausa</div>
                <div className="text-lg font-bold text-amber-600">{formatMinutes(dailySummary.breakMinutes)}</div>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <div className="text-xs text-muted-foreground mb-1">Ingresso</div>
                <div className="text-lg font-bold text-foreground">
                  {dailySummary.firstEntry ? format(dailySummary.firstEntry, "HH:mm") : "—"}
                </div>
              </div>
              <div className="bg-muted rounded-lg p-3 text-center">
                <div className="text-xs text-muted-foreground mb-1">Uscita</div>
                <div className="text-lg font-bold text-foreground">
                  {dailySummary.lastExit ? format(dailySummary.lastExit, "HH:mm") : "—"}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Storico timbrature con navigazione data */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5" />
              {isToday ? "Timbrature di oggi" : `Timbrature ${format(selectedDate, "d MMM yyyy", { locale: it })}`}
            </CardTitle>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSelectedDate(d => subDays(d, 1))}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 px-2">
                    <CalendarIcon className="w-4 h-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => d && setSelectedDate(d)}
                    disabled={(date) => date > new Date()}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={isToday}
                onClick={() => setSelectedDate(d => addDays(d, 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              {!isToday && (
                <Button variant="outline" size="sm" className="h-8 text-xs ml-1" onClick={() => setSelectedDate(new Date())}>
                  Oggi
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {entriesLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : entries && entries.length > 0 ? (
            <div className="space-y-2">
              {entries.map((entry) => {
                const hasLocation = entry.latitude && entry.longitude;
                const displayAddress = entry.location_address || addresses[entry.id];
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between py-3 px-3 rounded-lg border border-border ${hasLocation ? "cursor-pointer hover:bg-accent/50 active:bg-accent transition-colors" : ""}`}
                    onClick={() => hasLocation ? setSelectedEntry(entry) : undefined}
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={
                          entry.clock_type === "entrata" ? "bg-emerald-500/10 text-emerald-500" :
                          entry.clock_type === "uscita" ? "bg-red-500/10 text-red-500" :
                          entry.clock_type === "pausa_inizio" ? "bg-amber-500/10 text-amber-500" :
                          "bg-blue-500/10 text-blue-500"
                        }>
                          {clockTypeConfig[entry.clock_type].label}
                        </Badge>
                        {entry.notes && <StickyNote className="w-3 h-3 text-muted-foreground" />}
                      </div>
                      {displayAddress && (
                        <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                          <MapPin className="w-3 h-3 inline mr-1" />
                          {displayAddress.split(",").slice(0, 2).join(",")}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {hasLocation && !displayAddress && (
                        <MapPin className="w-4 h-4 text-emerald-500" />
                      )}
                      <span className="font-mono text-lg">
                        {format(new Date(entry.clock_time), "HH:mm")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-6 text-muted-foreground">
              <Clock className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>Nessuna timbratura {isToday ? "oggi" : "in questa data"}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog conferma timbratura con nota */}
      <Dialog open={confirmDialog} onOpenChange={setConfirmDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {pendingClockType && (() => {
                const Icon = clockTypeConfig[pendingClockType].icon;
                return <Icon className="w-5 h-5" />;
              })()}
              Conferma {pendingClockType ? clockTypeConfig[pendingClockType].label : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Stai per registrare: <strong>{pendingClockType ? clockTypeConfig[pendingClockType].label : ""}</strong> alle {format(new Date(), "HH:mm")}
            </p>
            <div>
              <label className="text-sm font-medium mb-1.5 block">
                <StickyNote className="w-4 h-4 inline mr-1" />
                Nota (opzionale)
              </label>
              <Textarea
                placeholder="Es. Uscita anticipata per visita medica..."
                value={clockNote}
                onChange={(e) => setClockNote(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDialog(false)}>Annulla</Button>
            <Button
              onClick={handleConfirmClock}
              className={pendingClockType ? clockTypeConfig[pendingClockType].className + " text-white" : ""}
            >
              Conferma
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog dettaglio posizione */}
      <Dialog open={!!selectedEntry} onOpenChange={(open) => !open && setSelectedEntry(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="w-5 h-5" />
              Dettaglio Timbratura
            </DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className={
                  selectedEntry.clock_type === "entrata" ? "bg-emerald-500/10 text-emerald-500" :
                  selectedEntry.clock_type === "uscita" ? "bg-red-500/10 text-red-500" :
                  selectedEntry.clock_type === "pausa_inizio" ? "bg-amber-500/10 text-amber-500" :
                  "bg-blue-500/10 text-blue-500"
                }>
                  {clockTypeConfig[selectedEntry.clock_type].label}
                </Badge>
                <span className="font-mono text-2xl font-bold">
                  {format(new Date(selectedEntry.clock_time), "HH:mm:ss")}
                </span>
              </div>

              {selectedEntry.latitude && selectedEntry.longitude && (
                <div className="space-y-3">
                  <div className="bg-muted rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <MapPin className="w-4 h-4 text-emerald-500" />
                      Posizione GPS
                    </div>
                    {(selectedEntry.location_address || addresses[selectedEntry.id]) && (
                      <p className="text-sm text-foreground">
                        {selectedEntry.location_address || addresses[selectedEntry.id]}
                      </p>
                    )}
                    <div className="font-mono text-xs text-muted-foreground">
                      {selectedEntry.latitude.toFixed(6)}, {selectedEntry.longitude.toFixed(6)}
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    onClick={() => openInMaps(selectedEntry.latitude!, selectedEntry.longitude!)}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Apri in Google Maps
                  </Button>
                </div>
              )}

              {selectedEntry.notes && (
                <div className="text-sm text-muted-foreground border-t pt-3">
                  <div className="flex items-center gap-1 font-medium text-foreground mb-1">
                    <StickyNote className="w-3.5 h-3.5" /> Nota
                  </div>
                  <p className="italic">"{selectedEntry.notes}"</p>
                </div>
              )}

              {selectedEntry.device_info && (
                <div className="text-xs text-muted-foreground border-t pt-3">
                  <span className="font-medium">Dispositivo:</span>{" "}
                  {selectedEntry.device_info.substring(0, 80)}...
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
