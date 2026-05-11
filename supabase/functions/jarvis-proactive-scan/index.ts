// Jarvis Proactive Scan: genera insight per ogni utente attivo.
// Cron consigliato: ogni 15 minuti.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

type Insight = {
  user_id: string;
  company_id?: string | null;
  kind: string;
  severity: "low" | "medium" | "high";
  subject: string;
  body?: string;
  payload?: Record<string, unknown>;
  related_kind?: string;
  related_id?: string;
  suggested_prompt?: string;
  dedupe_key: string;
};

async function scanForUser(
  sb: ReturnType<typeof createClient>,
  user: { id: string; company_id: string | null; role: string | null }
): Promise<Insight[]> {
  const insights: Insight[] = [];
  const now = new Date();
  const in2h = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const ago7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const ago90d = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();

  const isCommercial = (user.role ?? "").toLowerCase().includes("commercial");

  // 1. Ticket SLA in scadenza < 2h (escluso commerciale)
  if (!isCommercial && user.company_id) {
    const { data } = await sb
      .from("tickets")
      .select("id,ticket_number,sla_due_at,client_id,priority,status,assigned_to")
      .eq("company_id", user.company_id)
      .not("status", "in", "(risolto,chiuso)")
      .not("sla_due_at", "is", null)
      .lt("sla_due_at", in2h)
      .gt("sla_due_at", now.toISOString())
      .limit(20);
    for (const t of data ?? []) {
      // Solo ticket dell'utente o non assegnati
      if (t.assigned_to && t.assigned_to !== user.id) continue;
      insights.push({
        user_id: user.id,
        company_id: user.company_id,
        kind: "sla_expiring",
        severity: "high",
        subject: `Ticket ${t.ticket_number}: SLA in scadenza`,
        body: `Scade alle ${new Date(t.sla_due_at as string).toLocaleString("it-IT", { hour: "2-digit", minute: "2-digit" })}`,
        related_kind: "ticket",
        related_id: t.id as string,
        suggested_prompt: `Aiutami a chiudere il ticket ${t.ticket_number}`,
        dedupe_key: `sla:${t.id}`,
      });
    }
  }

  // 2. Toner / maintenance kit critici (< 10%)
  if (!isCommercial && user.company_id) {
    const { data } = await sb
      .from("mps_device_cache")
      .select("id,toner_black,toner_cyan,toner_magenta,toner_yellow,maintenance_kit_level,client_id,model,serial")
      .eq("company_id", user.company_id)
      .or("toner_black.lt.10,toner_cyan.lt.10,toner_magenta.lt.10,toner_yellow.lt.10,maintenance_kit_level.lt.10")
      .limit(15);
    for (const d of data ?? []) {
      const lows: string[] = [];
      if ((d.toner_black ?? 100) < 10) lows.push(`K ${d.toner_black}%`);
      if ((d.toner_cyan ?? 100) < 10) lows.push(`C ${d.toner_cyan}%`);
      if ((d.toner_magenta ?? 100) < 10) lows.push(`M ${d.toner_magenta}%`);
      if ((d.toner_yellow ?? 100) < 10) lows.push(`Y ${d.toner_yellow}%`);
      if ((d.maintenance_kit_level ?? 100) < 10) lows.push(`MK ${d.maintenance_kit_level}%`);
      if (lows.length === 0) continue;
      insights.push({
        user_id: user.id,
        company_id: user.company_id,
        kind: "consumable_low",
        severity: "medium",
        subject: `${d.model ?? "Stampante"} ${d.serial ?? ""}: consumabili critici`,
        body: lows.join(" · "),
        related_kind: "mif",
        related_id: d.id as string,
        suggested_prompt: `Prepara ordine toner per la stampante ${d.serial}`,
        dedupe_key: `consumable:${d.id}`,
      });
    }
  }

  // 3. Preventivi inviati > 7 giorni senza follow-up (commerciale o admin)
  if (user.company_id) {
    const { data } = await sb
      .from("sales_commissions")
      .select("id,commission_number,status,client_id,created_at,agent_id")
      .eq("company_id", user.company_id)
      .in("status", ["inviato", "sent", "in_attesa", "draft"])
      .lt("created_at", ago7d)
      .limit(15);
    for (const c of data ?? []) {
      if (isCommercial && c.agent_id !== user.id) continue;
      insights.push({
        user_id: user.id,
        company_id: user.company_id,
        kind: "quote_stale",
        severity: "medium",
        subject: `Preventivo ${c.commission_number} fermo da > 7 giorni`,
        body: `Stato: ${c.status}. Follow-up consigliato.`,
        related_kind: "commission",
        related_id: c.id as string,
        suggested_prompt: `Prepara email di follow-up per il preventivo ${c.commission_number}`,
        dedupe_key: `quote_stale:${c.id}`,
      });
    }
  }

  // 4. Clienti silenti > 90 giorni (no interactions)
  if (user.company_id) {
    let q = sb
      .from("clients")
      .select("id,company_name,agent_id")
      .eq("company_id", user.company_id)
      .eq("status", "active")
      .limit(50);
    if (isCommercial) q = q.eq("agent_id", user.id);
    const { data: clients } = await q;
    if (clients && clients.length) {
      const ids = clients.map((c) => c.id as string);
      const { data: recent } = await sb
        .from("client_interactions")
        .select("client_id, created_at")
        .in("client_id", ids)
        .gte("created_at", ago90d);
      const recentSet = new Set((recent ?? []).map((r) => r.client_id));
      const silent = clients.filter((c) => !recentSet.has(c.id)).slice(0, 5);
      for (const c of silent) {
        insights.push({
          user_id: user.id,
          company_id: user.company_id,
          kind: "client_silent",
          severity: "low",
          subject: `${c.company_name}: nessun contatto da 90+ giorni`,
          body: "Suggerito un contatto commerciale.",
          related_kind: "client",
          related_id: c.id as string,
          suggested_prompt: `Mostrami lo storico del cliente ${c.company_name}`,
          dedupe_key: `silent:${c.id}`,
        });
      }
    }
  }

  return insights;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const sb = createClient(SUPABASE_URL, SERVICE_ROLE);
  let userIds: string[] = [];

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    if (body?.user_id) {
      userIds = [body.user_id];
    } else {
      // Tutti gli utenti che hanno aperto Jarvis nelle ultime 30 giorni
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await sb
        .from("jarvis_conversations")
        .select("user_id")
        .gte("updated_at", since);
      userIds = Array.from(new Set((data ?? []).map((r: any) => r.user_id)));
    }

    let totalGenerated = 0;
    for (const uid of userIds) {
      // Recupera company_id da employees e ruolo da user_roles
      const { data: emp } = await sb
        .from("employees")
        .select("company_id")
        .eq("user_id", uid)
        .maybeSingle();
      const { data: roles } = await sb
        .from("user_roles")
        .select("role")
        .eq("user_id", uid);
      const role = (roles ?? []).map((r: any) => r.role).join(",");

      const insights = await scanForUser(sb, {
        id: uid,
        company_id: (emp as any)?.company_id ?? null,
        role,
      });

      for (const ins of insights) {
        // Skip se già attivo (vincolo unique gestisce, ma evitiamo errori)
        const { error } = await sb.from("jarvis_insights").insert({
          ...ins,
          payload: ins.payload ?? {},
        });
        if (!error) totalGenerated++;
      }
    }

    return new Response(JSON.stringify({ ok: true, users_scanned: userIds.length, insights_generated: totalGenerated }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: any) {
    console.error("proactive-scan error", e);
    return new Response(JSON.stringify({ error: e?.message ?? "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
