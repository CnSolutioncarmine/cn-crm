import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Wifi, WifiOff, RefreshCw, Database, Trash2, Loader2, PlayCircle, CheckCircle2, XCircle } from "lucide-react";
import { useOffline } from "@/hooks/useOffline";
import { syncOfflineMutations } from "@/lib/offlineSync";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { getBufferedEvents, clearBufferedEvents, flushBufferedEvents } from "@/lib/tecnicoTelemetry";
import { runOfflineSmokeTest, type SmokeTestResult } from "@/lib/offlineSmokeTest";
import { cn } from "@/lib/utils";

interface RecentEvent {
  id: string;
  event_name: string;
  event_category: string;
  is_online: boolean | null;
  created_at: string;
}

export function TecnicoDiagnosticsPanel() {
  const { isOnline, pendingCount, isSyncing, refreshPendingCount } = useOffline();
  const { data: employee } = useCurrentEmployee();
  const [recent, setRecent] = useState<RecentEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [bufferedCount, setBufferedCount] = useState(0);
  const [flushing, setFlushing] = useState(false);
  const [smokeRunning, setSmokeRunning] = useState(false);
  const [smokeResult, setSmokeResult] = useState<SmokeTestResult | null>(null);

  const loadRecent = async () => {
    if (!employee?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("tecnico_app_events")
        .select("id, event_name, event_category, is_online, created_at")
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (!error && data) setRecent(data as RecentEvent[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecent();
    setBufferedCount(getBufferedEvents().length);
  }, [employee?.id]);

  const handleManualSync = async () => {
    const { synced, failed } = await syncOfflineMutations();
    await refreshPendingCount();
    if (synced > 0) toast.success(`${synced} operazioni sincronizzate`);
    if (failed > 0) toast.error(`${failed} fallite`);
    if (synced === 0 && failed === 0) toast.info("Niente da sincronizzare");
  };

  const handleFlushBuffer = async () => {
    setFlushing(true);
    try {
      const { flushed } = await flushBufferedEvents();
      setBufferedCount(getBufferedEvents().length);
      if (flushed > 0) {
        toast.success(`${flushed} eventi inviati`);
        loadRecent();
      } else {
        toast.info("Nessun evento da inviare");
      }
    } finally {
      setFlushing(false);
    }
  };

  const handleClearBuffer = () => {
    clearBufferedEvents();
    setBufferedCount(0);
    toast.success("Buffer locale svuotato");
  };

  const handleRunSmokeTest = async () => {
    setSmokeRunning(true);
    setSmokeResult(null);
    try {
      const result = await runOfflineSmokeTest();
      setSmokeResult(result);
      if (result.ok) {
        toast.success(`Smoke test OK in ${result.totalMs}ms`);
      } else {
        toast.error("Smoke test: alcune verifiche non superate");
      }
    } finally {
      setSmokeRunning(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          Diagnostica
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Stato connessione, sync e ultimi eventi registrati
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Status grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border p-2.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              Connessione
            </div>
            <Badge variant={isOnline ? "default" : "destructive"} className="text-[10px]">
              {isOnline ? "Online" : "Offline"}
            </Badge>
          </div>
          <div className="rounded-lg border p-2.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Database className="h-3 w-3" />
              Coda offline
            </div>
            <Badge variant={pendingCount > 0 ? "secondary" : "outline"} className="text-[10px]">
              {pendingCount} in attesa
            </Badge>
          </div>
        </div>

        {/* Sync action */}
        <Button
          onClick={handleManualSync}
          disabled={!isOnline || isSyncing || pendingCount === 0}
          variant="outline"
          size="sm"
          className="w-full"
        >
          {isSyncing ? (
            <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 mr-2" />
          )}
          Sincronizza ora
        </Button>

        {/* Smoke test */}
        <div className="space-y-2">
          <Button
            onClick={handleRunSmokeTest}
            disabled={smokeRunning}
            variant="outline"
            size="sm"
            className="w-full"
          >
            {smokeRunning ? (
              <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
            ) : (
              <PlayCircle className="h-3.5 w-3.5 mr-2" />
            )}
            Esegui test offline
          </Button>
          {smokeResult && (
            <div className="rounded-lg border p-2 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span>{smokeResult.ok ? "✅ Tutti i test passati" : "⚠ Alcuni test falliti"}</span>
                <span className="text-muted-foreground">{smokeResult.totalMs}ms</span>
              </div>
              <div className="space-y-0.5">
                {smokeResult.steps.map((s, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[10px]">
                    {s.status === "pass" ? (
                      <CheckCircle2 className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                    ) : s.status === "fail" ? (
                      <XCircle className="h-3 w-3 text-destructive shrink-0 mt-0.5" />
                    ) : (
                      <span className="h-3 w-3 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <span className={cn(s.status === "fail" && "text-destructive")}>{s.name}</span>
                      {s.detail && (
                        <span className="text-muted-foreground"> — {s.detail}</span>
                      )}
                    </div>
                    <span className="text-muted-foreground shrink-0">{s.durationMs}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Telemetry buffer */}
        {bufferedCount > 0 && (
          <div className="rounded-lg border border-dashed p-2.5 space-y-2">
            <p className="text-xs">
              <span className="font-medium">{bufferedCount}</span> eventi salvati localmente (in attesa di invio)
            </p>
            <div className="flex gap-2">
              <Button
                onClick={handleFlushBuffer}
                disabled={flushing || !isOnline}
                variant="outline"
                size="sm"
                className="flex-1 h-8 text-xs"
              >
                {flushing ? <Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> : <RefreshCw className="h-3 w-3 mr-1.5" />}
                Invia
              </Button>
              <Button
                onClick={handleClearBuffer}
                variant="ghost"
                size="sm"
                className="h-8 text-xs"
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        )}

        {/* Recent events */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium">Ultimi eventi</p>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[10px]"
              onClick={loadRecent}
              disabled={loading}
            >
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : "Aggiorna"}
            </Button>
          </div>
          {recent.length === 0 ? (
            <p className="text-[11px] text-muted-foreground text-center py-3">
              Nessun evento registrato
            </p>
          ) : (
            <div className="space-y-1 max-h-64 overflow-y-auto">
              {recent.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-2 text-[11px] px-2 py-1.5 rounded bg-muted/40"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{e.event_name}</p>
                    <p className="text-muted-foreground text-[10px]">
                      {e.event_category} · {format(new Date(e.created_at), "dd/MM HH:mm", { locale: it })}
                    </p>
                  </div>
                  {e.is_online === false && (
                    <WifiOff className="h-3 w-3 text-muted-foreground shrink-0" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}