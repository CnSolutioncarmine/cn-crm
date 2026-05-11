import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface PricingAnalyticsSummary {
  total_products: number;
  below_cost: number;
  low_margin: number;
  margin_10_20: number;
  margin_20_30: number;
  margin_30_plus: number;
  avg_margin: number;
  value_at_risk: number;
}

interface MarginDistribution {
  segment: string;
  count: number;
  percentage: number;
  color: string;
}

interface CriticalProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  purchase_price: number;
  sale_price: number;
  margin_pct: number;
}

interface WeeklyTrend {
  week_start: string;
  avg_margin: number;
  price_changes: number;
  products_updated: number;
}

export function usePricingAnalyticsSummary() {
  return useQuery({
    queryKey: ["pricing-analytics-summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pricing_analytics_summary")
        .select("*")
        .single();

      if (error) throw error;
      return data as PricingAnalyticsSummary;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

export function useMarginDistribution() {
  return useQuery({
    queryKey: ["margin-distribution"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_margin_distribution");

      if (error) throw error;
      return (data as MarginDistribution[]) || [];
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useCriticalProducts(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ["critical-products", limit, offset],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_critical_products", {
        p_limit: limit,
        p_offset: offset,
      });

      if (error) throw error;
      return (data as CriticalProduct[]) || [];
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useWeeklyPriceTrends(weeks = 8) {
  return useQuery({
    queryKey: ["weekly-price-trends", weeks],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_weekly_price_trends", {
        p_weeks: weeks,
      });

      if (error) throw error;
      return (data as WeeklyTrend[]) || [];
    },
    staleTime: 1000 * 60 * 5,
  });
}
