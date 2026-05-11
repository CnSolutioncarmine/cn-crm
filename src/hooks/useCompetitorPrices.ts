import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface CompetitorPrice {
  id: string;
  product_id: string;
  source_name: string;
  source_url: string | null;
  price: number;
  price_includes_vat: boolean;
  price_ex_vat: number;
  fetched_at: string;
  week_number: number;
  year: number;
  search_query: string | null;
}

export interface PricingConfig {
  id: string;
  product_id: string;
  suggested_price: number | null;
  suggested_price_source: string;
  auto_apply_suggested: boolean;
  min_margin_percent: number;
  last_ai_analysis_at: string | null;
  last_ai_suggestion: {
    avg_competitor_price: number;
    lowest_competitor_price: number;
    suggested_price: number;
    margin_percent: number;
    reason: string;
    confidence: string;
    sources_count: number;
  } | null;
  is_suggested_valid: boolean;
}

export interface WeeklyPriceData {
  week: string;
  weekNumber: number;
  year: number;
  lowestPrice: number;
  avgPrice: number;
  sources: number;
}

interface UseCompetitorPricesReturn {
  competitorPrices: CompetitorPrice[];
  pricingConfig: PricingConfig | null;
  weeklyData: WeeklyPriceData[];
  loading: boolean;
  searching: boolean;
  searchPrices: () => Promise<void>;
  updatePricingConfig: (updates: Partial<PricingConfig>) => Promise<void>;
  applySuggestedPrice: () => Promise<void>;
  refetch: () => Promise<void>;
}

export function useCompetitorPrices(
  productId: string | undefined,
  productData?: {
    sku?: string;
    ean?: string;
    brand?: string;
    model?: string;
    name: string;
    purchasePrice: number;
  }
): UseCompetitorPricesReturn {
  const [competitorPrices, setCompetitorPrices] = useState<CompetitorPrice[]>([]);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyPriceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  const fetchData = useCallback(async () => {
    if (!productId) return;
    
    setLoading(true);
    try {
      // Fetch competitor prices
      const { data: prices, error: pricesError } = await supabase
        .from("competitor_price_history")
        .select("*")
        .eq("product_id", productId)
        .order("fetched_at", { ascending: false });

      if (pricesError) throw pricesError;
      setCompetitorPrices(prices || []);

      // Aggregate weekly data
      const weeklyMap = new Map<string, { prices: number[]; sources: Set<string> }>();
      (prices || []).forEach((p) => {
        const key = `${p.year}-W${p.week_number}`;
        if (!weeklyMap.has(key)) {
          weeklyMap.set(key, { prices: [], sources: new Set() });
        }
        const entry = weeklyMap.get(key)!;
        entry.prices.push(p.price_ex_vat || p.price / 1.22);
        entry.sources.add(p.source_name);
      });

      const weekly: WeeklyPriceData[] = Array.from(weeklyMap.entries())
        .map(([key, data]) => {
          const [year, week] = key.split("-W");
          return {
            week: key,
            weekNumber: parseInt(week),
            year: parseInt(year),
            lowestPrice: Math.min(...data.prices),
            avgPrice: data.prices.reduce((a, b) => a + b, 0) / data.prices.length,
            sources: data.sources.size,
          };
        })
        .sort((a, b) => {
          if (a.year !== b.year) return a.year - b.year;
          return a.weekNumber - b.weekNumber;
        })
        .slice(-12); // Last 12 weeks

      setWeeklyData(weekly);

      // Fetch pricing config
      const { data: config, error: configError } = await supabase
        .from("product_pricing_config")
        .select("*")
        .eq("product_id", productId)
        .single();

      if (configError && configError.code !== "PGRST116") {
        throw configError;
      }

      // Transform the config to match our interface
      if (config) {
        let parsedSuggestion: PricingConfig['last_ai_suggestion'] = null;
        if (config.last_ai_suggestion) {
          if (typeof config.last_ai_suggestion === 'string') {
            try {
              parsedSuggestion = JSON.parse(config.last_ai_suggestion);
            } catch {
              parsedSuggestion = null;
            }
          } else if (typeof config.last_ai_suggestion === 'object') {
            parsedSuggestion = config.last_ai_suggestion as PricingConfig['last_ai_suggestion'];
          }
        }
        
        const transformedConfig: PricingConfig = {
          id: config.id,
          product_id: config.product_id,
          suggested_price: config.suggested_price,
          suggested_price_source: config.suggested_price_source || 'manual',
          auto_apply_suggested: config.auto_apply_suggested || false,
          min_margin_percent: config.min_margin_percent || 10,
          last_ai_analysis_at: config.last_ai_analysis_at,
          last_ai_suggestion: parsedSuggestion,
          is_suggested_valid: config.is_suggested_valid ?? true,
        };
        setPricingConfig(transformedConfig);
      } else {
        setPricingConfig(null);
      }
    } catch (error) {
      console.error("Error fetching competitor prices:", error);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const searchPrices = async () => {
    if (!productId || !productData) return;

    setSearching(true);
    try {
      const { data, error } = await supabase.functions.invoke("competitor-price-research", {
        body: {
          productId,
          sku: productData.sku,
          ean: productData.ean,
          brand: productData.brand,
          model: productData.model,
          name: productData.name,
          purchasePrice: productData.purchasePrice,
          minMarginPercent: pricingConfig?.min_margin_percent || 10,
        },
      });

      if (error) throw error;

      if (data?.success) {
        if (data.cached) {
          toast.info(data.message || "Dati dalla cache");
        } else {
          toast.success(`Trovati ${data.prices?.length || 0} prezzi concorrenti`);
        }
        await fetchData();
      } else {
        toast.error(data?.error || "Errore nella ricerca");
      }
    } catch (error) {
      console.error("Search prices error:", error);
      toast.error("Errore nella ricerca prezzi");
    } finally {
      setSearching(false);
    }
  };

  const updatePricingConfig = async (updates: Partial<PricingConfig>) => {
    if (!productId) return;

    try {
      if (pricingConfig) {
        const { error } = await supabase
          .from("product_pricing_config")
          .update(updates)
          .eq("product_id", productId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("product_pricing_config")
          .insert({ product_id: productId, ...updates });

        if (error) throw error;
      }

      await fetchData();
      toast.success("Configurazione aggiornata");
    } catch (error) {
      console.error("Update pricing config error:", error);
      toast.error("Errore nell'aggiornamento");
    }
  };

  const applySuggestedPrice = async () => {
    if (!productId || !pricingConfig?.suggested_price) return;

    if (!pricingConfig.is_suggested_valid) {
      toast.error("Impossibile applicare: prezzo sotto costo di acquisto");
      return;
    }

    try {
      // Get current price for history tracking
      const { data: currentProduct } = await supabase
        .from("products")
        .select("recommended_sale_price, purchase_price")
        .eq("id", productId)
        .single();

      const previousPrice = currentProduct?.recommended_sale_price || null;
      const purchasePrice = currentProduct?.purchase_price || productData?.purchasePrice || 0;
      const suggestion = pricingConfig.last_ai_suggestion;
      
      // Calculate margin at change
      const marginPercent = purchasePrice > 0 
        ? ((pricingConfig.suggested_price - purchasePrice) / purchasePrice) * 100
        : null;

      // Update the product price
      const { error: updateError } = await supabase
        .from("products")
        .update({ recommended_sale_price: pricingConfig.suggested_price })
        .eq("id", productId);

      if (updateError) throw updateError;

      // Record price change in history
      const { error: historyError } = await supabase
        .from("product_price_changes")
        .insert({
          product_id: productId,
          previous_price: previousPrice,
          new_price: pricingConfig.suggested_price,
          change_source: "ai_suggested",
          change_reason: suggestion?.reason || "Prezzo suggerito AI applicato",
          competitor_avg_at_change: suggestion?.avg_competitor_price || null,
          competitor_min_at_change: suggestion?.lowest_competitor_price || null,
          margin_percent_at_change: marginPercent,
        });

      if (historyError) {
        console.error("Error recording price change history:", historyError);
        // Don't throw - price was already updated successfully
      }

      toast.success("Prezzo suggerito applicato");
      await fetchData();
    } catch (error) {
      console.error("Apply suggested price error:", error);
      toast.error("Errore nell'applicazione del prezzo");
    }
  };

  return {
    competitorPrices,
    pricingConfig,
    weeklyData,
    loading,
    searching,
    searchPrices,
    updatePricingConfig,
    applySuggestedPrice,
    refetch: fetchData,
  };
}
