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
    const { modelName, category, specs, type } = await req.json();

    if (!specs) {
      return new Response(JSON.stringify({ error: "Nessuna specifica fornita" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    let systemPrompt: string;

    if (type === "description") {
      systemPrompt = `Sei un esperto tecnico commerciale italiano. Il tuo compito è generare una DESCRIZIONE SINTETICA DISCORSIVA di un prodotto per preventivi commerciali.

Regole FONDAMENTALI:
- Scrivi SOLO un paragrafo discorsivo continuo, massimo 5 righe
- VIETATO usare bullet point (•), elenchi puntati, trattini (-) o qualsiasi forma di lista
- NON elencare specifiche tecniche puntuali (velocità esatte, formati, numeri di fogli, connettività): quelle vanno nella "Sintesi Scheda Tecnica" che è una sezione SEPARATA
- Concentrati su: posizionamento del prodotto, vantaggi per il cliente, ambito di utilizzo ideale, punti di forza generali
- Usa un tono commerciale persuasivo ma professionale
- Scrivi in italiano con frasi complete e fluide
- Esempio corretto: "Multifunzione laser a colori ad alte prestazioni, progettata per gruppi di lavoro medio-grandi che necessitano di affidabilità e produttività costante. Grazie alla sua architettura robusta e alle funzionalità avanzate di gestione documentale, consente di ottimizzare i flussi di lavoro quotidiani riducendo i tempi operativi. La soluzione ideale per ambienti professionali che richiedono qualità di stampa eccellente e costi di gestione contenuti."
- Esempio SBAGLIATO (da NON fare): "• Velocità 40 ppm b/n\n• Scanner ADF 50 fogli\n• Cassetto 250ff"`;
    } else {
      systemPrompt = `Sei un esperto tecnico commerciale italiano. Il tuo compito è generare una SINTESI SCHEDA TECNICA concisa e professionale da inserire nei preventivi.

Regole:
- Usa BULLET POINT (•) per ogni caratteristica
- Massimo 6-8 bullet point
- Elenca SOLO le caratteristiche più rilevanti e commercialmente significative
- Includi: velocità, formato, funzionalità principali, connettività, capacità carta
- NON includere informazioni ovvie o ridondanti
- Scrivi in italiano
- Ogni bullet deve essere conciso (una riga)
- Esempio di output:
"• Multifunzione laser A4 a colori
• Velocità: 40 ppm b/n, 38 ppm colore
• Stampa fronte/retro automatica
• Scanner ADF 50 fogli
• Connettività: USB 3.0, Ethernet Gigabit, Wi-Fi Direct
• Cassetto 250ff + bypass 100ff, espandibile fino a 850ff"`;
    }

    const action = type === "description" ? "la descrizione sintetica per il preventivo" : "la sintesi scheda tecnica per il preventivo";
    const userPrompt = `Modello: ${modelName || "N/D"}
Categoria: ${category || "N/D"}

Specifiche tecniche complete:
${specs}

Genera ${action}.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Troppi tentativi, riprova tra qualche secondo" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Crediti AI esauriti, ricarica il tuo workspace" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const summary = data.choices?.[0]?.message?.content?.trim() || "";

    return new Response(JSON.stringify({ summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-specs-summary error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
