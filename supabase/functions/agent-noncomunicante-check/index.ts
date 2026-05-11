import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DAYS_LIMIT = 5;
const COOLDOWN_HOURS = 24 * 7; // re-send max once a week

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, key);

    const cutoffMs = Date.now() - DAYS_LIMIT * 24 * 60 * 60 * 1000;
    const cutoffISO = new Date(cutoffMs).toISOString();

    // Fetch all active agents not heard from in 5+ days
    const { data: agents, error } = await admin
      .from("agent_instances")
      .select("id, hostname, company_id, last_heartbeat, alert_notification_emails, status, created_at")
      .neq("status", "pending")
      .not("last_heartbeat", "is", null)
      .lt("last_heartbeat", cutoffISO);
    if (error) throw error;

    // Group by company
    const byCompany = new Map<string, any[]>();
    for (const a of agents || []) {
      if (!a.company_id) continue;
      const arr = byCompany.get(a.company_id) || [];
      arr.push(a);
      byCompany.set(a.company_id, arr);
    }

    let emailsSent = 0;
    let companiesNotified = 0;
    let skipped = 0;

    for (const [companyId, list] of byCompany) {
      // Get company info + main email
      const { data: company } = await admin
        .from("companies")
        .select("id, name, email")
        .eq("id", companyId)
        .maybeSingle();
      if (!company) { skipped++; continue; }

      const recipientEmail = (company as any).email;
      if (!recipientEmail) { skipped++; continue; }

      // Cooldown check: did we already send this alert recently?
      const cooldownAgo = new Date(Date.now() - COOLDOWN_HOURS * 60 * 60 * 1000).toISOString();
      const { data: recent } = await admin
        .from("agent_alerts")
        .select("id")
        .eq("company_id", companyId)
        .eq("alert_type", "agents_5d_offline_email_sent")
        .gte("created_at", cooldownAgo)
        .maybeSingle();
      if (recent) { skipped++; continue; }

      // Build device list
      const devices = list.map((a: any) => {
        const lastMs = new Date(a.last_heartbeat).getTime();
        const days = Math.floor((Date.now() - lastMs) / (1000 * 60 * 60 * 24));
        return {
          hostname: a.hostname || a.id.substring(0, 8),
          last_heartbeat: a.last_heartbeat,
          days_offline: days,
          agent_instance_id: a.id,
        };
      });

      // Resolve client_id by company name (best effort)
      let clientId: string | null = null;
      try {
        const { data: client } = await admin
          .from("clients")
          .select("id")
          .eq("name", company.name)
          .maybeSingle();
        clientId = client?.id ?? null;
      } catch {}

      // Pre-create alert record so we can link the email to it
      const { data: alertRow } = await admin.from("agent_alerts").insert({
        company_id: companyId,
        alert_type: "agents_5d_offline_email_sent",
        severity: "warning",
        title: `Notifica cliente: ${devices.length} dispositivi non comunicanti da ${DAYS_LIMIT}+ giorni`,
        message: `Email inviata a ${recipientEmail}`,
        details: { devices, recipient: recipientEmail },
      }).select("id").maybeSingle();

      // Invoke the email-sending function
      const { error: invokeErr } = await admin.functions.invoke("send-agent-noncomunicante-email", {
        body: {
          to: recipientEmail,
          client_name: company.name,
          client_id: clientId,
          company_id: companyId,
          related_alert_id: alertRow?.id ?? null,
          total_devices: devices.length,
          days_limit: DAYS_LIMIT,
          devices,
        },
      });

      if (invokeErr) {
        console.error("Failed to send email for company", companyId, invokeErr);
        continue;
      }

      emailsSent++;
      companiesNotified++;
    }

    return new Response(
      JSON.stringify({
        success: true,
        days_limit: DAYS_LIMIT,
        agents_offline: (agents || []).length,
        companies_checked: byCompany.size,
        companies_notified: companiesNotified,
        emails_sent: emailsSent,
        skipped,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("agent-noncomunicante-check error:", err);
    return new Response(JSON.stringify({ error: String((err as Error).message || err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
