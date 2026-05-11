import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, context, machineModel, machineBrand } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY");

    if (!lovableApiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Search for relevant knowledge base content
    let knowledgeContext = "";

    // Search learned solutions if we have machine info
    if (machineModel || machineBrand) {
      const searchTerms = messages.map((m: ChatMessage) => m.content).join(" ").toLowerCase();
      
      let solutionsQuery = supabase
        .from('ai_learned_solutions')
        .select('problem_description, solution_summary, detailed_steps, machine_brand, machine_model')
        .eq('is_verified', true)
        .limit(5);

      if (machineBrand) {
        solutionsQuery = solutionsQuery.ilike('machine_brand', `%${machineBrand}%`);
      }
      
      const { data: solutions } = await solutionsQuery;

      if (solutions && solutions.length > 0) {
        knowledgeContext += "\n\n## Soluzioni dalla Knowledge Base:\n";
        solutions.forEach((sol, idx) => {
          knowledgeContext += `\n### Soluzione ${idx + 1}: ${sol.problem_description}\n`;
          knowledgeContext += `**Macchina**: ${sol.machine_brand} ${sol.machine_model}\n`;
          knowledgeContext += `**Soluzione**: ${sol.solution_summary}\n`;
          if (sol.detailed_steps) {
            knowledgeContext += `**Passaggi**:\n${sol.detailed_steps}\n`;
          }
        });
      }
    }

    // Search knowledge base articles
    const lastUserMessage = messages.filter((m: ChatMessage) => m.role === 'user').pop()?.content || '';
    
    const { data: articles } = await supabase
      .from('knowledge_base')
      .select('title, content, category')
      .or(`title.ilike.%${lastUserMessage.slice(0, 50)}%,content.ilike.%${lastUserMessage.slice(0, 50)}%`)
      .limit(3);

    if (articles && articles.length > 0) {
      knowledgeContext += "\n\n## Articoli Knowledge Base:\n";
      articles.forEach((article) => {
        knowledgeContext += `\n### ${article.title}\n`;
        knowledgeContext += `${article.content?.slice(0, 500)}...\n`;
      });
    }

    // Search model manuals if we have model info
    if (machineModel) {
      const { data: manuals } = await supabase
        .from('model_manuals')
        .select('extracted_text, model:printer_models!inner(brand, model_name)')
        .ilike('model.model_name', `%${machineModel}%`)
        .not('extracted_text', 'is', null)
        .limit(1);

      if (manuals && manuals.length > 0 && manuals[0].extracted_text) {
        // Search for relevant sections in the manual
        const manualText = manuals[0].extracted_text as string;
        const searchTerms = lastUserMessage.toLowerCase().split(' ').filter(t => t.length > 3);
        
        // Find relevant paragraphs
        const paragraphs = manualText.split('\n\n');
        const relevantParagraphs = paragraphs
          .filter(p => searchTerms.some(term => p.toLowerCase().includes(term)))
          .slice(0, 3);

        if (relevantParagraphs.length > 0) {
          knowledgeContext += "\n\n## Dal Manuale Tecnico:\n";
          relevantParagraphs.forEach(p => {
            knowledgeContext += `${p.slice(0, 500)}...\n\n`;
          });
        }
      }
    }

    // Build system prompt
    const systemPrompt = `Sei un assistente tecnico AI specializzato in fotocopiatrici e stampanti multifunzione.

## Il tuo ruolo
- Aiuti i tecnici sul campo a risolvere problemi
- Fornisci procedure passo-passo chiare
- Interpreti codici errore
- Suggerisci parti di ricambio
- Indichi tempi stimati per le riparazioni

## Regole
1. Rispondi SEMPRE in italiano
2. Sii conciso e pratico - i tecnici sono sul campo
3. Usa elenchi numerati per le procedure
4. Se non sei sicuro, dillo chiaramente
5. Suggerisci di consultare il manuale per procedure critiche

${context ? `## Contesto dell'intervento:\n${context}` : ''}

${knowledgeContext ? `## Documentazione disponibile:${knowledgeContext}` : ''}

## Formato risposta
- Usa markdown per formattare
- Evidenzia le **parti importanti**
- Usa emoji per indicare ⚠️ avvisi, ✅ conferme, ❌ errori`;

    // Call Lovable AI Gateway
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "Non sono riuscito a elaborare la risposta.";

    return new Response(
      JSON.stringify({ content }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in technician-ai-assistant:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
