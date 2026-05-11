// Phase 5: Eval automatico settimanale - Gemini judge sulle gold questions
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";

function svc() { return createClient(SUPABASE_URL, SERVICE_ROLE); }

async function runJarvis(question: string): Promise<{ answer: string; tools: string[]; latency_ms: number }> {
  const t0 = Date.now();
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-5-mini",
      messages: [
        { role: "system", content: "Sei Jarvis, assistente CN Solution. Rispondi in italiano in modo conciso." },
        { role: "user", content: question },
      ],
    }),
  });
  const j = await r.json();
  return {
    answer: j.choices?.[0]?.message?.content || "",
    tools: [],
    latency_ms: Date.now() - t0,
  };
}

async function judge(question: string, expected: string | null, answer: string): Promise<{ score: number; notes: string }> {
  const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: "Sei un giudice rigoroso che valuta la qualità di risposte di un assistente AI commerciale/tecnico in italiano. Restituisci JSON {score: 0-100, notes: stringa breve}." },
        { role: "user", content: `Domanda: ${question}\n${expected ? `Risposta attesa: ${expected}\n` : ""}Risposta del modello: ${answer}\n\nValuta accuratezza, completezza, tono professionale. Rispondi SOLO JSON.` },
      ],
      response_format: { type: "json_object" },
    }),
  });
  const j = await r.json();
  try {
    const parsed = JSON.parse(j.choices?.[0]?.message?.content || "{}");
    return { score: Math.max(0, Math.min(100, Number(parsed.score) || 0)), notes: String(parsed.notes || "") };
  } catch { return { score: 0, notes: "judge parse error" }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const s = svc();
    const { data: questions } = await s.from("jarvis_eval_questions").select("*").eq("enabled", true).limit(50);
    if (!questions?.length) return new Response(JSON.stringify({ ok: true, message: "Nessuna gold question" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const batchId = crypto.randomUUID();
    const results: any[] = [];
    for (const q of questions) {
      const run = await runJarvis(q.question);
      const j = await judge(q.question, q.expected_answer, run.answer);
      const row = {
        question_id: q.id, run_batch_id: batchId, model: "gpt-5-mini",
        answer: run.answer.slice(0, 4000), score: j.score, judge_notes: j.notes,
        tools_used: run.tools, latency_ms: run.latency_ms,
      };
      await s.from("jarvis_eval_runs").insert(row);
      results.push({ q: q.question.slice(0, 60), score: j.score });
    }
    const avg = results.reduce((a, r) => a + r.score, 0) / results.length;
    return new Response(JSON.stringify({ ok: true, batch_id: batchId, count: results.length, avg_score: Math.round(avg), results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "err" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});