import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, TrendingDown, TrendingUp, ArrowRight, CheckCircle2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface InterventionImpactSnapshotProps {
  machineId: string | null;
  mpsDeviceId: string;
}

interface SnapshotMetrics {
  errorCount: number;
  alertCount: number;
  avgTonerLevel: number | null;
  readingCount: number;
}

interface InterventionData {
  ticketId: string;
  ticketNumber: string | null;
  subject: string | null;
  closedAt: string;
  before: SnapshotMetrics;
  after: SnapshotMetrics;
}

async function getSnapshot(mpsDeviceId: string, fromIso: string, toIso: string): Promise<SnapshotMetrics> {
  const [readingsRes, alertsRes] = await Promise.all([
    supabase
      .from("agent_readings_history")
      .select("device_status,toner_black,toner_cyan,toner_magenta,toner_yellow")
      .eq("mps_device_id", mpsDeviceId)
      .gte("reading_at", fromIso)
      .lte("reading_at", toIso)
      .limit(500),
    supabase
      .from("agent_alerts")
      .select("severity")
      .eq("mps_device_id", mpsDeviceId)
      .gte("created_at", fromIso)
      .lte("created_at", toIso),
  ]);

  const readings = readingsRes.data || [];
  const alerts = alertsRes.data || [];
  const errorCount = readings.filter((r) => r.device_status && !["ok", "online", "ready", "idle"].includes(r.device_status.toLowerCase())).length;

  const tonerVals: number[] = [];
  readings.forEach((r) => {
    [r.toner_black, r.toner_cyan, r.toner_magenta, r.toner_yellow].forEach((v) => {
      if (v != null) tonerVals.push(v);
    });
  });
  const avgTonerLevel = tonerVals.length ? tonerVals.reduce((a, b) => a + b, 0) / tonerVals.length : null;

  return {
    errorCount,
    alertCount: alerts.length,
    avgTonerLevel,
    readingCount: readings.length,
  };
}

function MetricRow({ label, before, after, invert = false, suffix = "" }: { label: string; before: number | null; after: number | null; invert?: boolean; suffix?: string }) {
  if (before == null && after == null) return null;
  const fmt = (v: number | null) => v == null ? "—" : `${Math.round(v)}${suffix}`;
  const improved = before != null && after != null && (invert ? after < before : after > before);
  const worsened = before != null && after != null && (invert ? after > before : after < before);
  return (
    <div className="flex items-center justify-between text-sm py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs">{fmt(before)}</span>
        <ArrowRight className="h-3 w-3 text-muted-foreground" />
        <span className={`font-mono text-xs font-bold ${improved ? "text-success" : worsened ? "text-destructive" : ""}`}>
          {fmt(after)}
        </span>
        {improved && <TrendingDown className="h-3 w-3 text-success" />}
        {worsened && <TrendingUp className="h-3 w-3 text-destructive" />}
      </div>
    </div>
  );
}

export function InterventionImpactSnapshot({ machineId, mpsDeviceId }: InterventionImpactSnapshotProps) {
  const { data: interventions, isLoading } = useQuery({
    queryKey: ["intervention-impact", machineId, mpsDeviceId],
    queryFn: async (): Promise<InterventionData[]> => {
      if (!machineId) return [];
      const { data: tickets } = await supabase
        .from("tickets")
        .select("id,ticket_number,subject,closed_at")
        .eq("machine_id", machineId)
        .eq("status", "chiuso")
        .not("closed_at", "is", null)
        .order("closed_at", { ascending: false })
        .limit(3);

      if (!tickets || tickets.length === 0) return [];

      const results = await Promise.all(
        tickets.map(async (t) => {
          const closed = new Date(t.closed_at as string);
          const beforeFrom = new Date(closed.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
          const beforeTo = closed.toISOString();
          const afterFrom = closed.toISOString();
          const afterTo = new Date(closed.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
          const [before, after] = await Promise.all([
            getSnapshot(mpsDeviceId, beforeFrom, beforeTo),
            getSnapshot(mpsDeviceId, afterFrom, afterTo),
          ]);
          return {
            ticketId: t.id,
            ticketNumber: t.ticket_number,
            subject: t.subject,
            closedAt: t.closed_at as string,
            before,
            after,
          };
        })
      );

      // Filter out interventions with no data on either side
      return results.filter((r) => r.before.readingCount > 0 || r.after.readingCount > 0);
    },
    enabled: !!machineId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Wrench className="h-4 w-4" />Impatto interventi</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-24 w-full" /></CardContent>
      </Card>
    );
  }

  if (!interventions || interventions.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Wrench className="h-4 w-4" />Impatto interventi</CardTitle></CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">Nessun ticket chiuso recente con dati telemetria pre/post.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2"><Wrench className="h-4 w-4" />Impatto interventi (prima → dopo, ±14gg)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {interventions.map((iv) => (
          <div key={iv.ticketId} className="border rounded-md p-3 bg-muted/30">
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] gap-1"><CheckCircle2 className="h-3 w-3" />{iv.ticketNumber || "—"}</Badge>
                  <span className="text-xs text-muted-foreground">{format(new Date(iv.closedAt), "dd MMM yyyy", { locale: it })}</span>
                </div>
                {iv.subject && <p className="text-xs mt-1 truncate">{iv.subject}</p>}
              </div>
            </div>
            <div className="space-y-0 divide-y divide-border/50">
              <MetricRow label="Errori device" before={iv.before.errorCount} after={iv.after.errorCount} invert />
              <MetricRow label="Alert generati" before={iv.before.alertCount} after={iv.after.alertCount} invert />
              <MetricRow label="Toner medio" before={iv.before.avgTonerLevel} after={iv.after.avgTonerLevel} suffix="%" />
              <MetricRow label="Letture acquisite" before={iv.before.readingCount} after={iv.after.readingCount} />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
