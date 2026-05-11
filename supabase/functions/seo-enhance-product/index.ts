import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[SEO-ENHANCE] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('OPENAI_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    if (!lovableApiKey) {
      throw new Error("OPENAI_API_KEY not configured");
    }

    const body = await req.json().catch(() => ({}));
    const { 
      product_id = null,
      company_id = null,
      batch_size = 20,
      process_pending = true
    } = body;

    logStep('Starting SEO enhancement', { product_id, company_id, batch_size, process_pending });

    // Build query for products
    let query = supabase
      .from('products')
      .select('id, sku, name, description, brand, product_category, technical_specs')
      .eq('is_active', true);

    if (product_id) {
      query = query.eq('id', product_id);
    } else if (process_pending) {
      query = query.eq('seo_enhancement_pending', true);
      if (company_id) {
        query = query.eq('company_id', company_id);
      }
      query = query.limit(batch_size);
    } else if (company_id) {
      query = query.eq('company_id', company_id).is('seo_enhanced_at', null).limit(batch_size);
    } else {
      return new Response(
        JSON.stringify({ error: "product_id or company_id required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: products, error: queryError } = await query;

    if (queryError) {
      throw new Error(`Failed to fetch products: ${queryError.message}`);
    }

    logStep('Fetched products for SEO enhancement', { count: products?.length });

    if (!products || products.length === 0) {
      return new Response(
        JSON.stringify({ success: true, enhanced: 0, message: "Nessun prodotto da elaborare" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let enhanced = 0;
    let errors = 0;

    for (const product of products) {
      try {
        // Parse technical specs for additional context
        let techSpecs = {};
        try {
          if (product.technical_specs) {
            techSpecs = typeof product.technical_specs === 'string'
              ? JSON.parse(product.technical_specs)
              : product.technical_specs;
          }
        } catch {
          techSpecs = {};
        }

        const attributes = (techSpecs as any)?.attributes || {};
        const filters = (techSpecs as any)?.filters || {};
        const groupName = (techSpecs as any)?.group_name || '';
        const subgroupName = (techSpecs as any)?.subgroup_name || '';

        // Build context for SEO enhancement
        const productContext = `
Nome prodotto: ${product.name}
Marca: ${product.brand || 'Non specificata'}
Categoria: ${product.product_category || 'Non specificata'}
Gruppo: ${groupName}
Sottogruppo: ${subgroupName}
Descrizione attuale: ${product.description || 'Nessuna'}
Attributi: ${JSON.stringify(attributes)}
Filtri: ${JSON.stringify(filters)}
`.trim();

        // Call AI for SEO enhancement
        const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${lovableApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-5-mini',
            messages: [
              {
                role: 'system',
                content: `Sei un esperto SEO specialist per e-commerce italiano. Il tuo compito è ottimizzare le descrizioni prodotto per massimizzare la visibilità sui motori di ricerca.

REGOLE SEO:
1. Includi naturalmente parole chiave rilevanti (marca, modello, categoria, caratteristiche)
2. Scrivi in modo naturale e persuasivo per gli utenti
3. Usa frasi brevi e paragrafi concisi
4. Includi benefici e casi d'uso
5. Evita keyword stuffing
6. Massimo 200 parole per la descrizione
7. Il titolo SEO deve essere max 60 caratteri
8. Estrai 5-8 parole chiave rilevanti

Rispondi SOLO in formato JSON valido:
{
  "seo_title": "Titolo ottimizzato max 60 caratteri",
  "seo_description": "Descrizione SEO ottimizzata 150-200 parole",
  "seo_keywords": ["keyword1", "keyword2", "keyword3", ...]
}`
              },
              {
                role: 'user',
                content: `Ottimizza questo prodotto per SEO:\n\n${productContext}`
              }
            ],
            max_tokens: 800,
            temperature: 0.7,
          }),
        });

        if (!aiResponse.ok) {
          logStep('AI API error', { sku: product.sku, status: aiResponse.status });
          errors++;
          continue;
        }

        const aiData = await aiResponse.json();
        const content = aiData.choices?.[0]?.message?.content || '';

        // Parse JSON response
        let seoData: { seo_title?: string; seo_description?: string; seo_keywords?: string[] } = {};
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            seoData = JSON.parse(jsonMatch[0]);
          }
        } catch (parseError) {
          logStep('Failed to parse AI response', { sku: product.sku, content });
          errors++;
          continue;
        }

        if (!seoData.seo_description) {
          logStep('No SEO description in response', { sku: product.sku });
          errors++;
          continue;
        }

        // Update product with SEO data
        const { error: updateError } = await supabase
          .from('products')
          .update({
            seo_title: seoData.seo_title || null,
            seo_description: seoData.seo_description,
            seo_keywords: seoData.seo_keywords || [],
            seo_enhanced_at: new Date().toISOString(),
            seo_enhancement_pending: false,
            // Also update the main description with the SEO-optimized version
            description: seoData.seo_description
          })
          .eq('id', product.id);

        if (updateError) {
          logStep('Update error', { sku: product.sku, error: updateError.message });
          errors++;
        } else {
          enhanced++;
          logStep('Enhanced product', { sku: product.sku, title: seoData.seo_title });
        }

      } catch (productError) {
        logStep('Product error', { sku: product.sku, error: productError });
        errors++;
      }
    }

    logStep('SEO enhancement complete', { enhanced, errors, total: products.length });

    return new Response(
      JSON.stringify({
        success: true,
        stats: {
          processed: products.length,
          enhanced,
          errors
        },
        message: `Ottimizzati ${enhanced} prodotti per SEO, ${errors} errori`
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logStep('Error', { error: errorMessage });
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
