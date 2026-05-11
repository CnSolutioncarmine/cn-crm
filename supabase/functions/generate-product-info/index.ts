import "https://deno.land/x/xhr@0.1.0/mod.ts";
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
    const { brand, model, category, type } = await req.json();

    if (!model) {
      return new Response(
        JSON.stringify({ error: "Model is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({ error: "OPENAI_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let prompt = "";
    
    if (type === "description") {
      const categoryDescriptions: Record<string, string> = {
        stampante: "stampante/multifunzione",
        computer: "computer/notebook",
        server_networking: "server o dispositivo di rete",
        cancelleria: "materiale da ufficio",
        software: "software/licenza"
      };
      
      prompt = `Genera una descrizione professionale e concisa (massimo 150 parole) in italiano per il seguente prodotto:
Marca: ${brand || "Non specificata"}
Modello: ${model}
Categoria: ${categoryDescriptions[category] || category}

La descrizione deve includere le caratteristiche principali, i punti di forza e l'uso ideale del prodotto. Scrivi solo la descrizione, senza titoli o prefissi.`;
    } else if (type === "sku") {
      prompt = `Trova il codice EAN/UPC reale per il seguente prodotto:
Marca: ${brand || "Non specificata"}
Modello: ${model}
Categoria: ${category}

IMPORTANTE: Devi restituire SOLO il codice EAN/UPC numerico reale del prodotto (13 o 12 cifre).
Se non conosci il codice EAN reale di questo specifico prodotto, rispondi con "NON_TROVATO".
Non inventare codici. Restituisci SOLO il codice numerico o "NON_TROVATO", senza altre parole.`;
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [
          {
            role: "user",
            content: prompt
          }
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API error:", errorText);
      return new Response(
        JSON.stringify({ error: "Failed to generate content" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const generatedContent = data.choices?.[0]?.message?.content?.trim() || "";

    return new Response(
      JSON.stringify({ 
        success: true, 
        content: generatedContent,
        type 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});