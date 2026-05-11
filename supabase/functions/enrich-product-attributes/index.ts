import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[ENRICH-ATTRS] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

// Common attribute extraction patterns
const ATTRIBUTE_PATTERNS: Record<string, RegExp[]> = {
  colore: [
    /\b(rosso|blu|verde|giallo|nero|bianco|grigio|arancione|viola|rosa|marrone|azzurro|beige|bordeaux|celeste|fucsia|oro|argento|trasparente|multicolore)\b/gi,
    /colore?\s*[:\-]?\s*(\w+)/gi,
  ],
  formato: [
    /\b(A[0-9]|A1|A2|A3|A4|A5|A6|B[0-9]|letter|legal)\b/gi,
    /formato\s*[:\-]?\s*([\w\d]+)/gi,
    /(\d+)\s*x\s*(\d+)\s*(mm|cm)?/gi,
  ],
  grammatura: [
    /(\d+)\s*(g\/m²|gsm|gr\/mq|g\/mq)/gi,
    /grammatura\s*[:\-]?\s*(\d+)/gi,
  ],
  punta: [
    /punta\s*([\w\d,\.]+)\s*(mm)?/gi,
    /(\d+[,\.]?\d*)\s*mm/gi,
  ],
  materiale: [
    /\b(plastica|metallo|legno|carta|cartone|vetro|alluminio|acciaio|pelle|tessuto|nylon|poliestere|cotone|pvc|abs|policarbonato|polipropilene|gomma)\b/gi,
    /materiale\s*[:\-]?\s*(\w+)/gi,
  ],
  capacita: [
    /(\d+)\s*(fogli|sheets|pagine)/gi,
    /capacità?\s*[:\-]?\s*(\d+)/gi,
  ],
};

// Extract attributes from product name and description using patterns
function extractAttributesFromText(name: string, description: string | null): Record<string, string> {
  const text = `${name} ${description || ''}`.toLowerCase();
  const extracted: Record<string, string> = {};

  for (const [attrKey, patterns] of Object.entries(ATTRIBUTE_PATTERNS)) {
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        // Clean and normalize the extracted value
        let value = match[0].trim();
        value = value.charAt(0).toUpperCase() + value.slice(1);
        extracted[attrKey] = value;
        break; // Use first match
      }
    }
  }

  return extracted;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const lovableApiKey = Deno.env.get('OPENAI_API_KEY');
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const { 
      company_id, 
      batch_size = 100, 
      use_ai = false, // Only use AI if explicitly requested
      category = null,
      product_id = null // Single product enrichment
    } = body;

    if (!company_id) {
      return new Response(JSON.stringify({ error: 'company_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    logStep('Starting attribute enrichment', { company_id, batch_size, use_ai });

    // Build query for products without enriched attributes
    let query = supabase
      .from('products')
      .select('id, sku, name, description, technical_specs')
      .eq('company_id', company_id)
      .eq('is_active', true);

    if (product_id) {
      query = query.eq('id', product_id);
    } else if (category) {
      query = query.eq('product_category', category);
    }

    query = query.limit(batch_size);

    const { data: products, error: queryError } = await query;

    if (queryError) {
      throw new Error(`Failed to fetch products: ${queryError.message}`);
    }

    logStep('Fetched products', { count: products?.length });

    let enriched = 0;
    let skipped = 0;
    let errors = 0;

    for (const product of products || []) {
      try {
        // Parse existing specs
        let existingSpecs: Record<string, unknown> = {};
        try {
          if (product.technical_specs) {
            existingSpecs = typeof product.technical_specs === 'string'
              ? JSON.parse(product.technical_specs)
              : product.technical_specs;
          }
        } catch {
          existingSpecs = {};
        }

        // Check if already has attributes
        const existingFilters = existingSpecs.filters as Record<string, string> || {};
        const hasAttributes = Object.keys(existingFilters).length > 0;

        if (hasAttributes) {
          skipped++;
          continue;
        }

        // Extract attributes using patterns
        let extractedAttrs = extractAttributesFromText(product.name, product.description);

        // If use_ai is true and we have API key, use AI for better extraction
        if (use_ai && lovableApiKey && Object.keys(extractedAttrs).length < 2) {
          try {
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
                    content: `Estrai attributi prodotto dal testo. Rispondi SOLO con JSON valido.
Attributi da estrarre: colore, formato, materiale, grammatura, punta, capacita.
Se un attributo non è presente, non includerlo.
Esempio output: {"colore":"Rosso","formato":"A4"}`
                  },
                  {
                    role: 'user',
                    content: `Nome: ${product.name}\nDescrizione: ${product.description || 'N/A'}`
                  }
                ],
                max_tokens: 150,
                temperature: 0.1,
              }),
            });

            if (aiResponse.ok) {
              const aiData = await aiResponse.json();
              const content = aiData.choices?.[0]?.message?.content || '';
              
              // Try to parse AI response as JSON
              const jsonMatch = content.match(/\{[^}]+\}/);
              if (jsonMatch) {
                const aiAttrs = JSON.parse(jsonMatch[0]);
                extractedAttrs = { ...extractedAttrs, ...aiAttrs };
              }
            }
          } catch (aiError) {
            logStep('AI extraction failed', { sku: product.sku, error: aiError });
            // Continue with pattern-based extraction
          }
        }

        if (Object.keys(extractedAttrs).length === 0) {
          skipped++;
          continue;
        }

        // Update product with extracted attributes
        const updatedSpecs = {
          ...existingSpecs,
          filters: {
            ...(existingSpecs.filters as Record<string, string> || {}),
            ...extractedAttrs,
          },
          enriched_at: new Date().toISOString(),
          enrichment_method: use_ai ? 'ai' : 'pattern',
        };

        const { error: updateError } = await supabase
          .from('products')
          .update({ technical_specs: JSON.stringify(updatedSpecs) })
          .eq('id', product.id);

        if (updateError) {
          errors++;
          logStep('Update error', { sku: product.sku, error: updateError.message });
        } else {
          enriched++;
        }
      } catch (productError) {
        errors++;
        logStep('Product error', { sku: product.sku, error: productError });
      }
    }

    logStep('Enrichment complete', { enriched, skipped, errors });

    return new Response(JSON.stringify({
      success: true,
      stats: {
        processed: products?.length || 0,
        enriched,
        skipped,
        errors,
      },
      message: `Arricchiti ${enriched} prodotti, ${skipped} già completi, ${errors} errori`,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logStep('Error', { error: errorMessage });
    
    return new Response(JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
