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

function compareVersions(a: string, b: string): number {
  const pa = a.replace(/[^0-9.]/g, '').split('.').map(Number);
  const pb = b.replace(/[^0-9.]/g, '').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na < nb) return -1;
    if (na > nb) return 1;
  }
  return 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const url = new URL(req.url);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const adminClient = createClient(supabaseUrl, serviceKey);

  try {
    if (req.method === "GET") {
      const agentId = url.searchParams.get("agent_id");
      const currentVersion = url.searchParams.get("current_version");
      const requestedChannel = url.searchParams.get("channel");

      if (!agentId || !currentVersion) {
        return json({ error: "agent_id and current_version required" }, 400);
      }

      // Carica agent (per scoprire canale, schedule, bucket)
      const { data: agent } = await adminClient
        .from("agent_instances")
        .select("id, company_id, update_channel, update_schedule, rollout_bucket")
        .eq("id", agentId)
        .maybeSingle();

      if (!agent) return json({ error: "agent not found" }, 404);

      const channel = requestedChannel || agent.update_channel || "stable";
      const bucket = typeof agent.rollout_bucket === "number" ? agent.rollout_bucket : 0;

      // Trova ultima release valida per il canale (rolling o live, NON paused/rolled_back)
      const { data: candidates } = await adminClient
        .from("agent_versions")
        .select("*")
        .eq("channel", channel)
        .in("release_status", ["rolling", "live"])
        .order("created_at", { ascending: false })
        .limit(10);

      // Filtro: scegli la più recente compatibile con bucket e min version
      let target: any = null;
      for (const v of candidates || []) {
        const isNewer = compareVersions(currentVersion, v.version) < 0;
        if (!isNewer) continue;
        const allowedByRollout = bucket < (v.rollout_percentage ?? 100);
        if (!allowedByRollout && !v.force_update) continue;
        if (v.min_version_required && compareVersions(currentVersion, v.min_version_required) < 0) {
          // Versione troppo vecchia, segnala manuale
          target = { ...v, requires_manual_update: true };
          break;
        }
        target = v;
        break;
      }

      if (!target) {
        await adminClient.from("agent_instances").update({
          update_available: false,
          last_update_check: new Date().toISOString(),
        }).eq("id", agentId);
        return json({
          update_available: false,
          current_version: currentVersion,
          channel,
        });
      }

      // Honor update_schedule (a meno che force_update)
      if (!target.force_update) {
        const sched = (agent.update_schedule as Record<string, unknown> | null) || null;
        if (sched && sched.enabled === true) {
          const tz = (sched.timezone as string) || "Europe/Rome";
          const startHour = Number(sched.start_hour ?? 2);
          const endHour = Number(sched.end_hour ?? 4);
          let agentHour: number;
          try {
            const fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: tz });
            agentHour = parseInt(fmt.format(new Date()), 10);
          } catch {
            agentHour = new Date().getUTCHours();
          }
          const inWindow = startHour <= endHour
            ? (agentHour >= startHour && agentHour < endHour)
            : (agentHour >= startHour || agentHour < endHour);
          if (!inWindow) {
            await adminClient.from("agent_instances").update({
              latest_version: target.version,
              update_available: true,
              last_update_check: new Date().toISOString(),
            }).eq("id", agentId);
            return json({
              update_available: false,
              update_deferred: true,
              defer_reason: `Outside update window (${startHour}:00-${endHour}:00 ${tz})`,
              current_version: currentVersion,
              latest_version: target.version,
              channel,
            });
          }
        }
      }

      // Trova chiave pubblica (se firma presente)
      let publicKey: any = null;
      if (target.signing_key_version) {
        const { data: keyRow } = await adminClient
          .from("agent_public_keys")
          .select("public_key_base64, key_version, algorithm")
          .eq("key_version", target.signing_key_version)
          .eq("is_active", true)
          .maybeSingle();
        publicKey = keyRow;
      }

      await adminClient.from("agent_instances").update({
        latest_version: target.version,
        update_available: true,
        last_update_check: new Date().toISOString(),
      }).eq("id", agentId);

      return json({
        update_available: true,
        current_version: currentVersion,
        latest_version: target.version,
        channel,
        download_url: target.download_url,
        checksum_sha256: target.checksum_sha256,
        signature_ed25519: target.signature_ed25519 ?? null,
        signing_key: publicKey ? {
          version: publicKey.key_version,
          algorithm: publicKey.algorithm,
          public_key_base64: publicKey.public_key_base64,
        } : null,
        file_size: target.file_size_bytes,
        release_notes: target.release_notes,
        force_update: !!target.force_update,
        requires_manual_update: !!target.requires_manual_update,
        rollout_percentage: target.rollout_percentage,
        bucket: bucket,
      });
    }

    if (req.method === "POST") {
      const body = await req.json();
      const { agent_id, action, version_from, version_to, status, error_message } = body;

      if (!agent_id) return json({ error: "agent_id required" }, 400);

      if (action === "log-update") {
        const { data: agent } = await adminClient
          .from("agent_instances")
          .select("company_id, update_channel")
          .eq("id", agent_id)
          .maybeSingle();

        // Legacy log
        const { data: log } = await adminClient.from("agent_update_log").insert({
          agent_instance_id: agent_id,
          company_id: agent?.company_id,
          version_from: version_from || 'unknown',
          version_to: version_to || 'unknown',
          status: status || 'started',
          error_message: error_message || null,
          completed_at: status === 'completed' || status === 'failed' ? new Date().toISOString() : null,
        }).select("id").single();

        // Nuove metriche per rollout controller
        if (status === 'completed' || status === 'failed') {
          const outcome = status === 'completed' ? 'success' : 'failed';
          await adminClient.from("agent_update_metrics").insert({
            agent_instance_id: agent_id,
            company_id: agent?.company_id,
            version_from: version_from || null,
            version_to: version_to || 'unknown',
            channel: agent?.update_channel || 'stable',
            outcome,
            error_message: error_message || null,
          });
        }

        if (status === 'completed' && version_to) {
          await adminClient.from("agent_instances").update({
            agent_version: version_to,
            update_available: false,
          }).eq("id", agent_id);
        }

        return json({ success: true, log_id: log?.id });
      }

      return json({ error: "Unknown action" }, 400);
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (err: any) {
    console.error("[agent-update-check]", err);
    return json({ error: err.message }, 500);
  }
});
