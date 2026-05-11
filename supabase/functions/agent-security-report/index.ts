// Edge Function: agent-security-report
// Riceve i report periodici di sicurezza dal CN Agent e li persiste su
// `agent_security_reports`. Nessun JWT richiesto (l'agent invia con apikey
// anonima, validato tramite agent_instance_id esistente).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();

    if (!body?.agent_instance_id || typeof body.agent_instance_id !== "string") {
      return new Response(
        JSON.stringify({ error: "agent_instance_id required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Verifica che l'agent esista e recupera company_id se mancante
    const { data: agent, error: agentErr } = await supabase
      .from("agent_instances")
      .select("id, company_id")
      .eq("id", body.agent_instance_id)
      .maybeSingle();

    if (agentErr || !agent) {
      return new Response(JSON.stringify({ error: "unknown_agent" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allowed: Record<string, unknown> = {
      agent_instance_id: body.agent_instance_id,
      company_id: body.company_id ?? agent.company_id ?? null,
      period_start: body.period_start,
      period_end: body.period_end,
      agent_version: body.agent_version ?? null,
      binary_checksum: body.binary_checksum ?? null,
      binary_signature_valid: body.binary_signature_valid ?? null,
      electron_signature_valid: body.electron_signature_valid ?? null,
      tampering_detected: !!body.tampering_detected,
      bridge_blocked_attempts: body.bridge_blocked_attempts ?? 0,
      bridge_token_rejections: body.bridge_token_rejections ?? 0,
      bridge_ip_pinning_violations: body.bridge_ip_pinning_violations ?? 0,
      bridge_rate_limited: body.bridge_rate_limited ?? 0,
      bridge_active_sessions: body.bridge_active_sessions ?? 0,
      secure_memory_active: !!body.secure_memory_active,
      cookies_encrypted_count: body.cookies_encrypted_count ?? 0,
      zeroization_runs: body.zeroization_runs ?? 0,
      avg_cpu_percent: body.avg_cpu_percent ?? null,
      avg_ram_mb: body.avg_ram_mb ?? null,
      peak_ram_mb: body.peak_ram_mb ?? null,
      throttling_events: body.throttling_events ?? 0,
      scans_deferred_idle: body.scans_deferred_idle ?? 0,
      posture_score: body.posture_score ?? null,
      details: body.details ?? null,
    };

    const { data, error } = await supabase
      .from("agent_security_reports")
      .insert(allowed)
      .select("id")
      .single();

    if (error) {
      console.error("[security-report] insert error", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Se tampering rilevato, alza un alert
    if (allowed.tampering_detected) {
      await supabase.from("agent_alerts").insert({
        agent_instance_id: body.agent_instance_id,
        company_id: allowed.company_id,
        alert_type: "agent_tampering",
        severity: "critical",
        title: "Integrità agent compromessa",
        message: "Il checksum del binario CN Agent non corrisponde al baseline.",
        details: { violations: body?.details?.tampering_violations ?? [] },
      });
    }

    return new Response(JSON.stringify({ ok: true, id: data?.id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[security-report] error", err);
    return new Response(JSON.stringify({ error: String(err?.message || err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
