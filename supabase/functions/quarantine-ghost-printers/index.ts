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

const DEFAULT_GHOST_DAYS = 7;
const DEFAULT_DISMISS_DAYS = 30;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const url = new URL(req.url);
    const isManual = url.searchParams.get("manual") === "true";
    const targetCompanyId = url.searchParams.get("company_id");

    // Step 1: refresh last_seen_at from agent_readings_history (most recent reading per device)
    // For each device, set last_seen_at to MAX(reading_at) if newer than current value
    const { data: recentReadings } = await admin
      .from("agent_readings_history")
      .select("mps_device_id, reading_at")
      .gte("reading_at", new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
      .order("reading_at", { ascending: false })
      .limit(10000);

    const deviceLastSeen = new Map<string, string>();
    for (const r of recentReadings || []) {
      if (!r.mps_device_id) continue;
      if (!deviceLastSeen.has(r.mps_device_id)) {
        deviceLastSeen.set(r.mps_device_id, r.reading_at);
      }
    }

    // Update last_seen_at in batches
    let updatedSeen = 0;
    for (const [devId, ts] of deviceLastSeen.entries()) {
      const { error } = await admin
        .from("mps_device_cache")
        .update({ last_seen_at: ts })
        .eq("mps_device_id", devId)
        .lt("last_seen_at", ts);
      if (!error) updatedSeen++;
    }

    // Step 2: get per-company quarantine config from agent_instances.config
    const companiesQuery = admin
      .from("agent_instances")
      .select("company_id, config")
      .not("company_id", "is", null);
    if (targetCompanyId) companiesQuery.eq("company_id", targetCompanyId);

    const { data: agentConfigs } = await companiesQuery;
    const companyConfig = new Map<string, { ghost_days: number; dismiss_days: number }>();
    for (const a of agentConfigs || []) {
      if (!a.company_id) continue;
      const cfg = (a.config as Record<string, unknown>) || {};
      const q = (cfg.quarantine as Record<string, unknown>) || {};
      companyConfig.set(a.company_id, {
        ghost_days: Number(q.ghost_after_days) || DEFAULT_GHOST_DAYS,
        dismiss_days: Number(q.dismiss_after_days) || DEFAULT_DISMISS_DAYS,
      });
    }

    let ghostMarked = 0;
    let dismissMarked = 0;
    let reactivated = 0;

    // Process each company independently to honor per-tenant config
    const companyIds = targetCompanyId
      ? [targetCompanyId]
      : Array.from(new Set((agentConfigs || []).map((a) => a.company_id!).filter(Boolean)));

    for (const cid of companyIds) {
      const cfg = companyConfig.get(cid) || { ghost_days: DEFAULT_GHOST_DAYS, dismiss_days: DEFAULT_DISMISS_DAYS };
      const ghostThreshold = new Date(Date.now() - cfg.ghost_days * 24 * 60 * 60 * 1000).toISOString();
      const dismissThreshold = new Date(Date.now() - cfg.dismiss_days * 24 * 60 * 60 * 1000).toISOString();

      // Mark active -> ghost
      const { count: gCount } = await admin
        .from("mps_device_cache")
        .update({
          quarantine_status: "ghost",
          quarantined_at: new Date().toISOString(),
          quarantine_reason: `No readings for ${cfg.ghost_days}+ days`,
        }, { count: "exact" })
        .eq("company_id", cid)
        .eq("quarantine_status", "active")
        .or(`last_seen_at.lt.${ghostThreshold},last_seen_at.is.null`);
      ghostMarked += gCount || 0;

      // Auto-dismiss long-quarantined ghosts (only via manual or admin choice — keep conservative: do not auto-dismiss here)
      // We just leave dismiss to manual UI action. Skipping auto-dismiss to be safe.

      // Reactivate ghosts that have new readings
      const { count: rCount } = await admin
        .from("mps_device_cache")
        .update({
          quarantine_status: "active",
          quarantined_at: null,
          quarantine_reason: null,
        }, { count: "exact" })
        .eq("company_id", cid)
        .eq("quarantine_status", "ghost")
        .gt("last_seen_at", ghostThreshold);
      reactivated += rCount || 0;
    }

    return json({
      success: true,
      manual: isManual,
      last_seen_refreshed: updatedSeen,
      ghost_marked: ghostMarked,
      reactivated,
      dismiss_marked: dismissMarked,
      companies_processed: companyIds.length,
    });
  } catch (err) {
    console.error("[quarantine-ghost-printers]", err);
    return json({ error: (err as Error).message }, 500);
  }
});
