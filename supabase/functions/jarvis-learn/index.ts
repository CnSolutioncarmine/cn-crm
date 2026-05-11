// Jarvis learn: estrae fatti durevoli da una conversazione e li salva in jarvis_user_memory.
// Usa Lovable AI Gateway (Gemini flash) con tool-calling per output strutturato.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";

const SYSTEM = `Sei un estrattore di fatti durevoli per l'assistente Jarvis di CN Solution Srl.
Leggi la conversazione e, SOLO se ci sono informazioni che vale la pena ricordare per le PROSSIME conversazioni con lo stesso utente, restituisci un array di memorie.

Cosa salvare:
- preferenze di lavoro dell'utente (es. "preferisce Kyocera per studi piccoli")
- fatti su clienti specifici menzionati (es. "Cliente Rossi ha sede a Milano e usa solo B/N")
- procedure/regole personali ("firma sempre come Marco/CN Solution")
- workflow ricorrenti

Cosa NON salvare:
- domande generiche, saluti, dati già pubblici
- informazioni temporanee ("oggi…")
- duplicati di memorie già esistenti

Per ogni memoria fornisci kind, subject (breve), content (frase compiuta in italiano), confidence (0-1).
Massimo 5 memorie. Se non c'è nulla da salvare, restituisci array vuoto.`;

const TOOL = {
  type: "function",
  function: {
    name: "save_memories",
    description: "Salva fatti durevoli estratti dalla conversazione",
    parameters: {
      type: "object",
      properties: {
        memories: {
          type: "array",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["fact", "preference", "client_note", "workflow"] },
              subject: { type: "string" },
              content: { type: "string" },
              confidence: { type: "number" },
            },
            required: ["kind", "content", "confidence"],
          },
        },
        summary: { type: "string", description: "Riassunto in 1 frase della conversazione" },
      },
      required: ["memories"],
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
    const { data: u } = await userClient.auth.getUser();
    const userId = u.user?.id;
    if (!userId) return new Response(JSON.stringify({ error: "Non autenticato" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const body = await req.json();
    const conversationId = String(body.conversation_id || "");
    if (!conversationId) return new Response(JSON.stringify({ error: "conversation_id richiesto" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const svc = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Verifica ownership
    const { data: conv } = await svc.from("jarvis_conversations").select("id, user_id, summary").eq("id", conversationId).maybeSingle();
    if (!conv || conv.user_id !== userId) return new Response(JSON.stringify({ error: "Non autorizzato" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Carica messaggi
    const { data: msgs } = await svc.from("jarvis_messages").select("role, content").eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(40);
    const transcript = (msgs ?? []).filter((m: any) => m.content).map((m: any) => `${m.role.toUpperCase()}: ${String(m.content).slice(0, 600)}`).join("\n");
    if (!transcript || transcript.length < 80) return new Response(JSON.stringify({ ok: true, skipped: "too_short" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Carica memorie esistenti per evitare duplicati
    const { data: existing } = await svc.from("jarvis_user_memory").select("kind, subject, content").eq("user_id", userId).limit(50);
    const existingTxt = (existing ?? []).map((m: any) => `- [${m.kind}] ${m.subject ?? ""}: ${m.content}`).join("\n") || "(nessuna memoria precedente)";

    // Chiamata Gemini
    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `MEMORIE GIÀ ESISTENTI:\n${existingTxt}\n\nCONVERSAZIONE:\n${transcript}\n\nEstrai eventuali nuove memorie (no duplicati).` },
        ],
        tools: [TOOL],
        tool_choice: { type: "function", function: { name: "save_memories" } },
      }),
    });
    if (!aiResp.ok) {
      const t = await aiResp.text();
      console.error("AI gateway error", aiResp.status, t);
      return new Response(JSON.stringify({ error: `AI ${aiResp.status}` }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const aiJson = await aiResp.json();
    const tc = aiJson.choices?.[0]?.message?.tool_calls?.[0];
    let parsed: any = { memories: [], summary: null };
    try { parsed = JSON.parse(tc?.function?.arguments || "{}"); } catch {}
    const newMems = Array.isArray(parsed.memories) ? parsed.memories : [];

    let inserted = 0;
    for (const m of newMems.slice(0, 5)) {
      if (!m.content || !m.kind) continue;
      // Dedup soft per (kind, subject, primi 60 char content)
      const sig = String(m.content).slice(0, 60).toLowerCase();
      const dup = (existing ?? []).some((e: any) => e.kind === m.kind && (e.content ?? "").toLowerCase().includes(sig));
      if (dup) continue;
      await svc.from("jarvis_user_memory").insert({
        user_id: userId,
        kind: m.kind,
        subject: m.subject ? String(m.subject).slice(0, 200) : null,
        content: String(m.content).slice(0, 1000),
        confidence: typeof m.confidence === "number" ? Math.max(0, Math.min(1, m.confidence)) : 0.7,
        pinned: false,
      });
      inserted++;
    }

    if (parsed.summary) {
      await svc.from("jarvis_conversations").update({ summary: String(parsed.summary).slice(0, 300) }).eq("id", conversationId);
    }

    return new Response(JSON.stringify({ ok: true, inserted, summary: parsed.summary ?? null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("jarvis-learn", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Errore" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});