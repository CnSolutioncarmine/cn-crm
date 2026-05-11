import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_KEY = Deno.env.get("RESEND_API_KEY");
const LOVABLE_KEY = Deno.env.get("LOVABLE_API_KEY");

const OFFLINE_AFTER_MIN = 10;
const DISCONNECTED_AFTER_MIN = 60 * 24;
const NOTIFY_AFTER_MIN = 60;

function liveStatus(lastHeartbeat: string | null, scanIntervalMin: number | null): string {
  if (!lastHeartbeat) return "never_connected";
  const last = new Date(lastHeartbeat).getTime();
  if (Number.isNaN(last)) return "never_connected";
  const gap = (Date.now() - last) / 60000;
  const grace = Math.max(OFFLINE_AFTER_MIN, (scanIntervalMin ?? 5) * 2);
  if (gap < grace) return "online";
  if (gap > DISCONNECTED_AFTER_MIN) return "disconnected";
  return "offline";
}

async function sendOfflineEmail(to: string, agent: any, gapMin: number) {
  if (!RESEND_KEY || !LOVABLE_KEY) return;
  try {
    await fetch("https://connector-gateway.lovable.dev/resend/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${LOVABLE_KEY}`,
        "X-Connection-Api-Key": RESEND_KEY,
      },
      body: JSON.stringify({
        from: "CN Solution <onboarding@resend.dev>",
        to: [to],
        subject: `[CN Agent] ${agent.hostname} offline da oltre 1 ora`,
        html: `<h2>Agent CN Offline</h2>
               <p>L'agent <b>${agent.hostname}</b> non comunica da circa <b>${Math.round(gapMin)} minuti</b>.</p>
               <p>Ultimo heartbeat: ${agent.last_heartbeat ?? "mai"}</p>
               <p>Verificare il PC e il servizio CN-Agent.</p>`,
      }),
    });
  } catch (e) {
    console.error("resend send failed", e);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  const { data: agents, error } = await supabase
    .from("agent_instances")
    .select("id, hostname, status, last_heartbeat, scan_interval_minutes, company_id, offline_alert_email, alert_notification_emails");

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let transitions = 0;
  let notifications = 0;

  for (const agent of agents || []) {
    const newStatus = liveStatus(agent.last_heartbeat, agent.scan_interval_minutes);
    const dbStatus = (agent.status || "").toLowerCase();
    const mappedDb = dbStatus === "online" ? "online" : dbStatus === "disconnected" ? "disconnected" : dbStatus === "offline" ? "offline" : dbStatus;

    if (newStatus !== mappedDb && newStatus !== "never_connected") {
      const gapMin = agent.last_heartbeat
        ? Math.round((Date.now() - new Date(agent.last_heartbeat).getTime()) / 60000)
        : null;

      await supabase.from("agent_instances").update({ status: newStatus }).eq("id", agent.id);
      await supabase.from("agent_status_events").insert({
        agent_instance_id: agent.id,
        company_id: agent.company_id,
        hostname: agent.hostname,
        from_status: mappedDb || null,
        to_status: newStatus,
        gap_minutes: gapMin,
      });
      transitions++;
    }

    // Notifica se offline > 1h e non già notificato
    if ((newStatus === "offline" || newStatus === "disconnected") && agent.last_heartbeat) {
      const gapMin = (Date.now() - new Date(agent.last_heartbeat).getTime()) / 60000;
      if (gapMin >= NOTIFY_AFTER_MIN) {
        // ultimo evento per questo agent
        const { data: lastEvent } = await supabase
          .from("agent_status_events")
          .select("id, notified_at, to_status")
          .eq("agent_instance_id", agent.id)
          .order("occurred_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastEvent && !lastEvent.notified_at && lastEvent.to_status !== "online") {
          // notifica in-app
          if (agent.company_id) {
            await supabase.from("notifications").insert({
              company_id: agent.company_id,
              type: "agent_offline",
              title: `Agent ${agent.hostname} offline`,
              message: `Nessun heartbeat da ${Math.round(gapMin)} min`,
              reference_type: "agent_instance",
              reference_id: agent.id,
            } as any);
          }
          // email
          const email = agent.offline_alert_email
            || (agent.alert_notification_emails && agent.alert_notification_emails[0])
            || null;
          if (email) await sendOfflineEmail(email, agent, gapMin);

          await supabase
            .from("agent_status_events")
            .update({ notified_at: new Date().toISOString() })
            .eq("id", lastEvent.id);

          notifications++;
        }
      }
    }
  }

  return new Response(
    JSON.stringify({ ok: true, agents: agents?.length ?? 0, transitions, notifications }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});