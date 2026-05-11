import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const FALLBACK_MARKUP_PERCENT = 10;
const COMPANY_ID = "aaf43813-6d3c-471f-abe2-eeb95dd743aa";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const dryRun = body.dry_run ?? true;
    const companyId = body.company_id || COMPANY_ID;

    console.log(`[fix-critical-prices] Starting - dry_run: ${dryRun}`);

    // 1. Fetch all active markup rules for this company, ordered by priority desc
    const { data: markupRules } = await supabase
      .from("ecommerce_markup_rules")
      .select("rule_type, rule_value, markup_percent, priority")
      .eq("company_id", companyId)
      .eq("is_active", true)
      .order("priority", { ascending: false });

    console.log(`[fix-critical-prices] Loaded ${markupRules?.length || 0} markup rules`);

    // Build lookup maps for fast matching
    const rulesBySku = new Map<string, number>();
    const rulesByBrand = new Map<string, number>();
    const rulesByCategory = new Map<string, number>();
    let globalDefault: number | null = null;

    for (const rule of markupRules || []) {
      const val = rule.rule_value?.toLowerCase?.() || "";
      if (rule.rule_type === "sku") {
        rulesBySku.set(val, rule.markup_percent);
      } else if (rule.rule_type === "brand") {
        rulesByBrand.set(val, rule.markup_percent);
      } else if (rule.rule_type === "category") {
        if (val === "__all__") {
          globalDefault = rule.markup_percent;
        } else {
          rulesByCategory.set(val, rule.markup_percent);
        }
      }
    }

    // 2. Fetch critical products (margin < 10%)
    const { data: criticalProducts, error: fetchError } = await supabase
      .from("products")
      .select("id, sku, name, brand, purchase_price, recommended_sale_price, product_category, technical_specs")
      .gt("purchase_price", 0)
      .eq("is_active", true)
      .eq("company_id", companyId);

    if (fetchError) throw fetchError;

    // Filter to only critical (margin < 10%)
    const toFix = (criticalProducts || []).filter((p) => {
      const pp = Number(p.purchase_price) || 0;
      const sp = Number(p.recommended_sale_price) || 0;
      if (pp <= 0) return false;
      const margin = ((sp - pp) / pp) * 100;
      return margin < 10;
    });

    console.log(`[fix-critical-prices] Found ${toFix.length} critical products`);

    const results: Array<{
      product_id: string;
      sku: string;
      name: string;
      old_price: number;
      new_price: number;
      margin_percent: number;
      source: string;
    }> = [];

    for (const product of toFix) {
      const purchasePrice = Number(product.purchase_price);
      const currentPrice = Number(product.recommended_sale_price) || 0;
      const sku = (product.sku || "").toLowerCase();
      const brand = (product.brand || "").toLowerCase();
      const category = (product.product_category || "").toLowerCase();

      // Extract subgroup/group from technical_specs if available
      const specs = product.technical_specs as Record<string, any> | null;
      const subgroup = (specs?.subgroup_name || "").toLowerCase();
      const group = (specs?.group_name || "").toLowerCase();

      // Find best markup: SKU > Brand > Subgroup > Category > Global > Fallback
      let markup: number | null = null;
      let source = "fallback_10%";

      if (rulesBySku.has(sku)) {
        markup = rulesBySku.get(sku)!;
        source = `sku_rule(${markup}%)`;
      } else if (brand && rulesByBrand.has(brand)) {
        markup = rulesByBrand.get(brand)!;
        source = `brand_rule(${markup}%)`;
      } else if (subgroup && rulesByCategory.has(subgroup)) {
        markup = rulesByCategory.get(subgroup)!;
        source = `subgroup_rule(${markup}%)`;
      } else if (group && rulesByCategory.has(group)) {
        markup = rulesByCategory.get(group)!;
        source = `group_rule(${markup}%)`;
      } else if (category && rulesByCategory.has(category)) {
        markup = rulesByCategory.get(category)!;
        source = `category_rule(${markup}%)`;
      } else if (globalDefault !== null) {
        markup = globalDefault;
        source = `global_default(${markup}%)`;
      } else {
        markup = FALLBACK_MARKUP_PERCENT;
      }

      const newPrice = Math.round(purchasePrice * (1 + markup / 100) * 100) / 100;

      // Skip if price hasn't changed
      if (Math.abs(newPrice - currentPrice) < 0.01) continue;

      const marginPercent = ((newPrice - purchasePrice) / purchasePrice) * 100;

      results.push({
        product_id: product.id,
        sku: product.sku || "",
        name: (product.name || "").substring(0, 60),
        old_price: currentPrice,
        new_price: newPrice,
        margin_percent: Math.round(marginPercent * 100) / 100,
        source,
      });

      if (!dryRun) {
        await supabase
          .from("products")
          .update({ recommended_sale_price: newPrice })
          .eq("id", product.id);

        await supabase.from("product_price_changes").insert({
          product_id: product.id,
          old_price: currentPrice,
          new_price: newPrice,
          change_reason: `Correzione automatica: ${source}`,
          change_source: "fix_critical",
          margin_at_change: marginPercent,
        });
      }
    }

    const summary = {
      success: true,
      dry_run: dryRun,
      total_critical: toFix.length,
      total_fixed: results.length,
      details: results,
    };

    console.log(`[fix-critical-prices] Done: ${results.length} fixed out of ${toFix.length} critical`);

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[fix-critical-prices] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
