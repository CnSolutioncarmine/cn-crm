import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

const SYSTEM = `Sei un esperto tecnico di stampanti multifunzione. Estrai da un intervento risolto:
1. Una descrizione sintetica del problema (max 200 caratteri)
2. Un riassunto della soluzione applicata (max 300 caratteri)
3. Passi dettagliati riproducibili
4. 3-8 keyword italiane per ricerca
5. Confidence score 0-1 in base alla completezza dei dati
Rispondi solo con il tool call.`;

async function process(ticketId: string, supabase: any) {
  const { data: ticket } = await supabase.from("tickets").select(`
    id, ticket_number, subject, description, intervention_notes, intervention_type,
    parts_used, company_id, machine_id,
    machines(brand, model, serial_number)
  `).eq("id", ticketId).maybeSingle();

  if (!ticket || !ticket.intervention_notes) {
    return { skipped: true, reason: "no_notes" };
  }
  const m = ticket.machines || {};
  const brand = m.brand || "Generico";
  const model = m.model || "N/D";

  const userPrompt = `Marca: ${brand}\nModello: ${model}\nOggetto: ${ticket.subject}\nDescrizione: ${ticket.description || ""}\nNote intervento: ${ticket.intervention_notes}\nRicambi usati: ${JSON.stringify(ticket.parts_used || [])}`;

  const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: userPrompt },
      ],
      tool_choice: { type: "function", function: { name: "save_solution" } },
      tools: [{
        type: "function",
        function: {
          name: "save_solution",
          description: "Salva la soluzione estratta",
          parameters: {
            type: "object",
            properties: {
              problem_description: { type: "string" },
              solution_summary: { type: "string" },
              detailed_steps: { type: "string" },
              problem_keywords: { type: "array", items: { type: "string" } },
              confidence_score: { type: "number" },
            },
            required: ["problem_description", "solution_summary", "problem_keywords", "confidence_score"],
          },
        },
      }],
    }),
  });

  if (!aiRes.ok) throw new Error(`AI ${aiRes.status}: ${await aiRes.text()}`);
  const ai = await aiRes.json();
  const args = JSON.parse(ai.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments || "{}");

  const { data: ins, error } = await supabase.from("ai_learned_solutions").insert({
    company_id: ticket.company_id,
    machine_brand: brand,
    machine_model: model,
    problem_description: args.problem_description || ticket.subject,
    solution_summary: args.solution_summary || ticket.intervention_notes.slice(0, 300),
    detailed_steps: args.detailed_steps || ticket.intervention_notes,
    problem_keywords: args.problem_keywords || [],
    confidence_score: args.confidence_score ?? 0.7,
    source_ticket_id: ticket.id,
    source_type: "ticket_learning",
    review_status: "pending_review",
    auto_extracted_data: args,
  }).select("id").maybeSingle();
  if (error) throw error;
  return { ok: true, solution_id: ins?.id };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const body = await req.json().catch(() => ({}));
  const batchSize = body.batch || 5;

  const { data: jobs } = await supabase.from("kb_auto_learn_queue")
    .select("id, ticket_id").eq("status", "pending").order("created_at").limit(batchSize);

  const results: any[] = [];
  for (const j of jobs || []) {
    await supabase.from("kb_auto_learn_queue").update({ status: "processing", attempts: 1 }).eq("id", j.id);
    try {
      const r = await process(j.ticket_id, supabase);
      await supabase.from("kb_auto_learn_queue").update({ status: r.skipped ? "skipped" : "done", processed_at: new Date().toISOString() }).eq("id", j.id);
      results.push({ id: j.id, ...r });
    } catch (e: any) {
      await supabase.from("kb_auto_learn_queue").update({ status: "failed", last_error: String(e.message || e) }).eq("id", j.id);
      results.push({ id: j.id, error: String(e.message || e) });
    }
  }
  return new Response(JSON.stringify({ processed: results.length, results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
