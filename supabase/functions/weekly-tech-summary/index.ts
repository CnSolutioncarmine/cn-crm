// Weekly technician performance summary
// Aggrega ticket chiusi, tempo viaggio, costi e top issues per ogni tecnico
// e salva un record di riepilogo in `tecnico_app_feedback` (type=weekly_summary)
// che il tecnico può consultare nella sua app.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Optional override for testing: { "days": 365, "dry_run": true }
    let days = 7;
    let dryRun = false;
    try {
      const text = await req.text();
      const body = text ? JSON.parse(text) : {};
      if (body && typeof body === "object") {
        if (typeof body.days === "number" && body.days > 0 && body.days <= 3650) days = body.days;
        if (body.dry_run === true) dryRun = true;
      }
    } catch (_) { /* no body, use defaults */ }

    const since = new Date();
    since.setDate(since.getDate() - days);

    // Tutti i tecnici attivi
    const { data: techs } = await supabase
      .from("employees")
      .select("id, first_name, last_name, user_id")
      .eq("status", "attivo")
      .eq("is_technician", true);

    if (!techs || techs.length === 0) {
      return new Response(JSON.stringify({ ok: true, processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let processed = 0;
    const results: any[] = [];

    for (const tech of techs) {
      // Ticket chiusi nell'ultima settimana
      const { data: tickets } = await supabase
        .from("tickets")
        .select("id, subject, status, closed_at, estimated_duration_minutes, travel_time_minutes, total_cost, labor_cost, parts_cost")
        .eq("assigned_to", tech.id)
        .eq("status", "chiuso")
        .gte("closed_at", since.toISOString());

      const count = tickets?.length || 0;
      if (count === 0) continue;

      const totalMin = (tickets || []).reduce((s, t: any) => s + (t.estimated_duration_minutes || 0), 0);
      const travelMin = (tickets || []).reduce((s, t: any) => s + (t.travel_time_minutes || 0), 0);
      const totalCost = (tickets || []).reduce(
        (s, t: any) => s + (Number(t.total_cost) || Number(t.labor_cost) || 0) + (Number(t.parts_cost) || 0),
        0,
      );

      const summary = {
        period_start: since.toISOString().slice(0, 10),
        period_end: new Date().toISOString().slice(0, 10),
        tickets_closed: count,
        total_minutes: totalMin,
        travel_minutes: travelMin,
        total_cost_eur: Math.round(totalCost * 100) / 100,
        avg_minutes_per_ticket: Math.round(totalMin / count),
      };

      if (dryRun) {
        results.push({ tech: `${tech.first_name} ${tech.last_name}`, ...summary, dry_run: true });
        processed++;
        continue;
      }

      // Salva come feedback type=weekly_summary (riusa la tabella esistente)
      const { error: insErr } = await supabase.from("tecnico_app_feedback").insert({
        employee_id: tech.id,
        user_id: tech.user_id,
        category: "weekly_summary",
        message: `📊 Riepilogo ${summary.period_start} → ${summary.period_end}\n` +
          `• Ticket chiusi: ${count}\n` +
          `• Tempo lavoro: ${Math.round(totalMin / 60)}h ${totalMin % 60}m\n` +
          `• Tempo viaggio: ${Math.round(travelMin / 60)}h ${travelMin % 60}m\n` +
          `• Media per ticket: ${summary.avg_minutes_per_ticket} min\n` +
          `• Costo totale: €${summary.total_cost_eur}`,
      });
      if (insErr) console.error(`[weekly-tech-summary] insert error for ${tech.first_name}:`, insErr);

      if (!insErr) {
        processed++;
        results.push({ tech: `${tech.first_name} ${tech.last_name}`, ...summary });
      }
    }

    return new Response(JSON.stringify({ ok: true, processed, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[weekly-tech-summary] error:", err);
    return new Response(JSON.stringify({ ok: false, error: err?.message || String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});