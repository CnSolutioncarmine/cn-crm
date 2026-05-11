import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Download, Pause, Play, Trash2, Search } from "lucide-react";
import { toast } from "sonner";

interface Props {
  agentInstanceId: string;
}

interface LogEntry {
  id: string;
  log_level: string;
  message: string;
  context: any;
  logged_at: string;
}

const LEVEL_COLORS: Record<string, string> = {
  debug: "bg-muted text-muted-foreground",
  info: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  warn: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  error: "bg-red-500/15 text-red-700 dark:text-red-400",
};

export function AgentLiveLogs({ agentInstanceId }: Props) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const containerRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (!agentInstanceId) return;
    void loadInitial();

    const channel = supabase
      .channel(`logs_${agentInstanceId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "agent_log_stream",
          filter: `agent_instance_id=eq.${agentInstanceId}`,
        },
        (payload) => {
          if (pausedRef.current) return;
          setLogs((prev) => [payload.new as LogEntry, ...prev].slice(0, 1000));
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [agentInstanceId]);

  async function loadInitial() {
    const { data, error } = await supabase
      .from("agent_log_stream")
      .select("*")
      .eq("agent_instance_id", agentInstanceId)
      .order("logged_at", { ascending: false })
      .limit(200);
    if (!error && data) setLogs(data as LogEntry[]);
  }

  function exportLogs() {
    const text = logs
      .slice()
      .reverse()
      .map((l) => `[${l.logged_at}] [${l.log_level.toUpperCase()}] ${l.message}`)
      .join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `agent-logs-${new Date().toISOString().slice(0, 19)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function startStreaming() {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.functions.invoke("agent-remote-commands/enqueue", {
        body: {
          agent_instance_id: agentInstanceId,
          command_type: "tail_logs",
          payload: { duration_sec: 300 },
          requested_by: userData?.user?.id,
        },
      });
      if (error) throw error;
      toast.success("Streaming log avviato (5 min)");
    } catch (e: any) {
      toast.error(`Errore: ${e.message}`);
    }
  }

  const filtered = logs.filter((l) => {
    if (levelFilter !== "all" && l.log_level !== levelFilter) return false;
    if (filter && !l.message.toLowerCase().includes(filter.toLowerCase())) return false;
    return true;
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">
          Log live agent
          <Badge variant="secondary" className="ml-2">
            {filtered.length}
          </Badge>
        </CardTitle>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={startStreaming}>
            <Play className="h-4 w-4 mr-1" /> Avvia streaming (5 min)
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPaused(!paused)}>
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLogs([])}>
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="ghost" onClick={exportLogs} disabled={logs.length === 0}>
            <Download className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Filtra log..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="pl-8"
            />
          </div>
          <Select value={levelFilter} onValueChange={setLevelFilter}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti</SelectItem>
              <SelectItem value="debug">Debug</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warn">Warn</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div
          ref={containerRef}
          className="font-mono text-xs space-y-0.5 max-h-96 overflow-y-auto bg-muted/30 rounded p-2"
        >
          {filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              Nessun log. Avvia streaming per ricevere log live (richiede agent v4.4.0+).
            </p>
          ) : (
            filtered.map((l) => (
              <div key={l.id} className="flex gap-2 hover:bg-muted/50 px-1 rounded">
                <span className="text-muted-foreground shrink-0">
                  {new Date(l.logged_at).toLocaleTimeString("it-IT")}
                </span>
                <span
                  className={`shrink-0 px-1 rounded ${LEVEL_COLORS[l.log_level] || LEVEL_COLORS.info}`}
                >
                  {l.log_level.toUpperCase()}
                </span>
                <span className="break-all">{l.message}</span>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
