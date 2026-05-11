import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

interface HealthBreakdown {
  uptime_pct: number;
  scan_success_rate_pct: number;
  snmp_health_pct: number;
  http_health_pct: number;
  freshness_pct: number;
  heartbeats_received: number;
  heartbeats_expected: number;
  scans_total: number;
  scans_completed: number;
  avg_snmp_timeouts: number;
  avg_http_errors: number;
  last_heartbeat_minutes_ago: number | null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const url = new URL(req.url);
    const agentId = url.searchParams.get("agent_id");
    const companyId = url.searchParams.get("company_id");

    if (!agentId && !companyId) {
      return json({ error: "agent_id or company_id required" }, 400);
    }

    const agentsQuery = admin
      .from("agent_instances")
      .select("id, hostname, last_heartbeat, scan_interval_minutes, company_id, status");

    if (agentId) agentsQuery.eq("id", agentId);
    else if (companyId) agentsQuery.eq("company_id", companyId);

    const { data: agents, error: agentsErr } = await agentsQuery;
    if (agentsErr) throw agentsErr;
    if (!agents || agents.length === 0) return json({ scores: [] });

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const scores = await Promise.all(agents.map(async (agent) => {
      // Heartbeats in last 24h
      const { count: hbCount } = await admin
        .from("agent_heartbeats_history")
        .select("id", { count: "exact", head: true })
        .eq("agent_instance_id", agent.id)
        .gte("recorded_at", since24h);

      const intervalMin = Math.max(agent.scan_interval_minutes || 60, 5);
      // Heartbeats are typically every ~5min regardless of scan interval; expected ~288/day (every 5min)
      // Use scan_interval as proxy: expected = 1440 / interval_min
      const expectedHb = Math.max(Math.floor(1440 / intervalMin), 12);
      const uptimePct = Math.min(100, Math.round(((hbCount || 0) / expectedHb) * 100));

      // Scans in last 7d
      const { data: scans } = await admin
        .from("agent_scan_sessions")
        .select("status, snmp_timeouts, http_errors, ips_attempted, ips_responded")
        .eq("agent_instance_id", agent.id)
        .gte("started_at", since7d);

      const scansTotal = scans?.length || 0;
      const scansCompleted = scans?.filter((s) => s.status === "completed").length || 0;
      const scanSuccessPct = scansTotal === 0 ? 100 : Math.round((scansCompleted / scansTotal) * 100);

      const avgTimeouts = scansTotal > 0
        ? (scans!.reduce((sum, s) => sum + (s.snmp_timeouts || 0), 0) / scansTotal)
        : 0;
      const avgHttpErrors = scansTotal > 0
        ? (scans!.reduce((sum, s) => sum + (s.http_errors || 0), 0) / scansTotal)
        : 0;
      const totalAttempted = scans?.reduce((s, x) => s + (x.ips_attempted || 0), 0) || 0;

      // SNMP health: % of IPs that didn't timeout (capped)
      const timeoutRatio = totalAttempted > 0
        ? Math.min(1, (avgTimeouts * scansTotal) / totalAttempted)
        : 0;
      const snmpHealthPct = Math.round((1 - timeoutRatio) * 100);

      // HTTP health: penalize 5% per avg http error, capped
      const httpHealthPct = Math.max(0, Math.round(100 - avgHttpErrors * 5));

      // Freshness: minutes since last heartbeat
      const lastHbMinutes = agent.last_heartbeat
        ? Math.round((Date.now() - new Date(agent.last_heartbeat).getTime()) / 60000)
        : null;
      let freshnessPct = 0;
      if (lastHbMinutes !== null) {
        if (lastHbMinutes <= intervalMin * 1.5) freshnessPct = 100;
        else if (lastHbMinutes <= intervalMin * 3) freshnessPct = 70;
        else if (lastHbMinutes <= intervalMin * 6) freshnessPct = 40;
        else if (lastHbMinutes <= 60 * 24) freshnessPct = 20;
        else freshnessPct = 0;
      }

      // Weighted overall score
      const score = Math.round(
        uptimePct * 0.25 +
        scanSuccessPct * 0.25 +
        snmpHealthPct * 0.15 +
        httpHealthPct * 0.10 +
        freshnessPct * 0.25
      );

      const breakdown: HealthBreakdown = {
        uptime_pct: uptimePct,
        scan_success_rate_pct: scanSuccessPct,
        snmp_health_pct: snmpHealthPct,
        http_health_pct: httpHealthPct,
        freshness_pct: freshnessPct,
        heartbeats_received: hbCount || 0,
        heartbeats_expected: expectedHb,
        scans_total: scansTotal,
        scans_completed: scansCompleted,
        avg_snmp_timeouts: Math.round(avgTimeouts * 10) / 10,
        avg_http_errors: Math.round(avgHttpErrors * 10) / 10,
        last_heartbeat_minutes_ago: lastHbMinutes,
      };

      let status: "healthy" | "warning" | "critical" | "offline" = "healthy";
      if (lastHbMinutes === null || lastHbMinutes > 60 * 24) status = "offline";
      else if (score < 50) status = "critical";
      else if (score < 80) status = "warning";

      return {
        agent_id: agent.id,
        hostname: agent.hostname,
        score,
        status,
        breakdown,
        computed_at: new Date().toISOString(),
      };
    }));

    if (agentId && scores.length === 1) {
      return json(scores[0]);
    }
    return json({ scores });
  } catch (err) {
    console.error("[agent-health-score]", err);
    return json({ error: (err as Error).message }, 500);
  }
});
