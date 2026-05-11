// Jarvis feedback: rating 👍/👎 con eventuale correzione.
// - Salva feedback (unique per (message_id, user_id))
// - Se 👎 con correzione → crea memoria 'workflow' pinned
// - Aggiorna success_count/failure_count su ai_learned_solutions linkate via jarvis_kb_hits
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser();
    const userId = u.user?.id;
    if (!userId) return new Response(JSON.stringify({ error: "Non autenticato" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const messageId = String(body.message_id || "");
    const rating = body.rating === "down" ? "down" : body.rating === "up" ? "up" : null;
    const correction = body.correction ? String(body.correction).slice(0, 1000) : null;
    if (!messageId || !rating) return new Response(JSON.stringify({ error: "message_id e rating sono richiesti" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const svc = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Upsert feedback (unique per (message_id, user_id))
    await svc.from("jarvis_feedback").upsert({ message_id: messageId, user_id: userId, rating, correction }, { onConflict: "message_id,user_id" });

    // Aggiorna KB hit counts
    const { data: hits } = await svc.from("jarvis_kb_hits").select("solution_id").eq("message_id", messageId).eq("user_id", userId);
    if (hits && hits.length) {
      const ids = hits.map((h: any) => h.solution_id).filter(Boolean);
      if (ids.length) {
        const { data: sols } = await svc.from("ai_learned_solutions").select("id, success_count, failure_count").in("id", ids);
        for (const s of sols ?? []) {
          const sc = (s.success_count ?? 0) + (rating === "up" ? 1 : 0);
          const fc = (s.failure_count ?? 0) + (rating === "down" ? 1 : 0);
          await svc.from("ai_learned_solutions").update({ success_count: sc, failure_count: fc }).eq("id", s.id);
        }
      }
    }

    // Se 👎 con correzione → memoria workflow pinned per evitare ripetizione errore
    if (rating === "down" && correction) {
      const { data: msg } = await svc.from("jarvis_messages").select("content").eq("id", messageId).maybeSingle();
      const subject = (msg?.content ?? "").slice(0, 80);
      await svc.from("jarvis_user_memory").insert({
        user_id: userId,
        kind: "workflow",
        subject: "Correzione utente",
        content: `Quando ti viene chiesto qualcosa di simile a: "${subject}…", ricordati: ${correction}`,
        pinned: true,
        confidence: 0.95,
        source_message_id: messageId,
      });
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("jarvis-feedback", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Errore" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});