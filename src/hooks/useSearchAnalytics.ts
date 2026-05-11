import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface PopularSearch {
  query: string;
  search_count: number;
}

interface SearchQuery {
  id: string;
  query: string;
  normalized_query: string;
  user_id: string | null;
  company_id: string | null;
  created_at: string;
}

export function usePopularSearches(companyId?: string, limit: number = 10) {
  return useQuery({
    queryKey: ["popular-searches", companyId, limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_popular_searches", {
        p_company_id: companyId || null,
        result_limit: limit,
      });

      if (error) throw error;
      return data as PopularSearch[];
    },
  });
}

export function useSearchQueriesHistory(companyId?: string, days: number = 30) {
  return useQuery({
    queryKey: ["search-queries-history", companyId, days],
    queryFn: async () => {
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - days);

      let query = supabase
        .from("search_queries")
        .select("*")
        .gte("created_at", fromDate.toISOString())
        .order("created_at", { ascending: false });

      if (companyId) {
        query = query.eq("company_id", companyId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as SearchQuery[];
    },
  });
}

export function useTrackSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      query,
      companyId,
      userId,
    }: {
      query: string;
      companyId?: string;
      userId?: string;
    }) => {
      const normalizedQuery = query.toLowerCase().trim();

      const { data, error } = await supabase.from("search_queries").insert({
        query,
        normalized_query: normalizedQuery,
        company_id: companyId || null,
        user_id: userId || null,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["popular-searches"] });
      queryClient.invalidateQueries({ queryKey: ["search-queries-history"] });
    },
  });
}

export function useSearchAnalyticsStats(companyId?: string) {
  return useQuery({
    queryKey: ["search-analytics-stats", companyId],
    queryFn: async () => {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const thisWeek = new Date(today);
      thisWeek.setDate(thisWeek.getDate() - 7);
      const thisMonth = new Date(today);
      thisMonth.setDate(thisMonth.getDate() - 30);

      let baseQuery = supabase.from("search_queries").select("id, created_at");
      if (companyId) {
        baseQuery = baseQuery.eq("company_id", companyId);
      }

      // Get all queries for the month
      const { data: monthData, error } = await baseQuery
        .gte("created_at", thisMonth.toISOString());

      if (error) throw error;

      const queries = monthData || [];
      
      const todayCount = queries.filter(
        (q) => new Date(q.created_at) >= today
      ).length;
      
      const weekCount = queries.filter(
        (q) => new Date(q.created_at) >= thisWeek
      ).length;
      
      const monthCount = queries.length;

      // Get unique queries count
      const { data: uniqueData } = await supabase
        .from("search_queries")
        .select("normalized_query")
        .gte("created_at", thisMonth.toISOString());

      const uniqueQueries = new Set(
        (uniqueData || []).map((q) => q.normalized_query)
      ).size;

      return {
        todayCount,
        weekCount,
        monthCount,
        uniqueQueries,
      };
    },
  });
}
