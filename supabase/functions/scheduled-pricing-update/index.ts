import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Product {
  id: string;
  sku: string;
  name: string;
  purchase_price: number;
  recommended_sale_price: number;
}

interface PricingConfig {
  product_id: string;
  ai_suggested_price: number;
  is_suggested_valid: boolean;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const minMarginPercent = body.min_margin_percent || 10;
    const batchSize = body.batch_size || 50;

    console.log(`[scheduled-pricing-update] Starting with min_margin: ${minMarginPercent}%`);

    let totalProcessed = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      // Fetch batch of products with positive prices
      const { data: products, error: productsError } = await supabase
        .from("products")
        .select("id, sku, name, purchase_price, recommended_sale_price")
        .gt("purchase_price", 0)
        .order("id")
        .range(offset, offset + batchSize - 1);

      if (productsError) {
        console.error("Error fetching products:", productsError);
        throw productsError;
      }

      if (!products || products.length === 0) {
        hasMore = false;
        break;
      }

      const productIds = products.map((p: Product) => p.id);

      // Fetch pricing configs for these products
      const { data: configs } = await supabase
        .from("product_pricing_config")
        .select("product_id, ai_suggested_price, is_suggested_valid")
        .in("product_id", productIds);

      const configMap = new Map<string, PricingConfig>();
      configs?.forEach((c: PricingConfig) => configMap.set(c.product_id, c));

      // Process each product
      for (const product of products) {
        totalProcessed++;
        const purchasePrice = product.purchase_price;
        const currentPrice = product.recommended_sale_price || 0;
        const minPriceWithMargin = purchasePrice * (1 + minMarginPercent / 100);
        
        const config = configMap.get(product.id);
        const suggestedPrice = config?.ai_suggested_price || 0;
        const isSuggestedValid = config?.is_suggested_valid || false;

        let newPrice: number;
        let reason: string;

        // Determine new price
        if (isSuggestedValid && suggestedPrice >= minPriceWithMargin) {
          newPrice = suggestedPrice;
          reason = "AI Suggerito";
        } else {
          newPrice = minPriceWithMargin;
          reason = "Margine Minimo";
        }

        // Round to 2 decimals
        newPrice = Math.round(newPrice * 100) / 100;

        // Skip if price hasn't changed significantly (within 1 cent)
        if (Math.abs(newPrice - currentPrice) < 0.01) {
          totalSkipped++;
          continue;
        }

        // Update product price
        const { error: updateError } = await supabase
          .from("products")
          .update({ recommended_sale_price: newPrice })
          .eq("id", product.id);

        if (updateError) {
          console.error(`Error updating product ${product.id}:`, updateError);
          continue;
        }

        // Log the change
        await supabase.from("product_price_changes").insert({
          product_id: product.id,
          old_price: currentPrice,
          new_price: newPrice,
          change_reason: reason,
          change_source: "scheduled_update",
          margin_at_change: ((newPrice - purchasePrice) / purchasePrice) * 100,
        });

        totalUpdated++;
      }

      offset += batchSize;
      
      // If we got less than batch size, we're done
      if (products.length < batchSize) {
        hasMore = false;
      }

      // Small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    const summary = {
      success: true,
      timestamp: new Date().toISOString(),
      min_margin_percent: minMarginPercent,
      total_processed: totalProcessed,
      total_updated: totalUpdated,
      total_skipped: totalSkipped,
    };

    console.log("[scheduled-pricing-update] Completed:", summary);

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[scheduled-pricing-update] Error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
