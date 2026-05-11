import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Printer, Copy, FileScan, FileText, Loader2, Inbox } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";

interface DeviceJobLogProps {
  serialNumber: string | null;
  mpsDeviceId: string;
}

type JobType = "all" | "print" | "copy" | "scan" | "fax";

const jobTypeIcon = {
  print: Printer,
  copy: Copy,
  scan: FileScan,
  fax: FileText,
};

const jobTypeLabel = {
  print: "Stampa",
  copy: "Copia",
  scan: "Scansione",
  fax: "Fax",
};

export function DeviceJobLog({ serialNumber, mpsDeviceId }: DeviceJobLogProps) {
  const [filter, setFilter] = useState<JobType>("all");

  // Try to read from agent_raw_readings for job-related OIDs (best-effort)
  // Falls back to derived data from counter readings deltas
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["device-job-log", mpsDeviceId, serialNumber],
    queryFn: async () => {
      // Get last 30 days of readings to derive job activity
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data: readings } = await supabase
        .from("agent_readings_history")
        .select("reading_at, counter_mono, counter_color")
        .eq("mps_device_id", mpsDeviceId)
        .gte("reading_at", since)
        .order("reading_at", { ascending: true });

      if (!readings || readings.length < 2) return [];

      // Compute deltas as proxy job sessions
      const sessions: Array<{
        id: string;
        type: "print" | "copy" | "scan" | "fax";
        pages: number;
        color: boolean;
        timestamp: string;
        cost: number;
      }> = [];

      for (let i = 1; i < readings.length; i++) {
        const prev = readings[i - 1];
        const curr = readings[i];
        const monoDelta = (curr.counter_mono || 0) - (prev.counter_mono || 0);
        const colorDelta = (curr.counter_color || 0) - (prev.counter_color || 0);

        if (monoDelta > 0) {
          sessions.push({
            id: `mono-${curr.reading_at}`,
            type: "print",
            pages: monoDelta,
            color: false,
            timestamp: curr.reading_at,
            cost: monoDelta * 0.012,
          });
        }
        if (colorDelta > 0) {
          sessions.push({
            id: `color-${curr.reading_at}`,
            type: "print",
            pages: colorDelta,
            color: true,
            timestamp: curr.reading_at,
            cost: colorDelta * 0.08,
          });
        }
      }

      return sessions.reverse().slice(0, 50);
    },
  });

  const filtered = filter === "all" ? jobs : jobs.filter((j) => j.type === filter);
  const totalPages = filtered.reduce((s, j) => s + j.pages, 0);
  const totalCost = filtered.reduce((s, j) => s + j.cost, 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Job Log Dispositivo
          </CardTitle>
          <div className="flex gap-1">
            {(["all", "print", "copy", "scan", "fax"] as const).map((t) => (
              <Button
                key={t}
                variant={filter === t ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(t)}
                className="h-7 text-xs"
              >
                {t === "all" ? "Tutti" : jobTypeLabel[t]}
              </Button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Inbox className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nessun job rilevato negli ultimi 30 giorni</p>
            <p className="text-xs mt-1">I dati job vengono derivati dai delta dei contatori SNMP</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-muted/40 rounded-lg">
              <div>
                <div className="text-xs text-muted-foreground">Pagine totali ({filter === "all" ? "tutti" : jobTypeLabel[filter as keyof typeof jobTypeLabel]})</div>
                <div className="text-2xl font-bold">{totalPages.toLocaleString("it-IT")}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Costo stimato</div>
                <div className="text-2xl font-bold text-primary">€ {totalCost.toFixed(2)}</div>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-1.5">
              {filtered.map((job) => {
                const Icon = jobTypeIcon[job.type];
                return (
                  <div
                    key={job.id}
                    className="flex items-center justify-between p-2 rounded-md border border-border hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`p-1.5 rounded-md ${job.color ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" : "bg-muted text-muted-foreground"}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {jobTypeLabel[job.type]} {job.color ? "Colore" : "B/N"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {format(new Date(job.timestamp), "dd MMM yyyy HH:mm", { locale: it })}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono">{job.pages} pag.</div>
                      <div className="text-xs text-muted-foreground">€ {job.cost.toFixed(2)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-3 italic">
              💡 I job sono derivati dai delta SNMP. Per dettagli per-utente serve abilitare il log job sulla stampante.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
