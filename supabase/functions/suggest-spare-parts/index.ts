import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { ticketId } = await req.json();
    if (!ticketId) {
      return new Response(JSON.stringify({ error: "ticketId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get ticket with machine info
    const { data: ticket, error: ticketError } = await supabase
      .from("tickets")
      .select("id, subject, description, machine_id, machine:machines(id, brand, model, serial_number, machine_model_id)")
      .eq("id", ticketId)
      .single();

    if (ticketError || !ticket) {
      return new Response(JSON.stringify({ error: "Ticket not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const machine = (ticket as any).machine;
    if (!machine) {
      return new Response(JSON.stringify({ error: "No machine linked to ticket" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get model parts (part-list)
    let modelParts: any[] = [];
    if (machine.machine_model_id) {
      const { data: parts } = await supabase
        .from("model_parts")
        .select("id, part_number, description, category, is_consumable, avg_lifespan_pages")
        .eq("model_id", machine.machine_model_id)
        .limit(50);
      modelParts = parts || [];
    }

    // Get historical parts used on this machine
    const { data: history } = await supabase
      .from("machine_consumable_parts")
      .select("consumable_id, quantity, installed_at, notes, consumable:consumables(name, sku, part_number)")
      .eq("machine_id", machine.id)
      .order("installed_at", { ascending: false })
      .limit(20);

    // Build AI prompt
    const prompt = `Sei un esperto tecnico di macchine per ufficio (stampanti, multifunzione, fotocopiatrici).

MACCHINA: ${machine.brand} ${machine.model} (S/N: ${machine.serial_number})

PROBLEMA SEGNALATO: ${ticket.subject}
${ticket.description ? `DETTAGLI: ${ticket.description}` : ""}

PART-LIST DEL MODELLO (codici disponibili):
${modelParts.length > 0
  ? modelParts.map(p => `- ${p.part_number}: ${p.description} (${p.category || "generico"}${p.is_consumable ? ", consumabile" : ""})`).join("\n")
  : "Nessuna part-list disponibile"}

STORICO RICAMBI GIÀ USATI SU QUESTA MACCHINA:
${history && history.length > 0
  ? history.map(h => {
      const c = (h as any).consumable;
      return `- ${c?.part_number || c?.sku || "N/A"}: ${c?.name || "Sconosciuto"} (${h.installed_at ? new Date(h.installed_at).toLocaleDateString("it-IT") : "data N/A"})`;
    }).join("\n")
  : "Nessuno storico disponibile"}

In base al problema descritto e alla macchina, suggerisci i ricambi più probabilmente necessari.
Rispondi SOLO con un JSON array di oggetti con questi campi:
- part_number: codice ricambio (dalla part-list se disponibile)
- description: descrizione del ricambio
- reason: motivazione breve (max 2 frasi)
- confidence: livello di confidenza ("alta", "media", "bassa")
- category: categoria (es. "fusore", "rullo", "toner", "alimentazione", "pulizia")

Suggerisci massimo 5 ricambi, ordinati per rilevanza. Se non hai informazioni sufficienti, rispondi con un array vuoto [].`;

    // Call OpenAI
    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${Deno.env.get("OPENAI_API_KEY") || ""}`,
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 1500,
      }),
    });

    if (!aiResponse.ok) {
      console.error("AI API error:", await aiResponse.text());
      return new Response(JSON.stringify({ error: "AI service unavailable", suggestions: [] }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const aiContent = aiData.choices?.[0]?.message?.content || "[]";

    // Parse JSON from AI response
    let suggestions: any[] = [];
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = aiContent.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        suggestions = JSON.parse(jsonMatch[0]);
      }
    } catch (e) {
      console.error("Failed to parse AI response:", e, aiContent);
    }

    // Match suggestions with warehouse inventory
    for (const s of suggestions) {
      if (s.part_number) {
        const { data: inv } = await supabase
          .from("consumables")
          .select("id, name, sku, warehouse_inventory(quantity, warehouse:warehouses(id, name, warehouse_type, assigned_employee_id))")
          .or(`part_number.eq.${s.part_number},sku.eq.${s.part_number}`)
          .limit(1)
          .maybeSingle();

        if (inv) {
          s.consumable_id = inv.id;
          s.consumable_name = inv.name;
          const inventories = (inv as any).warehouse_inventory || [];
          s.stock = inventories.reduce((sum: number, i: any) => sum + (i.quantity || 0), 0);
          s.warehouses = inventories.map((i: any) => ({
            id: i.warehouse?.id,
            name: i.warehouse?.name,
            type: i.warehouse?.warehouse_type,
            assigned_employee_id: i.warehouse?.assigned_employee_id,
            quantity: i.quantity,
          }));
          // Calcolo quantità presente nei furgoni (per pre-partenza)
          s.in_van_quantity = inventories
            .filter((i: any) => i.warehouse?.warehouse_type === "furgone")
            .reduce((sum: number, i: any) => sum + (i.quantity || 0), 0);
        }
      }
    }

    return new Response(JSON.stringify({ suggestions }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in suggest-spare-parts:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error", suggestions: [] }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
