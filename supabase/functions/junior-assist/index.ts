import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface Body {
  ticket_id: string;
  message: string;
  history?: ChatMessage[];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) {
      return new Response(JSON.stringify({ error: "unauthenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as Body;
    if (!body?.ticket_id || !body?.message) {
      return new Response(JSON.stringify({ error: "missing fields" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load ticket context
    const { data: ticket } = await admin
      .from("tickets")
      .select(`
        id, ticket_number, subject, description, intervention_notes, status,
        company_id, machine_id, client_id,
        machine:machines(brand, model, serial_number),
        client:clients(company_name)
      `)
      .eq("id", body.ticket_id)
      .single();

    if (!ticket) throw new Error("ticket not found");

    // Find similar past tickets (verified solutions)
    const symptoms = `${(ticket as any).subject ?? ""} ${ticket.description ?? ""} ${(ticket as any).intervention_notes ?? ""}`
      .toLowerCase();
    const tokens = symptoms.split(/\s+/).filter((t) => t.length > 3).slice(0, 6);

    let similarQ = admin
      .from("ai_learned_solutions")
      .select("id, machine_brand, machine_model, problem_description, solution_summary, detailed_steps, success_count, source_ticket_id")
      .eq("company_id", ticket.company_id)
      .eq("is_verified", true)
      .limit(5);

    const machine: any = ticket.machine;
    if (machine?.brand) similarQ = similarQ.ilike("machine_brand", `%${machine.brand}%`);

    const { data: similar } = await similarQ;

    const filtered = (similar ?? [])
      .map((s) => {
        const text = `${s.problem_description ?? ""} ${s.solution_summary ?? ""}`.toLowerCase();
        const score = tokens.reduce((acc, t) => acc + (text.includes(t) ? 1 : 0), 0);
        return { ...s, _score: score };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, 3);

    const referencesBlock = filtered
      .map(
        (s, i) =>
          `[${i + 1}] ${s.machine_brand ?? ""} ${s.machine_model ?? ""} — ${s.problem_description ?? ""}\n   Soluzione: ${s.solution_summary ?? ""}\n   (verificata ${s.success_count ?? 0}x)`,
      )
      .join("\n\n") || "Nessun intervento simile trovato in archivio.";

    const systemPrompt = `Sei "Sara Junior", assistente AI per tecnici di assistenza fotocopiatori/stampanti.
Aiuti un tecnico junior che sta lavorando sul ticket #${ticket.ticket_number}.
Macchina: ${machine?.brand ?? "n/d"} ${machine?.model ?? ""} (S/N ${machine?.serial_number ?? "n/d"}).
Sintomi: ${(ticket as any).subject ?? ""}. ${ticket.description ?? ""}.

Interventi simili passati (usa come riferimento, citali con [n]):
${referencesBlock}

REGOLE:
- Risposta breve (max 6 righe) e operativa: passi concreti.
- Se la situazione richiede esperienza o rischio elettrico/meccanico, suggerisci di chiamare un tecnico senior.
- Se serve un ricambio, indicalo chiaramente.
- Italiano professionale.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...((body.history ?? []).slice(-6)),
      { role: "user", content: body.message },
    ];

    const aiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!aiKey) throw new Error("LOVABLE_API_KEY missing");

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiKey}` },
      body: JSON.stringify({ model: "google/gemini-2.5-flash", messages }),
    });
    if (!aiRes.ok) {
      const err = await aiRes.text();
      throw new Error(`AI gateway: ${aiRes.status} ${err.slice(0, 200)}`);
    }
    const aiJson = await aiRes.json();
    const reply = aiJson?.choices?.[0]?.message?.content ?? "(nessuna risposta)";

    const references = filtered.map((s, i) => ({
      idx: i + 1,
      brand: s.machine_brand,
      model: s.machine_model,
      problem: s.problem_description,
      summary: s.solution_summary,
      source_ticket_id: s.source_ticket_id,
    }));

    return new Response(JSON.stringify({ reply, references }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[junior-assist] error", e);
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});