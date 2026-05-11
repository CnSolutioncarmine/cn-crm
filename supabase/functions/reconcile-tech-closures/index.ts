// Reconciles technician interventions whose session is `completed`
// but whose underlying LOG ticket is still open. Runs via pg_cron
// every 15 minutes. Uses the service role to bypass RLS.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false },
  });

  // Sessions completed > 5 min ago whose ticket is still open.
  const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  const { data: sessions, error: qErr } = await admin
    .from("intervention_sessions")
    .select("id, ticket_id, employee_id, ended_at")
    .eq("status", "completed")
    .lt("ended_at", cutoff)
    .order("ended_at", { ascending: false })
    .limit(200);

  if (qErr) {
    console.error("Query sessions failed", qErr);
    return new Response(JSON.stringify({ error: qErr.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const ticketIds = Array.from(
    new Set((sessions ?? []).map((s) => s.ticket_id).filter(Boolean)),
  );

  if (ticketIds.length === 0) {
    return new Response(
      JSON.stringify({ checked: 0, recovered: 0, failed: 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  const { data: tickets } = await admin
    .from("tickets")
    .select("id, ticket_number, status, company_id, assigned_to, ticket_category")
    .in("id", ticketIds)
    .eq("ticket_category", "log")
    .not("status", "in", "(chiuso,risolto)");

  let recovered = 0;
  let failed = 0;
  const errors: Array<{ ticket_id: string; error: string }> = [];

  for (const t of tickets ?? []) {
    const session = sessions?.find((s) => s.ticket_id === t.id);
    const note = `Recupero automatico: la sessione di intervento del ${
      session?.ended_at ?? "(?)"
    } risulta completata ma il LOG era ancora ${t.status}. Chiusura amministrativa di riconciliazione.`;

    const { data: rpcRes, error: rpcErr } = await admin.rpc(
      "close_log_with_otp",
      {
        p_log_id: t.id,
        p_closure_method: "override_admin",
        p_closure_reason_code: "tech_app_reconcile",
        p_closure_notes: note,
        p_closure_session_id: crypto.randomUUID(),
      } as never,
    );

    if (rpcErr) {
      failed++;
      errors.push({ ticket_id: t.id, error: rpcErr.message });
      console.error(`Recovery FAILED for ${t.ticket_number}`, rpcErr);
      continue;
    }

    recovered++;
    console.log(`Recovered ${t.ticket_number}`, rpcRes);

    // Notify responsabile_tecnico of the company.
    try {
      const { data: rts } = await admin
        .from("user_roles")
        .select("user_id")
        .eq("role", "responsabile_tecnico");
      const recipients = (rts ?? []).map((r) => r.user_id).filter(Boolean);
      if (recipients.length > 0) {
        const rows = recipients.map((uid) => ({
          company_id: t.company_id,
          user_id: uid,
          type: "ticket_recovered",
          title: `Ticket ${t.ticket_number} recuperato automaticamente`,
          message:
            "La chiusura via app tecnico non era andata a buon fine ed è stata riallineata.",
          reference_type: "ticket",
          reference_id: t.id,
          is_read: false,
        }));
        await admin.from("notifications").insert(rows as never);
      }
    } catch (notifyErr) {
      console.warn("Notify failed", notifyErr);
    }
  }

  return new Response(
    JSON.stringify({
      checked: tickets?.length ?? 0,
      recovered,
      failed,
      errors,
    }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});