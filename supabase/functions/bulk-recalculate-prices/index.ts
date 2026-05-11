import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const companyId = body.company_id;
    const dryRun = body.dry_run ?? false;
    const batchSize = body.batch_size ?? 500;
    const fixCategories = body.fix_categories ?? true;
    const maxProducts = body.max_products ?? 2000;
    const startOffset = body.start_offset ?? 0;

    if (!companyId) {
      return new Response(JSON.stringify({ error: "company_id required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Get default e-commerce price list
    const { data: priceList } = await supabase
      .from("price_lists").select("id")
      .eq("company_id", companyId).eq("is_active", true)
      .eq("applies_to_ecommerce", true).eq("is_default", true)
      .limit(1).single();

    if (!priceList) {
      return new Response(JSON.stringify({ error: "No default e-commerce price list found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Get markup rules
    const { data: rules } = await supabase
      .from("price_list_markup_rules")
      .select("rule_type, rule_value, markup_percent, discount_percent, priority")
      .eq("price_list_id", priceList.id).eq("is_active", true)
      .order("priority", { ascending: false });

    if (!rules?.length) {
      return new Response(JSON.stringify({ error: "No markup rules" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let totalProcessed = 0;
    let totalUpdated = 0;
    let totalCategoryFixed = 0;
    let offset = startOffset;
    let hasMore = true;
    const samples: unknown[] = [];

    while (hasMore && totalProcessed < maxProducts) {
      const { data: products, error } = await supabase
        .from("products")
        .select("id, sku, brand, product_category, purchase_price, recommended_sale_price, technical_specs")
        .eq("company_id", companyId).gt("purchase_price", 0)
        .order("id").range(offset, offset + batchSize - 1);

      if (error) throw error;
      if (!products?.length) { hasMore = false; break; }

      // Process batch in memory, collect updates
      const updates: Array<{ id: string; recommended_sale_price: number; product_category?: string }> = [];

      for (const product of products) {
        totalProcessed++;
        // Skip prodotti manuali (SKU: RISMA*) - mantengono il prezzo impostato manualmente
        if (product.sku && product.sku.toUpperCase().startsWith('RISMA')) continue;
        const purchasePrice = Number(product.purchase_price) || 0;
        if (purchasePrice <= 0) continue;

        let categoryName: string | null = null;
        let groupName: string | null = null;
        let subgroupName: string | null = null;

        if (product.technical_specs) {
          const specs = typeof product.technical_specs === 'string'
            ? JSON.parse(product.technical_specs) : product.technical_specs;
          categoryName = specs?.category_name || null;
          groupName = specs?.group_name || null;
          subgroupName = specs?.subgroup_name || null;
        }

        const oldCategory = product.product_category || '';
        let newCategory = oldCategory;
        if (fixCategories && categoryName && categoryName.toLowerCase() !== oldCategory.toLowerCase()) {
          newCategory = categoryName;
          totalCategoryFixed++;
        }

        // Match rules - two-pass: first try exact match on supplier category (technical_specs),
        // then fallback to product_category
        let matchedRule = null;
        
        // Pass 1: Match on supplier data (technical_specs) - higher priority
        for (const rule of rules) {
          const rv = rule.rule_value.toLowerCase();
          let matches = false;
          if (rule.rule_type === 'sku' && rule.rule_value === product.sku) matches = true;
          else if (rule.rule_type === 'brand' && product.brand && rv === product.brand.toLowerCase()) matches = true;
          else if (rule.rule_type === 'subgroup' &&
            ((subgroupName && rv === subgroupName.toLowerCase()) || (groupName && rv === groupName.toLowerCase()))) matches = true;
          else if (rule.rule_type === 'category' && categoryName && rv === categoryName.toLowerCase()) matches = true;
          else if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') matches = true;
          if (matches) { matchedRule = rule; break; }
        }
        
        // Pass 2: Fallback to product_category if no match found
        if (!matchedRule && product.product_category) {
          for (const rule of rules) {
            if (rule.rule_type === 'category' && rule.rule_value.toLowerCase() === product.product_category.toLowerCase()) {
              matchedRule = rule;
              break;
            }
          }
        }

        if (!matchedRule) continue;

        const basePrice = purchasePrice * (1 + matchedRule.markup_percent / 100);
        const finalPrice = Math.round(basePrice * (1 - (matchedRule.discount_percent || 0) / 100) * 100) / 100;
        const oldPrice = Number(product.recommended_sale_price) || 0;

        if (Math.abs(finalPrice - oldPrice) < 0.01 && newCategory === oldCategory) continue;

        const update: { id: string; recommended_sale_price: number; product_category?: string } = {
          id: product.id, recommended_sale_price: finalPrice
        };
        if (newCategory !== oldCategory) update.product_category = newCategory;
        updates.push(update);

        totalUpdated++;
        if (samples.length < 10) {
          samples.push({ sku: product.sku, old_price: oldPrice, new_price: finalPrice,
            rule: `${matchedRule.rule_type}:${matchedRule.rule_value} (${matchedRule.markup_percent}%)`,
            old_cat: oldCategory, new_cat: newCategory });
        }
      }

      // Batch write updates (parallel, 10 at a time)
      if (!dryRun && updates.length > 0) {
        const chunkSize = 10;
        for (let i = 0; i < updates.length; i += chunkSize) {
          const chunk = updates.slice(i, i + chunkSize);
          await Promise.all(chunk.map(u => {
            const { id, ...data } = u;
            return supabase.from("products").update(data).eq("id", id);
          }));
        }
      }

      offset += batchSize;
      if (products.length < batchSize) hasMore = false;
    }

    const summary = {
      success: true, dry_run: dryRun,
      total_processed: totalProcessed, total_updated: totalUpdated,
      total_category_fixed: totalCategoryFixed,
      next_offset: totalProcessed >= maxProducts ? offset : null,
      has_more: totalProcessed >= maxProducts,
      samples,
    };

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[bulk-recalculate] Error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
