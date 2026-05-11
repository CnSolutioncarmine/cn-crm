import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, History, Search, Download, Clock, Navigation, CheckCircle, FileSignature, Filter, BarChart3 } from "lucide-react";
import { useInterventionSessions } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format, subDays, subMonths, isAfter, isBefore, startOfDay, endOfDay, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

interface TecnicoAdvancedHistoryProps {
  onBack: () => void;
}

type PeriodFilter = "today" | "week" | "month" | "quarter" | "all";

export function TecnicoAdvancedHistory({ onBack }: TecnicoAdvancedHistoryProps) {
  const { data: employee } = useCurrentEmployee();
  const { data: sessions = [], isLoading } = useInterventionSessions(employee?.id);

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState<PeriodFilter>("month");
  const [sortBy, setSortBy] = useState<"date" | "duration" | "distance">("date");

  const completedSessions = useMemo(() => sessions.filter(s => s.status === "completed"), [sessions]);

  const filtered = useMemo(() => {
    const now = new Date();
    let startDate: Date | null = null;
    switch (period) {
      case "today": startDate = startOfDay(now); break;
      case "week": startDate = subDays(now, 7); break;
      case "month": startDate = subMonths(now, 1); break;
      case "quarter": startDate = subMonths(now, 3); break;
    }

    let result = completedSessions.filter(s => {
      if (startDate && isBefore(parseISO(s.started_at), startDate)) return false;
      if (search) {
        const q = search.toLowerCase();
        const clientName = s.ticket?.client?.company_name?.toLowerCase() || "";
        const subject = s.ticket?.subject?.toLowerCase() || "";
        if (!clientName.includes(q) && !subject.includes(q)) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === "duration") {
        const durA = a.ended_at ? new Date(a.ended_at).getTime() - new Date(a.started_at).getTime() : 0;
        const durB = b.ended_at ? new Date(b.ended_at).getTime() - new Date(b.started_at).getTime() : 0;
        return durB - durA;
      }
      if (sortBy === "distance") {
        return (b.actual_distance_km || b.estimated_distance_km || 0) - (a.actual_distance_km || a.estimated_distance_km || 0);
      }
      return new Date(b.started_at).getTime() - new Date(a.started_at).getTime();
    });

    return result;
  }, [completedSessions, period, search, sortBy]);

  const stats = useMemo(() => {
    const totalHours = filtered.reduce((sum, s) => {
      if (!s.ended_at) return sum;
      return sum + (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 3600000;
    }, 0);
    const totalKm = filtered.reduce((sum, s) => sum + (s.actual_distance_km || s.estimated_distance_km || 0), 0);
    const avgDuration = filtered.length > 0 ? (totalHours * 60) / filtered.length : 0;
    return { count: filtered.length, totalHours, totalKm, avgDuration };
  }, [filtered]);

  const handleExport = () => {
    try {
      const rows = filtered.map(s => ({
        Data: format(parseISO(s.started_at), "dd/MM/yyyy"),
        Ora: format(parseISO(s.started_at), "HH:mm"),
        Cliente: s.ticket?.client?.company_name || "",
        Oggetto: s.ticket?.subject || "",
        Durata: s.ended_at ? Math.round((new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000) + " min" : "",
        Km: (s.actual_distance_km || s.estimated_distance_km || 0).toFixed(1),
        Firma: s.customer_signature ? "Sì" : "No",
      }));
      const csv = [Object.keys(rows[0] || {}).join(";"), ...rows.map(r => Object.values(r).join(";"))].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `storico_interventi_${format(new Date(), "yyyy-MM-dd")}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export completato");
    } catch {
      toast.error("Errore durante l'export");
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={onBack}><ArrowLeft className="h-5 w-5" /></Button>
            <History className="h-5 w-5 text-primary" />
            <h1 className="font-semibold">Storico Avanzato</h1>
          </div>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={filtered.length === 0}>
            <Download className="h-4 w-4 mr-1" /> CSV
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-3 border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Cerca cliente o oggetto..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex gap-2">
          <Select value={period} onValueChange={v => setPeriod(v as PeriodFilter)}>
            <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Oggi</SelectItem>
              <SelectItem value="week">Settimana</SelectItem>
              <SelectItem value="month">Mese</SelectItem>
              <SelectItem value="quarter">Trimestre</SelectItem>
              <SelectItem value="all">Tutto</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={v => setSortBy(v as any)}>
            <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Data</SelectItem>
              <SelectItem value="duration">Durata</SelectItem>
              <SelectItem value="distance">Distanza</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 p-4 border-b border-border">
        <div className="text-center">
          <p className="text-lg font-bold">{stats.count}</p>
          <p className="text-[10px] text-muted-foreground">Interventi</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold">{stats.totalHours.toFixed(1)}</p>
          <p className="text-[10px] text-muted-foreground">Ore tot.</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold">{Math.round(stats.totalKm)}</p>
          <p className="text-[10px] text-muted-foreground">Km tot.</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-bold">{Math.round(stats.avgDuration)}'</p>
          <p className="text-[10px] text-muted-foreground">Media</p>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-2">
          {isLoading ? (
            [1, 2, 3].map(i => <Skeleton key={i} className="h-20" />)
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <History className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>Nessun intervento trovato</p>
            </div>
          ) : (
            filtered.map(s => {
              const duration = s.ended_at ? Math.round((new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000) : 0;
              const km = s.actual_distance_km || s.estimated_distance_km || 0;
              return (
                <Card key={s.id}>
                  <CardContent className="py-3 px-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                          <span className="text-sm font-medium truncate">{s.ticket?.subject || "Intervento"}</span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{s.ticket?.client?.company_name}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                          <span>{format(parseISO(s.started_at), "dd MMM HH:mm", { locale: it })}</span>
                          <span className="flex items-center gap-0.5"><Clock className="h-3 w-3" />{duration}min</span>
                          {km > 0 && <span className="flex items-center gap-0.5"><Navigation className="h-3 w-3" />{km.toFixed(1)}km</span>}
                        </div>
                      </div>
                      {s.customer_signature && <FileSignature className="h-4 w-4 text-green-500 shrink-0" />}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
