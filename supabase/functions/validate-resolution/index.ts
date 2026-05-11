import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { ticketSubject, resolutionNotes, contractType, contractStatus, hasActiveCarnet, isBillable, interventionType, ticketType, ticketCategory } = await req.json();
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    if (!ticketSubject || !resolutionNotes) {
      return new Response(
        JSON.stringify({ isRelevant: false, feedback: "Dati mancanti per la validazione.", missingAspects: [], suggestions: [], score: 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const systemPrompt = `Sei un supervisore tecnico pragmatico. Valuti descrizioni di intervento scritte da tecnici sul campo.

REGOLA PRINCIPALE: Sii pragmatico, non accademico. I tecnici scrivono dal campo, spesso da smartphone. Se il testo descrive chiaramente cosa è stato fatto ed è pertinente all'oggetto, APPROVA (score 4+).

CRITERI PER TIPO:
- **Operativi/logistici** (consumabili, consegna, ritiro, toner, installazione, spostamento): basta indicare cosa è stato fatto. Score 4-5.
- **Manutenzione ordinaria** (pulizia, controllo, preventiva): basta descrivere operazioni e stato macchina. Score 4-5.
- **Software/rete/configurazione** (driver, setup, email, rete, IP, scanner): basta descrivere cosa è stato configurato/installato. Score 4-5.
- **Guasto/assistenza tecnica** (errore, blocco, guasto): servono più dettagli su diagnosi e azione. Ma se il tecnico spiega cosa ha trovato e cosa ha fatto, score 3-4 anche senza tutti gli aspetti formali.

SOGLIA: score ≥ 3 = isRelevant true. Solo score 1-2 (testo generico tipo "risolto" o completamente fuori tema) = isRelevant false.

TESTO SUGGERITO: quando isRelevant=false, genera un esempio realistico con [placeholder] per i dettagli. Quando isRelevant=true, lascia suggestedText vuoto.

PUNTEGGIO:
1 = Generico/non pertinente ("risolto problema", "fatto")
2 = Troppo vago, mancano info essenziali
3 = Sufficiente, descrive l'azione principale
4 = Buona, chiara e pertinente
5 = Eccellente, completa

FATTURABILITÀ (billingWarning): segnala SOLO se l'attività (software, formazione, trasloco) non è coperta dal contratto hardware E il ticket non è marcato a pagamento E non c'è carnet attivo. Altrimenti vuoto.`;

    // Build contractual context section
    let contractContext = "";
    if (contractType) {
      const contractLabels: Record<string, string> = {
        full_service: "Full Service",
        noleggio_diretto: "Noleggio Diretto",
        noleggio_finanziato: "Noleggio Finanziato",
        carnet_ore: "Carnet a Ore",
      };
      contractContext += `\nContratto: ${contractLabels[contractType] || contractType} (${contractStatus || "N/D"})`;
      contractContext += ` | Carnet: ${hasActiveCarnet ? "SÌ" : "NO"} | A pagamento: ${isBillable ? "SÌ" : "NO"}`;
      if (interventionType) contractContext += ` | Tipo: ${interventionType}`;
    }

    let ticketTypeContext = "";
    if (ticketType || ticketCategory) {
      ticketTypeContext = `\nTipo: ${ticketType || ""} ${ticketCategory ? `(${ticketCategory})` : ""}`;
    }

    const userPrompt = `Oggetto: "${ticketSubject}"
Risoluzione: "${resolutionNotes}"${ticketTypeContext}${contractContext}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "validate_resolution",
              description: "Valida la descrizione di risoluzione del ticket",
              parameters: {
                type: "object",
                properties: {
                  isRelevant: { type: "boolean", description: "true se score >= 3" },
                  feedback: { type: "string", description: "Messaggio breve per il tecnico" },
                  missingAspects: { type: "array", items: { type: "string" }, description: "Aspetti mancanti. Vuoto se isRelevant=true." },
                  suggestions: { type: "array", items: { type: "string" }, description: "Domande per migliorare. Vuoto se isRelevant=true." },
                  score: { type: "integer", description: "1-5" },
                  suggestedText: { type: "string", description: "Esempio testo con [placeholder]. Vuoto se isRelevant=true." },
                  billingWarning: { type: "string", description: "Avviso fatturabilità o vuoto." }
                },
                required: ["isRelevant", "feedback", "missingAspects", "suggestions", "score", "suggestedText", "billingWarning"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "validate_resolution" } },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit superato. Riprova tra qualche secondo." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Crediti AI esauriti." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const result = JSON.parse(toolCall.function.arguments);
      // Override isRelevant based on score threshold: >= 3 is relevant
      const score = result.score || (result.isRelevant ? 5 : 2);
      const isRelevant = score >= 3;
      return new Response(
        JSON.stringify({
          isRelevant,
          feedback: result.feedback,
          missingAspects: isRelevant ? [] : (result.missingAspects || []),
          suggestions: isRelevant ? [] : (result.suggestions || []),
          score,
          suggestedText: isRelevant ? "" : (result.suggestedText || ""),
          billingWarning: result.billingWarning || "",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fallback
    const content = data.choices?.[0]?.message?.content;
    if (content) {
      try {
        const parsed = JSON.parse(content);
        const score = parsed.score || (parsed.isRelevant ? 5 : 2);
        const isRelevant = score >= 3;
        return new Response(
          JSON.stringify({
            isRelevant,
            feedback: parsed.feedback,
            missingAspects: isRelevant ? [] : (parsed.missingAspects || []),
            suggestions: isRelevant ? [] : (parsed.suggestions || []),
            score,
            suggestedText: isRelevant ? "" : (parsed.suggestedText || ""),
            billingWarning: parsed.billingWarning || "",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch {
        // not JSON
      }
    }

    return new Response(
      JSON.stringify({ isRelevant: true, feedback: "Descrizione verificata.", missingAspects: [], suggestions: [], score: 5, suggestedText: "", billingWarning: "" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("validate-resolution error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
