import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { subject, description, contractType, warrantyActive, warrantyType } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build warranty rules for prompt
    let warrantyRules = "";
    if (warrantyActive) {
      warrantyRules = `
REGOLE GARANZIA (PRIORITARIE):
- La macchina ha una GARANZIA ATTIVA di tipo "${warrantyType || "Hardware"}".
- Gli interventi HARDWARE (guasti meccanici, inceppamenti, qualità stampa, sostituzione componenti, errori hardware, codici di errore, difetti, sostituzione ricambi, manutenzione, toner/drum) sono COPERTI dalla garanzia → billable: false, e nella reason specifica "Coperto da garanzia".
- Gli interventi SOFTWARE (installazione driver, configurazione scansione, problemi firmware, configurazione email, configurazione rete, installazione software, formazione utente, spostamento macchina) restano SEMPRE A PAGAMENTO anche con garanzia attiva → billable: true, e nella reason specifica "La garanzia non copre interventi software".
`;
    }

    const systemPrompt = `Sei un esperto di assistenza tecnica per stampanti e multifunzione. Il tuo compito è analizzare l'oggetto e la descrizione di un ticket di assistenza e determinare se l'intervento è coperto dal contratto/garanzia o se è a pagamento.
${warrantyRules}
REGOLE CONTRATTO:
- L'assistenza HARDWARE è COPERTA dal contratto: guasti meccanici, inceppamenti carta, problemi di qualità stampa, scanner che non funziona, sostituzione componenti usurati, manutenzione ordinaria, sostituzione toner/drum, problemi di alimentazione carta, errori hardware.
- La configurazione SOFTWARE è SEMPRE A PAGAMENTO: installazione driver su nuovo PC, configurazione scanner su rete, configurazione email per scan-to-email, installazione software di stampa, configurazione nuovo utente, spostamento/reinstallazione macchina, formazione utente, configurazione pull-print, integrazione con nuovi sistemi.
- Se il contratto è di tipo "carnet_ore", l'intervento scala sempre dal carnet (sia hardware che software).
- In caso di dubbio, considera l'intervento come coperto dal contratto (billable: false).

Tipo contratto attuale: ${contractType || "nessuno"}

Usa la funzione classify_billing per rispondere.`;

    const userPrompt = `Oggetto: ${subject}\nDescrizione: ${description || "Nessuna descrizione fornita"}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "classify_billing",
              description: "Classifica se un intervento tecnico è a pagamento o coperto dal contratto/garanzia",
              parameters: {
                type: "object",
                properties: {
                  billable: {
                    type: "boolean",
                    description: "true se l'intervento è a pagamento, false se è coperto dal contratto o dalla garanzia",
                  },
                  reason: {
                    type: "string",
                    description: "Breve spiegazione della classificazione in italiano (max 50 parole)",
                  },
                },
                required: ["billable", "reason"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "classify_billing" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Limite richieste AI raggiunto, riprova tra poco." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Crediti AI esauriti." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      throw new Error("No tool call in AI response");
    }

    const result = JSON.parse(toolCall.function.arguments);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("classify-ticket-billing error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
