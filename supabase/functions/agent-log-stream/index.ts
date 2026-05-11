/**
 * agent-log-stream
 * - POST: agent invia batch di log (max 200 entry per chiamata)
 * - GET ?agent_id=xxx&since=ISO → recente log per debug (utile per fallback non-realtime)
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-agent-signature, x-agent-timestamp",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    if (req.method === "POST") {
      const body = await req.json();
      const { agent_id, logs } = body;
      if (!agent_id || !Array.isArray(logs)) {
        return json({ error: "agent_id and logs[] required" }, 400);
      }
      if (logs.length > 200) {
        return json({ error: "Max 200 logs per batch" }, 400);
      }

      const { data: agent } = await supabase
        .from("agent_instances")
        .select("company_id")
        .eq("id", agent_id)
        .single();

      const rows = logs.slice(0, 200).map((l: any) => ({
        agent_instance_id: agent_id,
        company_id: agent?.company_id,
        log_level: l.level || "info",
        message: String(l.message || "").slice(0, 4000),
        context: l.context || null,
        logged_at: l.timestamp || new Date().toISOString(),
      }));

      const { error } = await supabase.from("agent_log_stream").insert(rows);
      if (error) throw error;

      return json({ ok: true, inserted: rows.length });
    }

    if (req.method === "GET") {
      const url = new URL(req.url);
      const agentId = url.searchParams.get("agent_id");
      const since = url.searchParams.get("since");
      const level = url.searchParams.get("level");
      if (!agentId) return json({ error: "agent_id required" }, 400);

      let query = supabase
        .from("agent_log_stream")
        .select("*")
        .eq("agent_instance_id", agentId)
        .order("logged_at", { ascending: false })
        .limit(500);

      if (since) query = query.gte("logged_at", since);
      if (level) query = query.eq("log_level", level);

      const { data, error } = await query;
      if (error) throw error;
      return json({ logs: data || [] });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (e: any) {
    console.error("[agent-log-stream]", e);
    return json({ error: e.message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
