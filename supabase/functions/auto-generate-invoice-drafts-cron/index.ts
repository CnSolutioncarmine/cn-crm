// Cron wrapper: per ogni company con auto_billing_enabled=true,
// chiama auto-generate-invoice-drafts per il MESE PRECEDENTE.
// Schedulato via pg_cron (configurazione separata via SQL insert).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function previousMonthRange(today = new Date()) {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth(); // 0-11
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0)); // last day prev month
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { start: fmt(start), end: fmt(end) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { start, end } = previousMonthRange();

    const { data: companies, error: cErr } = await supabase
      .from("companies")
      .select("id, name, auto_billing_notify_email")
      .eq("auto_billing_enabled", true);

    if (cErr) throw cErr;

    const results: any[] = [];
    for (const c of companies || []) {
      try {
        const resp = await fetch(
          `${Deno.env.get("SUPABASE_URL")}/functions/v1/auto-generate-invoice-drafts`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
            },
            body: JSON.stringify({
              company_id: c.id,
              period_start: start,
              period_end: end,
              dry_run: false,
            }),
          },
        );
        const data = await resp.json();
        results.push({ company_id: c.id, name: c.name, ...data });

        // Notify accounting if email set
        if (c.auto_billing_notify_email) {
          const apiKey = Deno.env.get("RESEND_API_KEY");
          const lovableKey = Deno.env.get("LOVABLE_API_KEY");
          if (apiKey && lovableKey) {
            const created = (data.created || []).length;
            const skipped = (data.skipped || []).length;
            const html = `<h2>Bozze fatture auto-generate</h2>
              <p>Periodo: ${start} → ${end}</p>
              <ul>
                <li><strong>${created}</strong> bozze create</li>
                <li><strong>${skipped}</strong> contratti saltati</li>
              </ul>
              <p>Accedi al CRM per revisionarle.</p>`;
            await fetch("https://connector-gateway.lovable.dev/resend/emails", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${lovableKey}`,
                "X-Connection-Api-Key": apiKey,
              },
              body: JSON.stringify({
                from: "CRM <onboarding@resend.dev>",
                to: [c.auto_billing_notify_email],
                subject: `[CRM] ${created} bozze fatture pronte (${start} → ${end})`,
                html,
              }),
            }).catch((e) => console.error("notify fail", e));
          }
        }
      } catch (e) {
        results.push({ company_id: c.id, error: String(e) });
      }
    }

    return new Response(JSON.stringify({ period: { start, end }, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});