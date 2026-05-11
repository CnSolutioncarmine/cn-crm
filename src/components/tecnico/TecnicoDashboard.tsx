import { useState, useEffect, useMemo, useCallback } from "react";
import { format, isToday, parseISO, subDays } from "date-fns";
import { it } from "date-fns/locale";
import {
  Cloud, Sun, CloudRain, CloudSnow, Wind, Thermometer,
  MapPin, Clock, CheckCircle, AlertTriangle, Play,
  Navigation, ChevronRight, Loader2, TrendingUp
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useTechnicianTickets } from "@/hooks/useTechnicianTickets";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatedProgressRing } from "./AnimatedProgressRing";
import { WeeklySparkline } from "./WeeklySparkline";
import { supabase } from "@/integrations/supabase/client";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";

// Weather icons mapping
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

function useWeather(latitude: number | null, longitude: number | null) {
  // Quantizza coords a ~1km per evitare invalidate continui
  const lat = latitude !== null ? Math.round(latitude * 100) / 100 : null;
  const lon = longitude !== null ? Math.round(longitude * 100) / 100 : null;
  return useQuery({
    queryKey: ["weather-today", lat, lon],
    enabled: lat !== null && lon !== null,
    queryFn: async () => {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`
      );
      if (!res.ok) throw new Error("Weather fetch failed");
      const data = await res.json();
      return {
        temp: Math.round(data.current.temperature_2m),
        code: data.current.weather_code as number,
        wind: Math.round(data.current.wind_speed_10m),
      };
    },
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
}

// Fetch weekly completion data for sparkline
function useWeeklyCompletions(employeeId?: string) {
  return useQuery({
    queryKey: ["weekly-completions", employeeId],
    queryFn: async () => {
      const days: number[] = [];
      for (let i = 6; i >= 0; i--) {
        const date = subDays(new Date(), i);
        const dateStr = format(date, "yyyy-MM-dd");
        const { count } = await supabase
          .from("tickets")
          .select("id", { count: "exact", head: true })
          .eq("assigned_to", employeeId!)
          .eq("status", "chiuso")
          .gte("closed_at", `${dateStr}T00:00:00`)
          .lt("closed_at", `${dateStr}T23:59:59`);
        days.push(count || 0);
      }
      return days;
    },
    enabled: !!employeeId,
    staleTime: 10 * 60 * 1000,
  });
}

export function TecnicoDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const { data: allTickets, isLoading } = useTechnicianTickets();
  const { lastPosition } = useTechnicianGPS();
  const { data: weather, isLoading: weatherLoading } = useWeather(
    lastPosition?.latitude ?? null,
    lastPosition?.longitude ?? null,
  );
  const { data: weeklyData } = useWeeklyCompletions(employee?.user_id);

  // Pull-to-refresh
  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
    await queryClient.invalidateQueries({ queryKey: ["weather-today"] });
    await queryClient.invalidateQueries({ queryKey: ["weekly-completions"] });
  }, [queryClient]);

  const {
    pullDistance,
    isRefreshing,
    containerRef,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  } = usePullToRefresh({ onRefresh: handleRefresh });

  const todayTickets = useMemo(() => {
    return (allTickets ?? []).filter(t => {
      if (t.status === "chiuso" || t.status === "risolto") return false;
      if (t.scheduled_date) return isToday(parseISO(t.scheduled_date));
      // Allineato a TecnicoTicketList: ticket attivi senza pianificazione
      // appartengono comunque a "oggi".
      return ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi"].includes(t.status);
    });
  }, [allTickets]);

  const completedToday = useMemo(() => {
    return (allTickets ?? []).filter(t =>
      (t.status === "chiuso" || t.status === "risolto") &&
      t.closed_at && isToday(parseISO(t.closed_at))
    ).length;
  }, [allTickets]);

  const urgentCount = todayTickets.filter(t => t.priority === "critica" || t.priority === "alta").length;
  const totalToday = todayTickets.length + completedToday;
  const progressPercent = totalToday > 0 ? Math.round((completedToday / totalToday) * 100) : 0;

  const priorityOrder: Record<string, number> = { critica: 0, urgente: 1, alta: 2, media: 3, bassa: 4 };
  const sortedTickets = [...todayTickets].sort((a, b) => {
    const pa = priorityOrder[a.priority] ?? 5;
    const pb = priorityOrder[b.priority] ?? 5;
    if (pa !== pb) return pa - pb;
    if (a.scheduled_time && b.scheduled_time) return a.scheduled_time.localeCompare(b.scheduled_time);
    return 0;
  });

  const getPriorityColor = (p: string) => {
    switch (p) {
      case "critica": return "bg-red-500/10 text-red-600 border-red-200 dark:text-red-400";
      case "urgente": return "bg-orange-500/10 text-orange-600 border-orange-200 dark:text-orange-400";
      case "alta": return "bg-amber-500/10 text-amber-600 border-amber-200 dark:text-amber-400";
      default: return "bg-muted text-muted-foreground";
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="h-12 w-24 rounded-lg" />
        </div>
        <Skeleton className="h-20 rounded-lg" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
        </div>
        <Skeleton className="h-48 rounded-lg" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="overflow-y-auto h-full"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      <div
        className="flex justify-center overflow-hidden transition-all duration-200"
        style={{ height: pullDistance > 10 ? pullDistance : 0, opacity: pullDistance > 10 ? 1 : 0 }}
      >
        <div className={cn(
          "flex items-center gap-2 text-xs text-muted-foreground py-1",
          pullDistance >= 60 && "text-primary font-medium"
        )}>
          <Loader2 className={cn("h-4 w-4", isRefreshing ? "animate-spin" : "")} />
          {isRefreshing ? "Aggiornamento..." : pullDistance >= 60 ? "Rilascia per aggiornare" : "Tira per aggiornare"}
        </div>
      </div>

      <div className="p-4 space-y-4 pb-24">
        {/* Header with greeting and weather */}
        <div className="flex items-center justify-between animate-fade-in">
          <div>
            <h2 className="text-lg font-bold">
              Buon{new Date().getHours() < 12 ? "giorno" : new Date().getHours() < 18 ? " pomeriggio" : "asera"}, {employee?.first_name || "Tecnico"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {format(new Date(), "EEEE d MMMM", { locale: it })}
            </p>
          </div>
          {weather && (
            <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2 animate-scale-in">
              <WeatherIcon code={weather.code} className="h-5 w-5" />
              <div className="text-right">
                <p className="text-sm font-bold">{weather.temp}°C</p>
                <p className="text-[10px] text-muted-foreground">{weatherDescription(weather.code)}</p>
              </div>
            </div>
          )}
          {weatherLoading && <Skeleton className="h-12 w-24 rounded-lg" />}
        </div>

        {/* Active session banner */}
        {activeSession && (
          <Card
            className="border-green-500/50 bg-green-500/5 cursor-pointer animate-fade-in"
            onClick={() => navigate(`/tecnico/ticket/${activeSession.ticket_id}`)}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-500/20 flex items-center justify-center">
                <Play className="h-5 w-5 text-green-600 fill-green-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">Intervento in corso</p>
                <p className="text-xs text-muted-foreground truncate">
                  {activeSession.ticket?.client?.company_name || activeSession.ticket?.subject}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Next appointment widget */}
        {sortedTickets.length > 0 && sortedTickets[0].scheduled_time && (
          <Card
            className="border-primary/30 bg-primary/5 cursor-pointer animate-fade-in"
            onClick={() => navigate(`/tecnico/ticket/${sortedTickets[0].id}`)}
            style={{ animationDelay: '100ms' }}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Navigation className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground">Prossimo appuntamento</p>
                <p className="text-sm font-semibold truncate">
                  {sortedTickets[0].client?.company_name || sortedTickets[0].subject}
                </p>
                <p className="text-xs text-muted-foreground">
                  Oggi alle {sortedTickets[0].scheduled_time?.slice(0, 5)}
                  {sortedTickets[0].client?.installation_address && ` • ${sortedTickets[0].client.installation_address.split(',')[0]}`}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Stats row with animated ring */}
        <div className="grid grid-cols-3 gap-3 animate-fade-in" style={{ animationDelay: '150ms' }}>
          {/* Progress ring */}
          <Card className="col-span-1">
            <CardContent className="p-3 flex flex-col items-center justify-center">
              <AnimatedProgressRing value={progressPercent} size={64} strokeWidth={5}>
                <span className="text-sm font-bold">{progressPercent}%</span>
              </AnimatedProgressRing>
              <p className="text-[10px] text-muted-foreground mt-1">Progresso</p>
            </CardContent>
          </Card>
          
          {/* Ticket counts */}
          <Card>
            <CardContent className="p-3 text-center flex flex-col justify-center h-full">
              <p className="text-2xl font-bold text-primary">{todayTickets.length}</p>
              <p className="text-[10px] text-muted-foreground">Da fare</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center flex flex-col justify-center h-full">
              <div className="flex items-center justify-center gap-1">
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{completedToday}</p>
                {urgentCount > 0 && (
                  <Badge variant="destructive" className="text-[9px] px-1 h-4">
                    {urgentCount} urg
                  </Badge>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground">Completati</p>
            </CardContent>
          </Card>
        </div>

        {/* Weekly sparkline */}
        {weeklyData && weeklyData.some(v => v > 0) && (
          <Card className="animate-fade-in" style={{ animationDelay: '200ms' }}>
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
                  <p className="text-xs font-medium text-muted-foreground">Ultimi 7 giorni</p>
                </div>
                <p className="text-xs font-bold">
                  {weeklyData.reduce((a, b) => a + b, 0)} ticket chiusi
                </p>
              </div>
              <WeeklySparkline data={weeklyData} className="h-8" />
              <div className="flex justify-between text-[9px] text-muted-foreground mt-1 px-0.5">
                {Array.from({ length: 7 }).map((_, i) => (
                  <span key={i}>{format(subDays(new Date(), 6 - i), "EEE", { locale: it }).slice(0, 2)}</span>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Ticket list by priority */}
        <Card className="animate-fade-in" style={{ animationDelay: '250ms' }}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Prossimi interventi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 p-3 pt-0">
            {sortedTickets.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nessun intervento in programma</p>
              </div>
            ) : (
              sortedTickets.slice(0, 6).map((t, idx) => (
                <div
                  key={t.id}
                  className="flex items-center gap-3 py-2.5 border-b border-border last:border-0 cursor-pointer active:bg-muted/50 rounded-md px-2 -mx-1 transition-colors"
                  onClick={() => navigate(`/tecnico/ticket/${t.id}`)}
                >
                  <div className={cn(
                    "h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                    t.priority === "critica" ? "bg-red-500/15 text-red-600" :
                    t.priority === "alta" ? "bg-amber-500/15 text-amber-600" :
                    "bg-primary/10 text-primary"
                  )}>
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {t.client?.company_name || t.subject}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {t.scheduled_time && (
                        <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                          <Clock className="h-3 w-3" /> {t.scheduled_time.slice(0, 5)}
                        </span>
                      )}
                      {t.client?.installation_address && (
                        <span className="text-xs text-muted-foreground flex items-center gap-0.5 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{t.client.installation_address.split(',')[0]}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className={cn("text-[10px] shrink-0", getPriorityColor(t.priority))}>
                    {t.priority}
                  </Badge>
                </div>
              ))
            )}
            {sortedTickets.length > 6 && (
              <p className="text-xs text-center text-muted-foreground pt-1">
                +{sortedTickets.length - 6} altri interventi
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
