import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, CheckCircle, Calendar, Navigation } from "lucide-react";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useMemo } from "react";

export function TecnicoHistory() {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions, isLoading } = useInterventionSessions(employee?.id);

  const completedSessions = sessions?.filter(s => s.status === 'completed') || [];

  // Calculate weekly stats
  const weeklyStats = useMemo(() => {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    
    const thisWeekSessions = completedSessions.filter(s => {
      const sessionDate = new Date(s.ended_at || s.started_at);
      return sessionDate >= weekStart;
    });
    
    const totalKm = thisWeekSessions.reduce((sum, s) => {
      return sum + (s.actual_distance_km || s.estimated_distance_km || 0);
    }, 0);
    
    const totalDuration = thisWeekSessions.reduce((sum, s) => {
      if (!s.ended_at) return sum;
      return sum + Math.round(
        (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 1000 / 60
      );
    }, 0);
    
    return {
      interventions: thisWeekSessions.length,
      totalKm,
      totalDuration,
    };
  }, [completedSessions]);

  if (isLoading) {
    return (
      <div className="p-4 space-y-3 pb-20">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (completedSessions.length === 0) {
    return (
      <div className="p-4 pb-20">
        <div className="text-center py-12 text-muted-foreground">
          <Calendar className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>Nessun intervento completato</p>
        </div>
      </div>
    );
  }

  // Group by date
  const groupedByDate = completedSessions.reduce((acc, session) => {
    const date = session.ended_at?.split('T')[0] || session.started_at.split('T')[0];
    if (!acc[date]) acc[date] = [];
    acc[date].push(session);
    return acc;
  }, {} as Record<string, typeof completedSessions>);

  return (
    <div className="p-4 space-y-4 pb-20">
      {/* Weekly Stats */}
      {weeklyStats.interventions > 0 && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-800">
          <CardContent className="py-3 px-4">
            <p className="text-xs font-medium text-muted-foreground mb-2">Questa settimana</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{weeklyStats.interventions}</p>
                <p className="text-xs text-muted-foreground">Interventi</p>
              </div>
              <div>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{weeklyStats.totalKm.toFixed(0)}</p>
                <p className="text-xs text-muted-foreground">Km totali</p>
              </div>
              <div>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                  {weeklyStats.totalDuration < 60 
                    ? `${weeklyStats.totalDuration}m` 
                    : `${Math.floor(weeklyStats.totalDuration / 60)}h`}
                </p>
                <p className="text-xs text-muted-foreground">Ore lavoro</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      {Object.entries(groupedByDate).map(([date, daySessions]) => (
        <div key={date}>
          <p className="text-sm font-medium text-muted-foreground mb-2 px-1">
            {format(new Date(date), "EEEE d MMMM", { locale: it })}
          </p>
          <div className="space-y-2">
            {daySessions.map((session) => {
              const duration = session.ended_at
                ? Math.round(
                    (new Date(session.ended_at).getTime() - new Date(session.started_at).getTime()) /
                      1000 /
                      60
                  )
                : null;
              
              const kmDisplay = session.actual_distance_km || session.estimated_distance_km;

              return (
                <Card key={session.id}>
                  <CardContent className="py-3 px-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                          <span className="font-medium text-sm line-clamp-1">
                            {session.ticket?.subject || 'Intervento'}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {session.ticket?.client?.company_name || 'Cliente'}
                        </p>
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {format(new Date(session.started_at), "HH:mm")} - {session.ended_at ? format(new Date(session.ended_at), "HH:mm") : '--:--'}
                          </span>
                          {duration && (
                            <Badge variant="secondary" className="text-xs">
                              {duration < 60 ? `${duration} min` : `${Math.floor(duration/60)}h ${duration%60}min`}
                            </Badge>
                          )}
                          {kmDisplay && (
                            <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                              <Navigation className="h-3 w-3" />
                              {kmDisplay.toFixed(1)} km
                            </span>
                          )}
                        </div>
                      </div>
                      {session.customer_signature && (
                        <Badge variant="outline" className="text-xs flex-shrink-0">
                          Firmato
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
