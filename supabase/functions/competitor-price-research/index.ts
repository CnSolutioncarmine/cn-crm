import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PriceResult {
  source_name: string;
  source_url: string | null;
  price: number;
  price_includes_vat: boolean;
  price_ex_vat: number;
}

interface ProductInput {
  productId: string;
  sku?: string;
  ean?: string;
  brand?: string;
  model?: string;
  name: string;
  purchasePrice: number;
  minMarginPercent?: number;
}

interface FirecrawlSearchResult {
  url: string;
  title: string;
  description: string;
  markdown?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const firecrawlApiKey = Deno.env.get("FIRECRAWL_API_KEY");
    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const input: ProductInput = await req.json();

    if (!input.productId || !input.name) {
      return new Response(
        JSON.stringify({ error: "productId and name are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check rate limiting - max 1 search per product per 24h
    const { data: recentSearch } = await supabase
      .from("competitor_price_history")
      .select("fetched_at")
      .eq("product_id", input.productId)
      .gte("fetched_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .limit(1);

    if (recentSearch && recentSearch.length > 0) {
      // Return cached data instead of new search
      const { data: cachedPrices } = await supabase
        .from("competitor_price_history")
        .select("*")
        .eq("product_id", input.productId)
        .order("fetched_at", { ascending: false })
        .limit(10);

      const { data: pricingConfig } = await supabase
        .from("product_pricing_config")
        .select("*")
        .eq("product_id", input.productId)
        .single();

      return new Response(
        JSON.stringify({
          success: true,
          cached: true,
          prices: cachedPrices || [],
          pricingConfig,
          message: "Using cached data (rate limit: 1 search per 24h)"
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build search query - prioritize model/EAN over SKU (which is supplier internal code)
    let searchQuery = "";
    let searchTerms: string[] = [];
    
    // Priority 1: EAN code (most precise)
    if (input.ean && input.ean.length >= 8) {
      searchQuery = `"${input.ean}" prezzo`;
      searchTerms.push(input.ean);
    } 
    // Priority 2: Brand + Model (e.g., "Brother LC427XL")
    else if (input.brand && input.model) {
      searchQuery = `${input.brand} ${input.model} prezzo originale`;
      searchTerms.push(input.brand, input.model);
    }
    // Priority 3: Extract model from product name
    else if (input.name) {
      // Extract model codes like "LC427XL", "TN-2420", "CF259A" from name
      const modelMatch = input.name.match(/\b([A-Z]{1,3}[-]?[0-9]{2,5}[A-Z]{0,3})\b/i);
      if (modelMatch && input.brand) {
        searchQuery = `${input.brand} ${modelMatch[1]} prezzo originale`;
        searchTerms.push(input.brand, modelMatch[1]);
      } else {
        // Clean product name for search
        const cleanName = input.name
          .replace(/[-–—]/g, ' ')
          .replace(/\s+/g, ' ')
          .substring(0, 60);
        searchQuery = `${cleanName} prezzo`;
        searchTerms.push(cleanName);
      }
    }

    console.log("Search query:", searchQuery);

    let searchResults: FirecrawlSearchResult[] = [];
    let searchMethod = "ai_estimation";

    // Specific competitor sites for consumables/office supplies
    const competitorSites = [
      "prindo.it",
      "tonerpartner.it", 
      "punto-rigenerazione.it",
      "tuttocartucce.com",
      "offertecartucce.com",
      "clickufficio.it",
      "amazon.it",
      "eprice.it",
      "buffetti.it",
    ];

    // Try Firecrawl web search if available
    if (firecrawlApiKey) {
      console.log("Using Firecrawl for real web scraping");
      
      try {
        // Build site filter for consumables/office supply retailers
        const siteFilter = competitorSites.slice(0, 5).map(s => `site:${s}`).join(" OR ");
        
        const firecrawlResponse = await fetch('https://api.firecrawl.dev/v1/search', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${firecrawlApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: `${searchQuery} (${siteFilter})`,
            limit: 15,
            lang: "it",
            country: "it",
            scrapeOptions: {
              formats: ['markdown'],
              onlyMainContent: true,
            },
          }),
        });

        if (firecrawlResponse.ok) {
          const firecrawlData = await firecrawlResponse.json();
          searchResults = firecrawlData.data || [];
          searchMethod = "firecrawl";
          console.log(`Firecrawl found ${searchResults.length} results for: ${searchQuery}`);
          
          // Log first few results for debugging
          searchResults.slice(0, 3).forEach((r, i) => {
            console.log(`Result ${i + 1}: ${r.title} - ${r.url}`);
          });
        } else {
          const errorText = await firecrawlResponse.text();
          console.error("Firecrawl API error:", firecrawlResponse.status, errorText);
        }
      } catch (firecrawlError) {
        console.error("Firecrawl request failed:", firecrawlError);
      }
    }

    // Use Lovable AI to extract/estimate prices
    if (!openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    let aiPrompt = "";
    
    if (searchResults.length > 0 && searchMethod === "firecrawl") {
      // Extract prices from real search results
      const searchContext = searchResults.map((r, i) => 
        `[${i + 1}] ${r.title}\nURL: ${r.url}\nDescrizione: ${r.description}\nContenuto: ${r.markdown?.substring(0, 1500) || 'N/D'}`
      ).join("\n\n");

      aiPrompt = `Analizza questi risultati di ricerca REALI e estrai i prezzi per il prodotto:
- Nome: ${input.name}
- Brand: ${input.brand || "N/D"}
- Modello: ${input.model || "N/D"}
- EAN: ${input.ean || "N/D"}

RISULTATI DI RICERCA REALI:
${searchContext}

ISTRUZIONI CRITICHE:
1. Estrai SOLO i prezzi che corrispondono ESATTAMENTE al prodotto cercato (stesso modello, stessa versione)
2. IGNORA prodotti compatibili, rigenerati o di marca diversa
3. IGNORA risultati che non mostrano un prezzo chiaro
4. Cerca pattern di prezzo nel contenuto: "€ XX,XX", "XX,XX €", "prezzo: XX"
5. I prezzi B2C italiani INCLUDONO sempre l'IVA al 22%
6. Indica il nome REALE del rivenditore dall'URL (es: prindo.it -> "Prindo", tonerpartner.it -> "TonerPartner")

Rispondi SOLO con JSON valido:
{
  "prices": [
    {
      "source_name": "Nome rivenditore reale",
      "source_url": "URL completo della pagina",
      "price": 78.32,
      "price_includes_vat": true
    }
  ],
  "average_price_ex_vat": 65.00,
  "lowest_price_ex_vat": 60.00,
  "confidence": "high",
  "notes": "X risultati analizzati, Y prezzi estratti"
}`;
    } else {
      // Fall back to AI estimation
      aiPrompt = `Stima i prezzi di vendita per questo prodotto sul mercato italiano:
- Nome: ${input.name}
- Brand: ${input.brand || "N/D"}
- Modello: ${input.model || "N/D"}
- SKU: ${input.sku || "N/D"}
- EAN: ${input.ean || "N/D"}

ISTRUZIONI:
1. Stima prezzi realistici basandoti sulla tua conoscenza
2. Considera rivenditori italiani (Amazon.it, ePRICE, Mediaworld, Unieuro)
3. Distingui tra prezzi IVA inclusa e esclusa

Rispondi SOLO con JSON:
{
  "prices": [
    {
      "source_name": "Nome rivenditore (stima)",
      "source_url": null,
      "price": 123.45,
      "price_includes_vat": true
    }
  ],
  "average_price_ex_vat": 100.00,
  "lowest_price_ex_vat": 90.00,
  "confidence": "low",
  "notes": "Prezzi stimati - nessun dato web reale trovato"
}`;
    }

    const systemPrompt = `Sei un analista di mercato esperto. Estrai o stima prezzi di vendita per prodotti.
IMPORTANTE: Rispondi SOLO con JSON valido, senza altro testo o markdown.`;

    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: aiPrompt },
        ],
        max_tokens: 2000,
        temperature: 0.2,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI Gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const responseContent = aiData.choices?.[0]?.message?.content || "";

    // Parse AI response
    let parsedPrices: any;
    try {
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = responseContent.match(/```json\s*([\s\S]*?)\s*```/) || 
                       responseContent.match(/```\s*([\s\S]*?)\s*```/) ||
                       [null, responseContent];
      const jsonStr = jsonMatch[1] || responseContent;
      parsedPrices = JSON.parse(jsonStr.trim());
    } catch (e) {
      console.error("Failed to parse AI response:", responseContent);
      parsedPrices = { prices: [], average_price_ex_vat: 0, lowest_price_ex_vat: 0, confidence: "low" };
    }

    // Get current week and year
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const weekNumber = Math.ceil((((now.getTime() - startOfYear.getTime()) / 86400000) + startOfYear.getDay() + 1) / 7);
    const year = now.getFullYear();

    // Save competitor prices to database
    const pricesToInsert: PriceResult[] = (parsedPrices.prices || []).map((p: any) => {
      const priceExVat = p.price_includes_vat ? p.price / 1.22 : p.price;
      return {
        product_id: input.productId,
        source_name: p.source_name,
        source_url: p.source_url || null,
        price: p.price,
        price_includes_vat: p.price_includes_vat !== false,
        price_ex_vat: Math.round(priceExVat * 100) / 100,
        week_number: weekNumber,
        year: year,
        search_query: searchQuery,
        fetched_at: now.toISOString(),
      };
    });

    if (pricesToInsert.length > 0) {
      await supabase
        .from("competitor_price_history")
        .insert(pricesToInsert);
    }

    // Calculate suggested price
    const purchasePrice = input.purchasePrice || 0;
    const minMarginPercent = input.minMarginPercent || 10;
    const minPrice = purchasePrice * (1 + minMarginPercent / 100);
    
    const avgCompetitorPrice = parsedPrices.average_price_ex_vat || 0;
    const lowestCompetitorPrice = parsedPrices.lowest_price_ex_vat || 0;
    
    let suggestedPrice = 0;
    let isSuggestedValid = true;
    let suggestionReason = "";

    if (avgCompetitorPrice > 0) {
      // Suggest slightly below average competitor price
      const competitivePrice = avgCompetitorPrice * 0.97; // 3% below average
      
      if (competitivePrice >= minPrice) {
        suggestedPrice = Math.round(competitivePrice * 100) / 100;
        suggestionReason = "Prezzo competitivo (3% sotto media concorrenti)";
      } else if (avgCompetitorPrice >= minPrice) {
        suggestedPrice = Math.round(minPrice * 100) / 100;
        suggestionReason = "Prezzo minimo con margine garantito";
      } else {
        // Competitor prices are below our minimum margin
        suggestedPrice = Math.round(minPrice * 100) / 100;
        suggestionReason = "Non competitivo - concorrenti sotto il margine minimo";
      }
    } else {
      // No competitor data, use minimum margin price
      suggestedPrice = Math.round(minPrice * 100) / 100;
      suggestionReason = "Nessun dato concorrenti - margine minimo applicato";
    }

    // Check if suggested price is below purchase price
    if (suggestedPrice < purchasePrice) {
      isSuggestedValid = false;
      suggestionReason = "ALERT: Prezzo suggerito sotto costo di acquisto!";
    }

    // Calculate margins
    const currentMargin = purchasePrice > 0 ? ((suggestedPrice - purchasePrice) / purchasePrice) * 100 : 0;

    // Upsert pricing config
    const { data: existingConfig } = await supabase
      .from("product_pricing_config")
      .select("*")
      .eq("product_id", input.productId)
      .single();

    const pricingConfigData = {
      product_id: input.productId,
      suggested_price: suggestedPrice,
      suggested_price_source: "ai",
      last_ai_analysis_at: now.toISOString(),
      last_ai_suggestion: {
        avg_competitor_price: avgCompetitorPrice,
        lowest_competitor_price: lowestCompetitorPrice,
        suggested_price: suggestedPrice,
        margin_percent: Math.round(currentMargin * 100) / 100,
        reason: suggestionReason,
        confidence: parsedPrices.confidence || (searchMethod === "firecrawl" ? "high" : "low"),
        sources_count: pricesToInsert.length,
        search_method: searchMethod,
      },
      is_suggested_valid: isSuggestedValid,
      min_margin_percent: existingConfig?.min_margin_percent || minMarginPercent,
      auto_apply_suggested: existingConfig?.auto_apply_suggested || false,
    };

    if (existingConfig) {
      await supabase
        .from("product_pricing_config")
        .update(pricingConfigData)
        .eq("product_id", input.productId);
    } else {
      await supabase
        .from("product_pricing_config")
        .insert(pricingConfigData);
    }

    // Auto-apply if enabled and valid
    if (existingConfig?.auto_apply_suggested && isSuggestedValid) {
      await supabase
        .from("products")
        .update({ recommended_sale_price: suggestedPrice })
        .eq("id", input.productId);
    }

    return new Response(
      JSON.stringify({
        success: true,
        cached: false,
        searchMethod,
        prices: pricesToInsert,
        suggestedPrice,
        isSuggestedValid,
        suggestionReason,
        margins: {
          purchase_price: purchasePrice,
          suggested_price: suggestedPrice,
          margin_percent: Math.round(currentMargin * 100) / 100,
          min_margin_percent: minMarginPercent,
          avg_competitor_price: avgCompetitorPrice,
          lowest_competitor_price: lowestCompetitorPrice,
        },
        confidence: parsedPrices.confidence || (searchMethod === "firecrawl" ? "high" : "low"),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Competitor price research error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
