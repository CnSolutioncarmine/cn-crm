import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[BULK-PRICING] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { min_margin_percent = 10, batch_size = 50, offset = 0, dry_run = false, company_id } = await req.json();

    logStep("Starting bulk pricing", { margin: min_margin_percent, batch_size, offset, dry_run });

    // Build query with company filter
    let countQuery = supabase
      .from("products")
      .select("*", { count: "exact", head: true })
      .gt("purchase_price", 0)
      .eq("is_active", true);

    let productsQuery = supabase
      .from("products")
      .select("id, sku, name, brand, model, ean, purchase_price, recommended_sale_price")
      .gt("purchase_price", 0)
      .eq("is_active", true)
      .order("id")
      .range(offset, offset + batch_size - 1);

    if (company_id) {
      countQuery = countQuery.eq("company_id", company_id);
      productsQuery = productsQuery.eq("company_id", company_id);
    }

    const { count: totalCount } = await countQuery;
    const { data: products, error: productsError } = await productsQuery;

    if (productsError) throw productsError;

    if (!products || products.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "Nessun prodotto da processare",
          processed: 0,
          updated: 0,
          skipped: 0,
          total: totalCount || 0,
          completed: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    logStep("Products fetched", { count: products.length, total: totalCount });

    const results = {
      processed: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      details: [] as any[],
    };

    for (const product of products) {
      results.processed++;

      try {
        const purchasePrice = Number(product.purchase_price) || 0;
        const currentPrice = Number(product.recommended_sale_price) || 0;

        if (purchasePrice <= 0) {
          results.skipped++;
          continue;
        }

        // Calculate minimum price with required margin
        const minPriceWithMargin = purchasePrice * (1 + min_margin_percent / 100);

        // Check if we have a valid cached AI suggestion (don't call API for each product!)
        const { data: pricingConfig } = await supabase
          .from("product_pricing_config")
          .select("suggested_price, is_suggested_valid, last_check")
          .eq("product_id", product.id)
          .maybeSingle();

        let competitorPrice: number | null = null;
        let priceSource: string = "min_margin";
        let reason: string = `Applicato margine minimo ${min_margin_percent}%`;

        // Only use cached data if recent (7 days) - NO API calls in bulk!
        const hasRecentData = pricingConfig?.last_check && 
          new Date(pricingConfig.last_check) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        if (pricingConfig?.suggested_price && pricingConfig.is_suggested_valid && hasRecentData) {
          competitorPrice = Number(pricingConfig.suggested_price);
        }

        let newPrice: number;

        if (competitorPrice && competitorPrice > 0) {
          // Use cached competitor data if above minimum margin
          if (competitorPrice >= minPriceWithMargin) {
            newPrice = competitorPrice;
            priceSource = "ai_competitor";
            reason = `Prezzo competitivo: ${competitorPrice.toFixed(2)}€`;
          } else {
            newPrice = minPriceWithMargin;
            priceSource = "min_margin_override";
            reason = `Prezzo concorrenti sotto minimo, applicato margine ${min_margin_percent}%`;
          }
        } else {
          // No cached competitor data - apply minimum margin if current price is below
          if (currentPrice >= minPriceWithMargin) {
            results.skipped++;
            continue;
          }
          newPrice = minPriceWithMargin;
        }

        // Round to 2 decimals
        newPrice = Math.round(newPrice * 100) / 100;

        // Check if price actually changed significantly
        if (Math.abs(newPrice - currentPrice) < 0.01) {
          results.skipped++;
          continue;
        }

        const marginPercent = ((newPrice - purchasePrice) / purchasePrice) * 100;

        results.details.push({
          product_id: product.id,
          sku: product.sku,
          name: product.name?.substring(0, 50),
          previous_price: currentPrice,
          new_price: newPrice,
          margin_percent: marginPercent,
          source: priceSource,
          reason,
        });

        if (!dry_run) {
          // Update product price
          const { error: updateError } = await supabase
            .from("products")
            .update({ recommended_sale_price: newPrice })
            .eq("id", product.id);

          if (updateError) throw updateError;

          // Record in price history
          await supabase.from("product_price_changes").insert({
            product_id: product.id,
            previous_price: currentPrice || null,
            new_price: newPrice,
            change_source: "bulk_ai_update",
            change_reason: reason,
            margin_percent_at_change: marginPercent,
            competitor_avg_at_change: competitorPrice || null,
          });

          logStep("Updated price", { productId: product.id, old: currentPrice, new: newPrice, margin: marginPercent.toFixed(1) });
        }

        results.updated++;
      } catch (error) {
        console.error(`Error processing product ${product.id}:`, error);
        results.errors++;
      }
    }

    const hasMore = offset + batch_size < (totalCount || 0);

    logStep("Batch complete", { processed: results.processed, updated: results.updated, skipped: results.skipped });

    return new Response(
      JSON.stringify({
        success: true,
        ...results,
        total: totalCount || 0,
        offset,
        batch_size,
        has_more: hasMore,
        next_offset: hasMore ? offset + batch_size : null,
        completed: !hasMore,
        dry_run,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Bulk pricing error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
