import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { machine_model, machine_brand, company_id } = await req.json();
    
    if (!machine_model) {
      return new Response(JSON.stringify({ error: "machine_model is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const openaiKey = Deno.env.get("OPENAI_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch verified solutions for this model (limit 50)
    let query = supabase
      .from("ai_learned_solutions")
      .select("problem_description, solution_summary, detailed_steps, problem_keywords, machine_brand, machine_model, company_id")
      .eq("machine_model", machine_model)
      .eq("is_verified", true)
      .limit(50);
    if (company_id) query = query.eq("company_id", company_id);
    const { data: solutions, error: solError } = await query;

    if (solError) throw solError;
    if (!solutions || solutions.length < 3) {
      return new Response(JSON.stringify({ error: "Servono almeno 3 soluzioni verificate per generare un articolo" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const brand = machine_brand || solutions[0]?.machine_brand || "N/D";
    const resolvedCompanyId = company_id || solutions[0]?.company_id || null;

    // Build solutions text for prompt
    const solutionsText = solutions.map((s, i) => 
      `${i + 1}. PROBLEMA: ${s.problem_description}\n   SOLUZIONE: ${s.solution_summary}${s.detailed_steps ? `\n   DETTAGLI: ${s.detailed_steps}` : ""}`
    ).join("\n\n");

    // Collect all keywords
    const allKeywords = new Set<string>();
    solutions.forEach(s => {
      if (s.problem_keywords) s.problem_keywords.forEach((k: string) => allKeywords.add(k.toLowerCase()));
    });

    const systemPrompt = `Sei un esperto tecnico di stampanti e multifunzione. Genera un articolo tecnico completo in italiano per la Knowledge Base dei tecnici di assistenza.

L'articolo deve essere in formato Markdown con questa struttura:

## Panoramica
Breve descrizione del modello e delle sue caratteristiche principali.

## Problemi Frequenti

### 1. [Categoria Problema]
**Sintomi:** descrizione dei sintomi
**Diagnosi:** come identificare il problema
**Soluzione passo-passo:**
1. Primo passo
2. Secondo passo
...
**Parti di ricambio:** eventuali parti coinvolte

(ripeti per ogni categoria di problema identificata dalle soluzioni)

## Manutenzione Preventiva
Consigli per prevenire i problemi più comuni.

## Note Tecniche
Informazioni aggiuntive utili per il tecnico.

REGOLE:
- Raggruppa problemi simili in categorie logiche (inceppamenti, qualità stampa, errori, rete, ecc.)
- Arricchisci le soluzioni con dettagli tecnici quando possibile
- Usa un linguaggio tecnico ma chiaro
- Includi avvertenze di sicurezza dove necessario
- NON inventare codici errore o procedure non basate sulle soluzioni fornite`;

    const userPrompt = `Genera un articolo KB completo per il modello: ${brand} ${machine_model}

Basandoti sulle seguenti ${solutions.length} soluzioni verificate dai nostri tecnici:

${solutionsText}`;

    // Call OpenAI
    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 4000,
        temperature: 0.3,
      }),
    });

    if (!aiResponse.ok) {
      const errText = await aiResponse.text();
      console.error("OpenAI error:", aiResponse.status, errText);
      throw new Error(`AI error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const articleContent = aiData.choices?.[0]?.message?.content;

    if (!articleContent) throw new Error("No content generated");

    const title = `Guida Troubleshooting - ${brand} ${machine_model}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    // Check if article already exists for this model
    const { data: existing } = await supabase
      .from("knowledge_base_articles")
      .select("id")
      .contains("related_machine_models", [machine_model])
      .eq("category", "troubleshooting")
      .limit(1);

    let articleId: string;

    if (existing && existing.length > 0) {
      // Update existing
      const { error: updateErr } = await supabase
        .from("knowledge_base_articles")
        .update({
          title,
          slug,
          content: articleContent,
          excerpt: `Guida completa per la risoluzione dei problemi più comuni del ${brand} ${machine_model}. Basata su ${solutions.length} soluzioni verificate.`,
          tags: ["troubleshooting", "guida-tecnica", brand.toLowerCase()],
          keywords: Array.from(allKeywords).slice(0, 20),
          related_machine_brands: [brand],
          related_machine_models: [machine_model],
          is_draft: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing[0].id);
      if (updateErr) throw updateErr;
      articleId = existing[0].id;
    } else {
      // Insert new
      const { data: inserted, error: insertErr } = await supabase
        .from("knowledge_base_articles")
        .insert({
          title,
          slug,
          content: articleContent,
          excerpt: `Guida completa per la risoluzione dei problemi più comuni del ${brand} ${machine_model}. Basata su ${solutions.length} soluzioni verificate.`,
          category: "troubleshooting",
          subcategory: brand,
          tags: ["troubleshooting", "guida-tecnica", brand.toLowerCase()],
          keywords: Array.from(allKeywords).slice(0, 20),
          related_machine_brands: [brand],
          related_machine_models: [machine_model],
          is_draft: true,
          is_internal: true,
          is_public: false,
          company_id: resolvedCompanyId,
        })
        .select("id")
        .single();
      if (insertErr) throw insertErr;
      articleId = inserted.id;
    }

    return new Response(JSON.stringify({ 
      success: true, 
      article_id: articleId,
      solutions_used: solutions.length,
      title 
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-kb-articles error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
