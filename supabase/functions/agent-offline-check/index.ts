import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Find agents that are supposed to be online but haven't sent heartbeat
    // in more than 2x their scan interval
    const { data: agents, error } = await adminClient
      .from("agent_instances")
      .select("id, hostname, company_id, last_heartbeat, scan_interval_minutes, alert_notification_emails, status")
      .neq("status", "pending")
      .not("last_heartbeat", "is", null);

    if (error) throw error;

    const now = Date.now();
    const offlineAgents: any[] = [];

    // Cache: company_id -> admin email list (fetched lazily on demand)
    const adminEmailsCache = new Map<string, string[]>();

    async function getAdminEmailsForCompany(companyId: string | null): Promise<string[]> {
      if (!companyId) return [];
      if (adminEmailsCache.has(companyId)) return adminEmailsCache.get(companyId)!;

      // Get all admin user_ids
      const { data: adminRoles } = await adminClient
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");

      const adminIds = (adminRoles || []).map((r: any) => r.user_id).filter(Boolean);
      if (adminIds.length === 0) {
        adminEmailsCache.set(companyId, []);
        return [];
      }

      // Resolve emails via auth.admin (service role required)
      const emails: string[] = [];
      for (const uid of adminIds) {
        try {
          const { data: u } = await adminClient.auth.admin.getUserById(uid);
          const email = u?.user?.email;
          if (email && !emails.includes(email)) emails.push(email);
        } catch (_e) {
          // skip
        }
      }

      adminEmailsCache.set(companyId, emails);
      return emails;
    }

    for (const agent of (agents || [])) {
      let emails: string[] = (agent as any).alert_notification_emails || [];
      let usedFallback = false;

      // Fallback: if no emails configured, use company admins
      if (emails.length === 0) {
        emails = await getAdminEmailsForCompany((agent as any).company_id);
        usedFallback = true;
      }

      if (emails.length === 0) continue;

      const lastHb = new Date(agent.last_heartbeat!).getTime();
      const thresholdMs = (agent.scan_interval_minutes || 15) * 3 * 60 * 1000; // 3x interval
      
      if (now - lastHb > thresholdMs) {
        // Check if we already sent an alert recently (within 1 hour)
        const oneHourAgo = new Date(now - 60 * 60 * 1000).toISOString();
        const { data: recentAlert } = await adminClient
          .from("agent_alerts")
          .select("id")
          .eq("agent_instance_id", agent.id)
          .eq("alert_type", "agent_offline")
          .gte("created_at", oneHourAgo)
          .maybeSingle();

        if (!recentAlert) {
          offlineAgents.push({ ...agent, emails, usedFallback });
        }
      }
    }

    let emailsSent = 0;
    let alertsCreated = 0;

    for (const agent of offlineAgents) {
      // Create alert
      await adminClient.from("agent_alerts").insert({
        company_id: agent.company_id,
        agent_instance_id: agent.id,
        alert_type: "agent_offline",
        severity: "critical",
        title: `Agent offline: ${agent.hostname || agent.id.substring(0, 8)}`,
        message: `L'agent ${agent.hostname || "senza nome"} non comunica da ${Math.round((now - new Date(agent.last_heartbeat).getTime()) / (1000 * 60))} minuti.`,
        details: {
          last_heartbeat: agent.last_heartbeat,
          hostname: agent.hostname,
          notified_emails: agent.emails,
          notification_source: agent.usedFallback ? "company_admins_fallback" : "configured",
        },
      });
      alertsCreated++;

      // Update agent status
      await adminClient.from("agent_instances")
        .update({ status: "offline" })
        .eq("id", agent.id);

      // Send email to each configured address
      for (const email of agent.emails) {
        try {
          // Use Supabase's built-in email or a simple approach
          // We'll use the Supabase Edge Function's ability to send via SMTP
          // For now, create a record that the frontend can pick up
          // and use the project's email infrastructure if available
          
          // Try to use the transactional email function if available
          const { error: invokeError } = await adminClient.functions.invoke("send-transactional-email", {
            body: {
              templateName: "agent-offline-alert",
              recipientEmail: email,
              idempotencyKey: `agent-offline-${agent.id}-${new Date().toISOString().split('T')[0]}-${new Date().getHours()}`,
              templateData: {
                agentName: agent.hostname || agent.id.substring(0, 8),
                lastHeartbeat: new Date(agent.last_heartbeat).toLocaleString("it-IT"),
                minutesOffline: Math.round((now - new Date(agent.last_heartbeat).getTime()) / (1000 * 60)),
              },
            },
          });

          if (!invokeError) {
            emailsSent++;
          } else {
            console.warn(`Failed to send email to ${email}:`, invokeError);
          }
        } catch (emailErr) {
          console.warn(`Email send error for ${email}:`, emailErr);
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      checked: (agents || []).length,
      offline_detected: offlineAgents.length,
      alerts_created: alertsCreated,
      emails_sent: emailsSent,
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("agent-offline-check error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
