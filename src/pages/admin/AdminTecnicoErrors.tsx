import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, RefreshCw, Search, Smartphone, TrendingUp, Users } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface ErrorEvent {
  id: string;
  employee_id: string | null;
  user_id: string | null;
  event_name: string;
  event_category: string;
  metadata: Record<string, unknown> | null;
  is_online: boolean | null;
  app_version: string | null;
  user_agent: string | null;
  created_at: string;
}

interface EmployeeRef { id: string; first_name: string | null; last_name: string | null; }

export default function AdminTecnicoErrors() {
  const [events, setEvents] = useState<ErrorEvent[]>([]);
  const [employees, setEmployees] = useState<Record<string, EmployeeRef>>({});
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState("7");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const since = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("tecnico_app_events")
        .select("*")
        .eq("event_category", "error")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(500);
      if (!error && data) {
        setEvents(data as any);
        const empIds = Array.from(new Set((data as ErrorEvent[]).map(e => e.employee_id).filter(Boolean))) as string[];
        if (empIds.length > 0) {
          const { data: emps } = await supabase
            .from("employees").select("id, first_name, last_name").in("id", empIds);
          const map: Record<string, EmployeeRef> = {};
          (emps ?? []).forEach((e: any) => { map[e.id] = e; });
          setEmployees(map);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [days]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (employeeFilter !== "all" && e.employee_id !== employeeFilter) return false;
      if (search) {
        const txt = JSON.stringify(e.metadata ?? {}).toLowerCase() + " " + e.event_name.toLowerCase();
        if (!txt.includes(search.toLowerCase())) return false;
      }
      return true;
    });
  }, [events, employeeFilter, search]);

  const stats = useMemo(() => {
    const byEmployee: Record<string, number> = {};
    const byVersion: Record<string, number> = {};
    let offlineCount = 0;
    events.forEach((e) => {
      if (e.employee_id) byEmployee[e.employee_id] = (byEmployee[e.employee_id] ?? 0) + 1;
      if (e.app_version) byVersion[e.app_version] = (byVersion[e.app_version] ?? 0) + 1;
      if (e.is_online === false) offlineCount++;
    });
    const topEmployees = Object.entries(byEmployee).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return {
      total: events.length,
      uniqueTechnicians: Object.keys(byEmployee).length,
      offlineErrors: offlineCount,
      versions: Object.keys(byVersion).length,
      topEmployees,
    };
  }, [events]);

  const empName = (id: string | null) => {
    if (!id) return "—";
    const e = employees[id];
    if (!e) return id.slice(0, 8);
    return `${e.first_name ?? ""} ${e.last_name ?? ""}`.trim() || id.slice(0, 8);
  };

  const errorMessage = (e: ErrorEvent): string => {
    const m = e.metadata as any;
    return (m?.message ?? m?.reason ?? JSON.stringify(m ?? {}).slice(0, 120)) as string;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-destructive" />
            Errori App Tecnico
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitora gli errori in produzione raccolti dai dispositivi dei tecnici sul campo.
          </p>
        </div>
        <Button onClick={load} disabled={loading} variant="outline" size="sm">
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Aggiorna
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Totale errori
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Users className="h-4 w-4" /> Tecnici impattati
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats.uniqueTechnicians}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Smartphone className="h-4 w-4" /> Versioni attive
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats.versions}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4" /> In offline
            </CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{stats.offlineErrors}</div></CardContent>
        </Card>
      </div>

      {stats.topEmployees.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Top 5 tecnici per numero di errori</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.topEmployees.map(([id, count]) => (
                <div key={id} className="flex items-center justify-between text-sm">
                  <button onClick={() => setEmployeeFilter(id)} className="hover:underline text-left">{empName(id)}</button>
                  <Badge variant={count > 10 ? "destructive" : "secondary"}>{count} errori</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-base mr-auto">Eventi recenti ({filtered.length})</CardTitle>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input className="pl-8 h-9 w-56" placeholder="Cerca testo errore..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
              <SelectTrigger className="w-48 h-9"><SelectValue placeholder="Tutti i tecnici" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i tecnici</SelectItem>
                {Object.values(employees).map((e) => (
                  <SelectItem key={e.id} value={e.id}>{`${e.first_name ?? ""} ${e.last_name ?? ""}`.trim()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Ultime 24h</SelectItem>
                <SelectItem value="7">Ultimi 7 giorni</SelectItem>
                <SelectItem value="30">Ultimi 30 giorni</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <Alert>
              <AlertDescription>Nessun errore registrato nel periodo selezionato. 🎉</AlertDescription>
            </Alert>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Tecnico</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Messaggio</TableHead>
                    <TableHead>Versione</TableHead>
                    <TableHead>Stato</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TooltipProvider>
                    {filtered.slice(0, 100).map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {format(new Date(e.created_at), "dd/MM HH:mm", { locale: it })}
                        </TableCell>
                        <TableCell className="text-sm">{empName(e.employee_id)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{e.event_name}</Badge>
                        </TableCell>
                        <TableCell className="max-w-md">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate block text-xs text-muted-foreground cursor-help">
                                {errorMessage(e)}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-md break-all">
                              <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(e.metadata, null, 2)}</pre>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{e.app_version ?? "—"}</TableCell>
                        <TableCell>
                          {e.is_online === false ? (
                            <Badge variant="secondary" className="text-xs">Offline</Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs">Online</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TooltipProvider>
                </TableBody>
              </Table>
              {filtered.length > 100 && (
                <p className="text-xs text-muted-foreground mt-3 text-center">
                  Mostrati primi 100 di {filtered.length}. Restringi i filtri per vedere il resto.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
