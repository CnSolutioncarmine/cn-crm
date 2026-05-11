import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft,
  ClipboardCheck,
  Clock,
  Navigation,
  CheckCircle,
  AlertCircle,
  Loader2,
  Car,
  Mail,
  ListChecks,
} from "lucide-react";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { useUpsertAttendance } from "@/hooks/useAttendance";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { format, isToday, parseISO } from "date-fns";
import { it } from "date-fns/locale";

interface TecnicoDailySummaryProps {
  onBack: () => void;
}

export function TecnicoDailySummary({ onBack }: TecnicoDailySummaryProps) {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions = [], isLoading: sessionsLoading } = useInterventionSessions(employee?.id);
  const upsertAttendance = useUpsertAttendance();
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ["daily-summary-history", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      const { data, error } = await supabase
        .from("daily_work_summary")
        .select("*")
        .eq("employee_id", employee.id)
        .order("work_date", { ascending: false })
        .limit(7);
      if (error) throw error;
      return data;
    },
    enabled: !!employee?.id,
  });

  const today = format(new Date(), "yyyy-MM-dd");
  const todaySessions = sessions.filter((s) => s.started_at && isToday(parseISO(s.started_at)));
  const completedToday = todaySessions.filter((s) => s.status === "completed");
  const openTickets = todaySessions.filter((s) => s.status === "in_progress").length;
  const allClosed = todaySessions.length > 0 && openTickets === 0;

  const totalWorkMinutes = completedToday.reduce((sum, s) => {
    if (!s.started_at || !s.ended_at) return sum;
    return sum + (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000;
  }, 0);

  const totalTravelMinutes = completedToday.reduce((sum, s) => sum + ((s as any).travel_duration_minutes || 0), 0);
  const totalKm = completedToday.reduce((sum, s) => sum + ((s as any).travel_distance_km || (s as any).estimated_distance_km || 0), 0);

  // Monthly average
  const monthlyAvgInterventions = history.length > 0
    ? history.reduce((s, h) => s + (h.total_hours || 0), 0) / history.length
    : 0;

  const alreadyClosed = history.some((h) => h.work_date === today);

  const handleCloseDay = async () => {
    if (!employee?.id) return;
    setIsSaving(true);
    try {
      const totalHours = Math.round((totalWorkMinutes / 60) * 100) / 100;
      const summary = `Interventi: ${completedToday.length}, Lavoro: ${formatMin(totalWorkMinutes)}, Viaggio: ${formatMin(totalTravelMinutes)}, Km: ${totalKm.toFixed(1)}`;
      await upsertAttendance.mutateAsync({
        employee_id: employee.id,
        work_date: today,
        status: "presente",
        total_hours: totalHours,
        notes: summary,
      });
      toast({ title: "Giornata chiusa", description: "Riepilogo salvato con successo" });
    } catch {
      toast({ title: "Errore", description: "Impossibile salvare il riepilogo", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareEmail = () => {
    const subject = `Riepilogo ${format(new Date(), "d MMMM yyyy", { locale: it })}`;
    const body = `Interventi: ${completedToday.length}\nLavoro: ${formatMin(totalWorkMinutes)}\nViaggio: ${formatMin(totalTravelMinutes)}\nKm: ${totalKm.toFixed(1)}\n\nDettaglio:\n${completedToday.map(s => `- ${(s.ticket as any)?.subject || "Intervento"} (${(s.ticket as any)?.client?.company_name || ""})`).join("\n")}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  const formatMin = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const statusColors: Record<string, string> = {
    presente: "bg-green-500",
    assente: "bg-red-500",
    ferie: "bg-blue-500",
    malattia: "bg-orange-500",
    permesso: "bg-purple-500",
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <ClipboardCheck className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Riepilogo Giornata</h1>
          </div>
          <Button variant="ghost" size="icon" onClick={handleShareEmail}>
            <Mail className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Today's stats */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Oggi - {format(new Date(), "d MMMM yyyy", { locale: it })}</CardTitle>
                {allClosed && <Badge className="bg-green-500 text-white">Tutto chiuso ✓</Badge>}
              </div>
            </CardHeader>
            <CardContent>
              {sessionsLoading ? (
                <div className="space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="text-lg font-bold">{completedToday.length}</p>
                      <p className="text-xs text-muted-foreground">Interventi</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Clock className="h-5 w-5 text-blue-500" />
                    <div>
                      <p className="text-lg font-bold">{formatMin(totalWorkMinutes)}</p>
                      <p className="text-xs text-muted-foreground">Lavoro</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Navigation className="h-5 w-5 text-purple-500" />
                    <div>
                      <p className="text-lg font-bold">{formatMin(totalTravelMinutes)}</p>
                      <p className="text-xs text-muted-foreground">Viaggio</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Car className="h-5 w-5 text-orange-500" />
                    <div>
                      <p className="text-lg font-bold">{totalKm.toFixed(1)}</p>
                      <p className="text-xs text-muted-foreground">Km totali</p>
                    </div>
                  </div>
                </div>
              )}

              {openTickets > 0 && (
                <div className="flex items-center gap-2 mt-3 p-2 rounded-md bg-yellow-50 dark:bg-yellow-950/30 text-yellow-700 dark:text-yellow-400 text-sm">
                  <AlertCircle className="h-4 w-4" />
                  <span>{openTickets} intervento/i ancora in corso</span>
                </div>
              )}

              {/* Today's intervention list */}
              {completedToday.length > 0 && (
                <div className="mt-3 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><ListChecks className="h-3 w-3" /> Dettaglio interventi</p>
                  {completedToday.map(s => {
                    const dur = s.started_at && s.ended_at
                      ? Math.round((new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000)
                      : 0;
                    return (
                      <div key={s.id} className="flex items-center justify-between text-xs p-2 rounded bg-muted/30">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium truncate">{(s.ticket as any)?.subject || "Intervento"}</p>
                          <p className="text-muted-foreground">{(s.ticket as any)?.client?.company_name || ""}</p>
                        </div>
                        <span className="text-muted-foreground shrink-0">{formatMin(dur)}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Comparison vs monthly avg */}
              {monthlyAvgInterventions > 0 && (
                <div className="mt-3 text-xs text-muted-foreground text-center">
                  Media giornaliera mese: {monthlyAvgInterventions.toFixed(1)}h · Oggi: {formatMin(totalWorkMinutes)}
                </div>
              )}

              <Button
                className="w-full mt-4"
                onClick={handleCloseDay}
                disabled={isSaving || alreadyClosed || completedToday.length === 0}
              >
                {isSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ClipboardCheck className="h-4 w-4 mr-2" />}
                {alreadyClosed ? "Giornata già chiusa" : "Chiudi Giornata"}
              </Button>
            </CardContent>
          </Card>

          {/* History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Ultimi Riepiloghi</CardTitle>
            </CardHeader>
            <CardContent>
              {historyLoading ? (
                <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
              ) : history.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nessun riepilogo disponibile</p>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div>
                        <p className="text-sm font-medium">{format(parseISO(h.work_date), "EEEE d MMM", { locale: it })}</p>
                        {h.notes && <p className="text-xs text-muted-foreground line-clamp-1">{h.notes}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {h.total_hours != null && <span className="text-xs text-muted-foreground">{h.total_hours}h</span>}
                        <Badge className={statusColors[h.status || ""] || "bg-muted"}>{h.status || "N/A"}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
