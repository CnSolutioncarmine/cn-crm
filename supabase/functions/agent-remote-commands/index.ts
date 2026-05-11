/**
 * agent-remote-commands
 * Endpoint multi-azione per gestire i comandi remoti dell'agent v4.4.0:
 * - GET ?agent_id=xxx → restituisce i comandi pending/sent per quell'agent (polling agent)
 * - POST /enqueue → CRM crea un nuovo comando per un agent
 * - POST /update-status → agent aggiorna lo status (sent/running/completed/failed) + result
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-agent-signature, x-agent-timestamp",
};

const SUPPORTED_COMMANDS = new Set([
  // Sprint 2 (già attivi)
  "wake_on_lan",
  "network_test",
  "printer_config_backup",
  "deep_scan",
  "tail_logs",
  // Sprint 1 — backend pronto
  "web_proxy_session",      // A.1 — apre tunnel WS verso console web stampante
  "extract_address_book",   // B.1 — estrae rubrica scan-to-email/SMB/FTP
  "extract_job_history",    // B.2 — job accounting (RFC 2707)
  "full_config_snapshot",   // B.3 — snapshot config completo device
  "read_env_sensors",       // B.4 — temperature/umidità/cicli device
  "tail_device_syslog",     // B.5 — syslog UDP 514 forwarding
  "extended_discovery",     // C.1-C.5 — ONVIF/SIP/UPS-MIB/NAS/switch
  // Sprint 2 v4.5.0 — Group A handler nell'agent
  "web_proxy_close",
  "ssh_tunnel_open",
  "ssh_tunnel_close",
  "vnc_rdp_open",
  "vnc_rdp_close",
  "snmp_walk_live",
  // Sprint 3 v4.6.0 — Group B (already supported, listed for completeness)
  // extract_address_book, extract_job_history, full_config_snapshot,
  // read_env_sensors, tail_device_syslog (presenti nella prima sezione)
  // Sprint 5 v4.8.0 — Group D: Intelligence
  "ml_fingerprint_extract",
  "rtt_geolocate",
  "compute_energy_metrics",
  "predict_supplies",
  "submit_benchmark_snapshot",
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const url = new URL(req.url);
  const action = url.pathname.split("/").pop();

  try {
    // === Agent polling: prende comandi da eseguire ===
    if (req.method === "GET") {
      const agentId = url.searchParams.get("agent_id");
      if (!agentId) {
        return json({ error: "agent_id required" }, 400);
      }

      const { data, error } = await supabase
        .from("agent_remote_commands")
        .select("id, command_type, payload, created_at, expires_at")
        .eq("agent_instance_id", agentId)
        .in("status", ["pending"])
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: true })
        .limit(20);

      if (error) throw error;

      // Marca come sent
      if (data && data.length > 0) {
        const ids = data.map((c) => c.id);
        await supabase
          .from("agent_remote_commands")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .in("id", ids);
      }

      return json({ commands: data || [] });
    }

    // === POST actions ===
    const body = await req.json().catch(() => ({}));

    if (action === "enqueue") {
      const { agent_instance_id, command_type, payload, requested_by, ttl_minutes } = body;
      if (!agent_instance_id || !command_type) {
        return json({ error: "agent_instance_id and command_type required" }, 400);
      }
      if (!SUPPORTED_COMMANDS.has(command_type)) {
        return json({ error: `Unsupported command: ${command_type}` }, 400);
      }

      // Recupera company_id
      const { data: agent } = await supabase
        .from("agent_instances")
        .select("company_id")
        .eq("id", agent_instance_id)
        .single();

      const expiresAt = new Date(Date.now() + (ttl_minutes || 60) * 60 * 1000).toISOString();

      const { data, error } = await supabase
        .from("agent_remote_commands")
        .insert({
          agent_instance_id,
          company_id: agent?.company_id,
          command_type,
          payload: payload || {},
          requested_by,
          expires_at: expiresAt,
        })
        .select()
        .single();

      if (error) throw error;
      return json({ ok: true, command: data });
    }

    if (action === "update-status") {
      const { command_id, status, result, error_message } = body;
      if (!command_id || !status) {
        return json({ error: "command_id and status required" }, 400);
      }

      const update: any = { status, updated_at: new Date().toISOString() };
      if (result !== undefined) update.result = result;
      if (error_message) update.error_message = error_message;
      if (["completed", "failed", "expired"].includes(status)) {
        update.completed_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from("agent_remote_commands")
        .update(update)
        .eq("id", command_id);

      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 404);
  } catch (e: any) {
    console.error("[agent-remote-commands] error:", e);
    return json({ error: e.message || "internal error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
