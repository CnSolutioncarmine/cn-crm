import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { rule_id, company_id, preview_only, product_id, num_tiers: reqNumTiers, min_margin: reqMinMargin, min_qty: reqMinQty, multiple_qty: reqMultipleQty, selling_unit: reqSellingUnit } = await req.json();
    if (!company_id) {
      return new Response(JSON.stringify({ error: 'company_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Support two modes: rule-based (bulk) or single-product
    let quantityThresholds = [1, 10, 25, 50, 100];
    let discountSteps = [0, 5, 10, 15, 20];
    let numTiers = reqNumTiers || 4;
    let minMargin = reqMinMargin ?? 10;
    let ruleName = '';
    let ruleDescription = '';
    // Purchase constraints from product
    const productMinQty = reqMinQty || 1;
    const productMultipleQty = reqMultipleQty || null;
    const productSellingUnit = reqSellingUnit || null;

    if (rule_id) {
      // 1a. Fetch the rule
      const { data: rule, error: ruleErr } = await supabase
        .from('tiered_pricing_rules')
        .select('*')
        .eq('id', rule_id)
        .single();
      if (ruleErr || !rule) {
        return new Response(JSON.stringify({ error: 'Rule not found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const criteria = rule.criteria as Record<string, any> || {};
      const tiersTemplate = rule.tiers_template as Record<string, any> || {};
      minMargin = rule.min_margin_percent || minMargin;
      quantityThresholds = tiersTemplate.quantity_thresholds || quantityThresholds;
      discountSteps = tiersTemplate.discount_steps || discountSteps;
      numTiers = tiersTemplate.num_tiers || Math.min(quantityThresholds.length, discountSteps.length);
      ruleName = rule.name;
      ruleDescription = rule.description || '';

      // Build query to find matching products
      let query = supabase
        .from('products')
        .select('id, name, sku, brand, purchase_price, last_purchase_price, product_category, subcategory, technical_specs')
        .eq('company_id', company_id)
        .eq('is_active', true)
        .not('purchase_price', 'is', null);

      if (criteria.categories?.length > 0) query = query.in('product_category', criteria.categories);
      if (criteria.brands?.length > 0) query = query.in('brand', criteria.brands);
      if (criteria.subcategories?.length > 0) query = query.in('subcategory', criteria.subcategories);
      if (criteria.min_purchase_price) query = query.gte('purchase_price', criteria.min_purchase_price);
      if (criteria.max_purchase_price) query = query.lte('purchase_price', criteria.max_purchase_price);

      var { data: products, error: prodErr } = await query.limit(500);
    } else if (product_id) {
      // 1b. Single product mode
      ruleName = 'Singolo prodotto';
      var { data: products, error: prodErr } = await supabase
        .from('products')
        .select('id, name, sku, brand, purchase_price, last_purchase_price, product_category, subcategory, technical_specs')
        .eq('id', product_id);
    } else {
      return new Response(JSON.stringify({ error: 'rule_id or product_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    if (prodErr) {
      console.error('Products query error:', prodErr);
      return new Response(JSON.stringify({ error: 'Error querying products' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!products || products.length === 0) {
      return new Response(JSON.stringify({ suggestions: [], message: 'Nessun prodotto corrisponde ai criteri' }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 3. Get default price list for ecommerce
    const { data: priceList } = await supabase
      .from('price_lists')
      .select('id')
      .eq('company_id', company_id)
      .eq('applies_to_ecommerce', true)
      .eq('is_active', true)
      .limit(1)
      .single();

    if (!priceList) {
      return new Response(JSON.stringify({ error: 'No ecommerce price list found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 4. Get existing price_list_items for these products to know current base price
    const productIds = products.map(p => p.id);
    const { data: existingItems } = await supabase
      .from('price_list_items')
      .select('product_id, unit_price, min_quantity')
      .eq('price_list_id', priceList.id)
      .in('product_id', productIds);

    const basePriceMap: Record<string, number> = {};
    (existingItems || []).forEach(item => {
      const qty = Number(item.min_quantity) || 1;
      if (qty <= 1) {
        basePriceMap[item.product_id] = Number(item.unit_price);
      }
    });

    // 5. Use AI to generate intelligent tier suggestions
    const effThresholds = quantityThresholds.slice(0, numTiers);
    const effDiscounts = discountSteps.slice(0, numTiers);

    // Prepare product summaries for AI
    const productSummaries = products.slice(0, 100).map(p => {
      const specs = p.technical_specs as Record<string, any> || {};
      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        brand: p.brand,
        purchase_price: Number(p.purchase_price) || Number(p.last_purchase_price) || 0,
        current_sale_price: basePriceMap[p.id] || null,
        category: p.product_category,
        subcategory: p.subcategory,
        min_qty: specs.min_qty || productMinQty,
        multiple_qty: specs.multiple_qty || productMultipleQty,
        selling_unit: specs.selling_unit || productSellingUnit,
      };
    });

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      // Fallback: generate tiers mechanically without AI
      const suggestions = generateMechanicalTiers(products, basePriceMap, quantityThresholds, discountSteps, numTiers, minMargin, productMinQty, productMultipleQty);
      
      if (!preview_only) {
        await applyTiers(supabase, priceList.id, suggestions);
      }

      return new Response(JSON.stringify({ 
        suggestions, 
        total_products: products.length,
        applied: !preview_only,
        method: 'mechanical'
      }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Call AI for intelligent suggestions
    const aiPrompt = `Sei un esperto di pricing B2B per forniture ufficio. 
Devi generare fasce di prezzo a scaglioni per i seguenti prodotti.

REGOLA: "${ruleName}"
${ruleDescription ? `Descrizione: ${ruleDescription}` : ''}

TEMPLATE SCAGLIONI:
- Soglie quantità: ${JSON.stringify(quantityThresholds.slice(0, numTiers))}
- Sconti target: ${JSON.stringify(discountSteps.slice(0, numTiers))}%
- Margine minimo garantito: ${minMargin}%

VINCOLI DI ACQUISTO:
- Quantità minima ordinabile: ${productMinQty}
${productMultipleQty ? `- Le quantità DEVONO essere multipli di ${productMultipleQty}` : ''}
${productSellingUnit ? `- Unità di vendita: ${productSellingUnit}` : ''}

PRODOTTI (${productSummaries.length} di ${products.length} totali):
${JSON.stringify(productSummaries, null, 2)}

Per ogni prodotto genera gli scaglioni ottimizzati. Considera:
1. Il prezzo d'acquisto per garantire il margine minimo su ogni fascia
2. Il prezzo di vendita attuale come riferimento
3. Sconti progressivi ragionevoli per incentivare acquisti in volume
4. Prodotti più costosi possono avere sconti % più bassi per proteggere il margine
5. Le soglie quantità DEVONO rispettare i vincoli di acquisto (multipli e minimi)

Rispondi SOLO con il JSON, senza testo aggiuntivo.`;

    const aiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        messages: [
          { role: 'system', content: 'You are a B2B pricing expert. Always respond with valid JSON only.' },
          { role: 'user', content: aiPrompt }
        ],
        tools: [{
          type: 'function',
          function: {
            name: 'generate_tiers',
            description: 'Generate tiered pricing for products',
            parameters: {
              type: 'object',
              properties: {
                products: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      product_id: { type: 'string' },
                      sku: { type: 'string' },
                      tiers: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            min_quantity: { type: 'number' },
                            unit_price: { type: 'number' },
                            discount_percent: { type: 'number' },
                          },
                          required: ['min_quantity', 'unit_price', 'discount_percent']
                        }
                      }
                    },
                    required: ['product_id', 'tiers']
                  }
                }
              },
              required: ['products'],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: 'function', function: { name: 'generate_tiers' } }
      })
    });

    if (!aiResponse.ok) {
      console.error('AI gateway error:', aiResponse.status);
      // Fallback to mechanical
      const suggestions = generateMechanicalTiers(products, basePriceMap, quantityThresholds, discountSteps, numTiers, minMargin, productMinQty, productMultipleQty);
      
      if (!preview_only) {
        await applyTiers(supabase, priceList.id, suggestions);
      }

      return new Response(JSON.stringify({ 
        suggestions, 
        total_products: products.length,
        applied: !preview_only,
        method: 'mechanical_fallback'
      }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const aiData = await aiResponse.json();
    let aiSuggestions: any[] = [];

    try {
      const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
      if (toolCall?.function?.arguments) {
        const parsed = JSON.parse(toolCall.function.arguments);
        aiSuggestions = parsed.products || [];
      }
    } catch (e) {
      console.error('Failed to parse AI response:', e);
      // Fallback
      aiSuggestions = [];
    }

    // Merge AI suggestions with remaining products (AI only got first 100)
    let suggestions: any[];
    if (aiSuggestions.length > 0) {
      // Validate and enforce margin constraints
      suggestions = aiSuggestions.map(s => {
        const product = products.find(p => p.id === s.product_id);
        const purchasePrice = Number(product?.purchase_price) || Number(product?.last_purchase_price) || 0;
        const minPrice = purchasePrice * (1 + minMargin / 100);

        return {
          product_id: s.product_id,
          product_name: product?.name || '',
          sku: product?.sku || '',
          purchase_price: purchasePrice,
          current_price: basePriceMap[s.product_id] || null,
          tiers: (s.tiers || []).map((t: any) => ({
            min_quantity: t.min_quantity,
            unit_price: Math.max(Number(t.unit_price), minPrice),
            discount_percent: t.discount_percent,
          }))
        };
      });

      // Add mechanical tiers for products not covered by AI
      const aiProductIds = new Set(aiSuggestions.map((s: any) => s.product_id));
      const remainingProducts = products.filter(p => !aiProductIds.has(p.id));
      if (remainingProducts.length > 0) {
        const mechanicalExtras = generateMechanicalTiers(remainingProducts, basePriceMap, quantityThresholds, discountSteps, numTiers, minMargin, productMinQty, productMultipleQty);
        suggestions = [...suggestions, ...mechanicalExtras];
      }
    } else {
      suggestions = generateMechanicalTiers(products, basePriceMap, quantityThresholds, discountSteps, numTiers, minMargin, productMinQty, productMultipleQty);
    }

    if (!preview_only) {
      await applyTiers(supabase, priceList.id, suggestions);
    }

    return new Response(JSON.stringify({ 
      suggestions, 
      total_products: products.length,
      applied: !preview_only,
      method: aiSuggestions.length > 0 ? 'ai' : 'mechanical_fallback'
    }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (e) {
    console.error('generate-tiered-pricing error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

function generateMechanicalTiers(
  products: any[],
  basePriceMap: Record<string, number>,
  quantityThresholds: number[],
  discountSteps: number[],
  numTiers: number,
  minMarginPercent: number,
  minQty: number = 1,
  multipleQty: number | null = null
): any[] {
  // Helper to round qty to valid multiple
  const roundToMultiple = (qty: number): number => {
    if (!multipleQty || multipleQty <= 1) return Math.max(qty, minQty);
    const rounded = Math.ceil(qty / multipleQty) * multipleQty;
    return Math.max(rounded, minQty);
  };

  return products.map(p => {
    const purchasePrice = Number(p.purchase_price) || Number(p.last_purchase_price) || 0;
    const basePrice = basePriceMap[p.id] || purchasePrice * 1.25; // default 25% markup
    const minPrice = purchasePrice * (1 + minMarginPercent / 100);
    const specs = p.technical_specs as Record<string, any> || {};
    const pMinQty = specs.min_qty || minQty;
    const pMultiple = specs.multiple_qty || multipleQty;

    const tiers = [];
    for (let i = 0; i < numTiers; i++) {
      let qty = quantityThresholds[i] || (i + 1) * 10;
      // Ensure qty respects constraints
      if (pMultiple && pMultiple > 1) {
        qty = Math.ceil(qty / pMultiple) * pMultiple;
      }
      qty = Math.max(qty, pMinQty);
      // Ensure qty is strictly increasing
      if (tiers.length > 0 && qty <= tiers[tiers.length - 1].min_quantity) {
        qty = tiers[tiers.length - 1].min_quantity + (pMultiple || 10);
        if (pMultiple && pMultiple > 1) {
          qty = Math.ceil(qty / pMultiple) * pMultiple;
        }
      }

      const discountPct = discountSteps[i] || i * 5;
      let tierPrice = basePrice * (1 - discountPct / 100);
      tierPrice = Math.max(tierPrice, minPrice);
      tierPrice = Math.round(tierPrice * 100) / 100;

      tiers.push({
        min_quantity: qty,
        unit_price: tierPrice,
        discount_percent: discountPct,
      });
    }

    return {
      product_id: p.id,
      product_name: p.name,
      sku: p.sku,
      purchase_price: purchasePrice,
      current_price: basePriceMap[p.id] || null,
      tiers,
    };
  });
}

async function applyTiers(supabase: any, priceListId: string, suggestions: any[]) {
  for (const s of suggestions) {
    // Delete existing tiers (min_quantity > 1) for this product
    await supabase
      .from('price_list_items')
      .delete()
      .eq('price_list_id', priceListId)
      .eq('product_id', s.product_id)
      .gt('min_quantity', 1);

    // Insert new tiers (skip qty=1 as it's the base price)
    const newItems = s.tiers
      .filter((t: any) => t.min_quantity > 1)
      .map((t: any) => ({
        price_list_id: priceListId,
        product_id: s.product_id,
        unit_price: t.unit_price,
        min_quantity: t.min_quantity,
        discount_percent: t.discount_percent,
      }));

    if (newItems.length > 0) {
      const { error } = await supabase.from('price_list_items').insert(newItems);
      if (error) console.error(`Error inserting tiers for ${s.product_id}:`, error);
    }
  }
}
