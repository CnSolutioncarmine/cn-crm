/**
 * agent-whitelist
 * - GET ?agent_id=xxx: l'agent recupera la sua whitelist (subnet permesse/negate)
 * Verifica che l'IP target rientri nelle subnet allowed=true e non in subnet allowed=false.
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
    const url = new URL(req.url);
    const agentId = url.searchParams.get("agent_id");
    if (!agentId) return json({ error: "agent_id required" }, 400);

    const { data, error } = await supabase
      .from("agent_scan_whitelist")
      .select("subnet_cidr, allowed, description")
      .eq("agent_instance_id", agentId);

    if (error) throw error;

    return json({
      whitelist: data || [],
      // Se nessuna regola, default = nessun limite (compat backward)
      mode: (data && data.length > 0) ? "enforced" : "open",
    });
  } catch (e: any) {
    console.error("[agent-whitelist]", e);
    return json({ error: e.message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
