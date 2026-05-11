import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Sprint 1 — Cron rollout controller (eseguito ogni 5 minuti).
 *
 * Per ogni versione in release_status='rolling':
 *  - calcola error rate ultimi 30 minuti dalle metriche
 *  - se error_rate > error_threshold_percent → rollback automatico
 *  - altrimenti, se rollout_started_at > 30min fa, aumenta gradualmente:
 *    10 → 25 → 50 → 100 (a 100 marca status='live')
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const { data: rolling } = await admin
      .from("agent_versions")
      .select("*")
      .eq("release_status", "rolling");

    const decisions: any[] = [];
    const cutoff30min = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    for (const v of rolling || []) {
      // Calcola error rate ultimi 30 min
      const { data: metrics } = await admin
        .from("agent_update_metrics")
        .select("outcome")
        .eq("version_to", v.version)
        .gte("reported_at", cutoff30min);

      const total = metrics?.length || 0;
      const failed = (metrics || []).filter((m: any) =>
        m.outcome === "failed" || m.outcome === "crashed"
      ).length;
      const errorRate = total > 0 ? (failed / total) * 100 : 0;

      const threshold = Number(v.error_threshold_percent ?? 5);

      // Decisione 1: rollback se error rate alto (richiede min 5 sample per evitare rumore)
      if (total >= 5 && errorRate > threshold) {
        await admin.from("agent_versions").update({
          release_status: "rolled_back",
          rollout_percentage: 0,
          is_latest: false,
        }).eq("id", v.id);
        await admin.from("agent_rollout_audit").insert({
          version: v.version, channel: v.channel,
          action: "auto_rollback",
          previous_percentage: v.rollout_percentage,
          new_percentage: 0,
          error_rate_percent: errorRate,
          total_agents: total,
          reason: `Error rate ${errorRate.toFixed(1)}% > threshold ${threshold}%`,
        });
        decisions.push({ version: v.version, action: "rolled_back", error_rate: errorRate });
        continue;
      }

      // Decisione 2: incremento progressivo se sano e maturo (>=30 min)
      const startedAt = v.rollout_started_at ? new Date(v.rollout_started_at).getTime() : 0;
      const ageMin = (Date.now() - startedAt) / 60000;
      if (ageMin < 30) {
        decisions.push({ version: v.version, action: "noop_too_young", age_min: ageMin.toFixed(1) });
        continue;
      }

      const current = v.rollout_percentage ?? 10;
      let next = current;
      if (current < 25) next = 25;
      else if (current < 50) next = 50;
      else if (current < 100) next = 100;

      if (next !== current) {
        const newStatus = next >= 100 ? "live" : "rolling";
        await admin.from("agent_versions").update({
          rollout_percentage: next,
          release_status: newStatus,
          rollout_started_at: new Date().toISOString(), // reset timer per il prossimo step
        }).eq("id", v.id);
        await admin.from("agent_rollout_audit").insert({
          version: v.version, channel: v.channel,
          action: "auto_increase",
          previous_percentage: current, new_percentage: next,
          error_rate_percent: errorRate,
          total_agents: total,
          reason: `Healthy after ${ageMin.toFixed(0)}min, advancing rollout`,
        });
        decisions.push({ version: v.version, action: "advanced", from: current, to: next });
      }
    }

    return json({ success: true, processed: rolling?.length || 0, decisions });
  } catch (err: any) {
    console.error("[agent-rollout-controller]", err);
    return json({ error: err.message }, 500);
  }
});
