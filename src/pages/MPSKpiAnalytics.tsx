import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Activity, Clock, Target, TrendingUp, Zap, BarChart3, Shield, Wifi
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, AreaChart, Area
} from "recharts";

export default function MPSKpiAnalytics() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  const { data: agents = [] } = useQuery({
    queryKey: ["mps-kpi-agents", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_instances").select("id, hostname, status, last_heartbeat, agent_version, created_at")
        .eq("company_id", companyId);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: heartbeats = [] } = useQuery({
    queryKey: ["mps-kpi-heartbeats", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_heartbeats_history").select("recorded_at, agent_instance_id, status")
        .eq("company_id", companyId).order("recorded_at", { ascending: false }).limit(500);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: scans = [] } = useQuery({
    queryKey: ["mps-kpi-scans", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_scan_sessions")
        .select("started_at, status, duration_ms, printers_found, ips_attempted, scan_mode, agent_instance_id")
        .eq("company_id", companyId).order("started_at", { ascending: false }).limit(500);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["mps-kpi-alerts", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("agent_alerts").select("created_at, severity, alert_type, resolved_at")
        .eq("company_id", companyId).order("created_at", { ascending: false }).limit(500);
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: devices = [] } = useQuery({
    queryKey: ["mps-kpi-devices", companyId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache")
        .select("mps_device_id, matching_confidence, identification_source")
        .eq("company_id", companyId);
      return data || [];
    },
    enabled: !!companyId,
  });

  // KPI calculations
  const totalScans = scans.length;
  const successScans = scans.filter((s: any) => s.status === "completed").length;
  const scanSuccessRate = totalScans > 0 ? ((successScans / totalScans) * 100).toFixed(1) : "—";
  const avgScanDuration = scans.filter((s: any) => s.duration_ms).length > 0
    ? (scans.filter((s: any) => s.duration_ms).reduce((sum: number, s: any) => sum + s.duration_ms, 0) / scans.filter((s: any) => s.duration_ms).length / 1000).toFixed(1)
    : "—";
  const avgPrintersPerScan = totalScans > 0
    ? (scans.reduce((sum: number, s: any) => sum + (s.printers_found || 0), 0) / totalScans).toFixed(1)
    : "—";
  const avgConfidence = devices.filter((d: any) => d.matching_confidence != null).length > 0
    ? (devices.filter((d: any) => d.matching_confidence != null).reduce((sum: number, d: any) => sum + d.matching_confidence, 0) / devices.filter((d: any) => d.matching_confidence != null).length).toFixed(0)
    : "—";

  // Agent uptime (% of heartbeats in last 24h)
  const last24h = heartbeats.filter((h: any) => Date.now() - new Date(h.recorded_at).getTime() < 24 * 60 * 60 * 1000);
  const expectedHeartbeats = agents.length * 288; // every 5min = 288/day
  const uptimePercent = expectedHeartbeats > 0 ? Math.min(100, (last24h.length / expectedHeartbeats * 100)).toFixed(1) : "—";

  // Daily scan trend
  const dailyScanData = useMemo(() => {
    const days: Record<string, { date: string; scans: number; printers: number; avgDuration: number; durations: number[] }> = {};
    for (const s of scans) {
      const day = new Date(s.started_at).toISOString().slice(0, 10);
      if (!days[day]) days[day] = { date: day, scans: 0, printers: 0, avgDuration: 0, durations: [] };
      days[day].scans++;
      days[day].printers += s.printers_found || 0;
      if (s.duration_ms) days[day].durations.push(s.duration_ms / 1000);
    }
    return Object.values(days).map(d => ({
      ...d,
      avgDuration: d.durations.length > 0 ? +(d.durations.reduce((a, b) => a + b, 0) / d.durations.length).toFixed(1) : 0,
    })).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  }, [scans]);

  // Alert distribution
  const alertByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of alerts) {
      counts[a.alert_type] = (counts[a.alert_type] || 0) + 1;
    }
    return Object.entries(counts).map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [alerts]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">KPI & Analytics MPS</h1>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="pt-4 text-center">
            <Wifi className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Uptime 24h</p>
            <p className="text-xl font-bold">{uptimePercent}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <Target className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Scan Success</p>
            <p className="text-xl font-bold">{scanSuccessRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <BarChart3 className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Device/Scan</p>
            <p className="text-xl font-bold">{avgPrintersPerScan}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <Clock className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Durata Media</p>
            <p className="text-xl font-bold">{avgScanDuration}s</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <Shield className="h-5 w-5 mx-auto text-primary mb-1" />
            <p className="text-xs text-muted-foreground">Match Quality</p>
            <p className="text-xl font-bold">{avgConfidence}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <Zap className="h-5 w-5 mx-auto text-warning mb-1" />
            <p className="text-xs text-muted-foreground">Alert Totali</p>
            <p className="text-xl font-bold">{alerts.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Scansioni (14 giorni)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={dailyScanData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="scans" fill="hsl(var(--primary) / 0.2)" stroke="hsl(var(--primary))" name="Scansioni" />
                <Area type="monotone" dataKey="printers" fill="hsl(var(--accent) / 0.2)" stroke="hsl(var(--accent-foreground))" name="Stampanti" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Distribuzione Alert</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={alertByType} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="type" type="category" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Durata Media Scansione (14 giorni)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={dailyScanData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis unit="s" />
              <Tooltip />
              <Line type="monotone" dataKey="avgDuration" stroke="hsl(var(--primary))" name="Durata (s)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
