import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (s.includes(";") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  // Validate JWT
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const token = authHeader.replace("Bearer ", "");
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authErr } = await userClient.auth.getUser();
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const url = new URL(req.url);
    const fromDate = url.searchParams.get("from");
    const toDate = url.searchParams.get("to");
    const companyId = url.searchParams.get("company_id");
    const agentId = url.searchParams.get("agent_id");

    // Resolve user's company / role to enforce isolation
    const { data: profile } = await admin
      .from("profiles")
      .select("company_id")
      .eq("id", user.id)
      .maybeSingle();

    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);
    const isAdmin = (roles || []).some((r) => r.role === "admin");

    let query = admin
      .from("agent_proxy_audit_log")
      .select("created_at, agent_instance_id, company_id, requested_by, target_ip, target_path, status, response_size_bytes, duration_ms, proxy_request_id")
      .order("created_at", { ascending: false })
      .limit(50000);

    if (!isAdmin) {
      if (!profile?.company_id) {
        return new Response(JSON.stringify({ error: "No company assigned" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      query = query.eq("company_id", profile.company_id);
    } else if (companyId) {
      query = query.eq("company_id", companyId);
    }

    if (agentId) query = query.eq("agent_instance_id", agentId);
    if (fromDate) query = query.gte("created_at", fromDate);
    if (toDate) query = query.lte("created_at", toDate);

    const { data, error } = await query;
    if (error) throw error;

    const headers = [
      "timestamp", "agent_instance_id", "company_id", "requested_by",
      "target_ip", "target_path", "status", "response_size_bytes",
      "duration_ms", "proxy_request_id",
    ];

    const lines = [
      headers.join(";"),
      ...((data || []).map((row) => [
        row.created_at,
        row.agent_instance_id,
        row.company_id,
        row.requested_by,
        row.target_ip,
        row.target_path,
        row.status,
        row.response_size_bytes,
        row.duration_ms,
        row.proxy_request_id,
      ].map(csvEscape).join(";"))),
    ];

    const csv = "\ufeff" + lines.join("\n");
    const filename = `proxy-audit-${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("[export-proxy-audit-csv]", err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
