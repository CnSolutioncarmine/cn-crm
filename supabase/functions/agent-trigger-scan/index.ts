import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Validate user
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const { agent_instance_id, mps_device_id, serial_number } = body ?? {};

    if (!agent_instance_id && !mps_device_id && !serial_number) {
      return new Response(
        JSON.stringify({
          error: "Provide agent_instance_id, mps_device_id or serial_number",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // Resolve agent instance id
    let instanceId = agent_instance_id as string | undefined;
    if (!instanceId) {
      const sn = (serial_number || (mps_device_id as string)?.replace(/^agent-serial-/, "")) as string;
      const { data: latest } = await admin
        .from("agent_readings_history")
        .select("agent_instance_id")
        .eq("serial_number", sn)
        .order("reading_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      instanceId = latest?.agent_instance_id ?? undefined;
    }

    if (!instanceId) {
      return new Response(
        JSON.stringify({ error: "Agent instance not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Trigger immediate scan: agent reads scan_mode at next heartbeat
    const { error: updErr } = await admin
      .from("agent_instances")
      .update({
        scan_mode: "requested",
        last_full_scan_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", instanceId);

    if (updErr) {
      return new Response(JSON.stringify({ error: updErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Audit
    await admin.from("agent_activation_audit").insert({
      agent_instance_id: instanceId,
      action: "trigger_scan",
      performed_by: userData.user.id,
      details: { source: "ui_button", requested_at: new Date().toISOString() },
    });

    return new Response(
      JSON.stringify({
        success: true,
        agent_instance_id: instanceId,
        message: "Scan request queued. Agent will execute at next heartbeat (entro 60s).",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
