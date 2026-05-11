import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { startOfMonth, endOfMonth, subMonths, format, differenceInDays } from "date-fns";

export interface FunnelStage {
  stage_id: string;
  stage_name: string;
  count: number;
  value: number;
  conversion_rate: number;
  position: number;
}

export interface SalesPerformance {
  user_id: string;
  user_name: string;
  opportunities_won: number;
  opportunities_lost: number;
  total_value: number;
  avg_deal_size: number;
  conversion_rate: number;
  avg_days_to_close: number;
}

export interface SourceAnalysis {
  source: string;
  count: number;
  value: number;
  won_count: number;
  won_rate: number;
}

export interface MonthlyTrend {
  month: string;
  won_value: number;
  lost_value: number;
  pipeline_value: number;
  won_count: number;
  lost_count: number;
  new_count: number;
}

export function useSalesFunnel(pipelineId?: string | null) {
  return useQuery({
    queryKey: ["sales-funnel", pipelineId],
    queryFn: async (): Promise<FunnelStage[]> => {
      let stagesQuery = supabase
        .from("pipeline_stages")
        .select("id, name, position, pipeline_id")
        .order("position");

      if (pipelineId) {
        stagesQuery = stagesQuery.eq("pipeline_id", pipelineId);
      }

      const { data: stages, error: stagesError } = await stagesQuery;
      if (stagesError) throw stagesError;

      const { data: opportunities, error: oppsError } = await supabase
        .from("sales_opportunities")
        .select("id, stage_id, estimated_value");

      if (oppsError) throw oppsError;

      const totalOpps = opportunities?.length || 1;

      const funnel: FunnelStage[] = (stages || []).map((stage) => {
        const stageOpps = opportunities?.filter((o) => o.stage_id === stage.id) || [];
        const count = stageOpps.length;
        const value = stageOpps.reduce((sum, o) => sum + (o.estimated_value || 0), 0);

        return {
          stage_id: stage.id,
          stage_name: stage.name,
          count,
          value,
          conversion_rate: (count / totalOpps) * 100,
          position: stage.position,
        };
      });

      return funnel.sort((a, b) => a.position - b.position);
    },
  });
}

export function useSalesPerformance(dateRange?: { start: Date; end: Date }) {
  return useQuery({
    queryKey: ["sales-performance", dateRange?.start, dateRange?.end],
    queryFn: async (): Promise<SalesPerformance[]> => {
      const startDate = dateRange?.start || subMonths(new Date(), 12);
      const endDate = dateRange?.end || new Date();

      const { data: opportunities, error } = await supabase
        .from("sales_opportunities")
        .select(`id, assigned_to, estimated_value, created_at, actual_close_date, pipeline_stages(is_won, is_lost)`)
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString());

      if (error) throw error;

      const userIds = [...new Set((opportunities || []).map((o: any) => o.assigned_to).filter(Boolean))];
      const { data: employees } = await supabase
        .from("employees")
        .select("user_id, first_name, last_name")
        .in("user_id", userIds);

      const userMap = new Map(employees?.map((e) => [e.user_id, `${e.first_name} ${e.last_name}`]) || []);

      const byUser = new Map<string, any[]>();
      (opportunities || []).forEach((opp: any) => {
        if (!opp.assigned_to) return;
        const existing = byUser.get(opp.assigned_to) || [];
        existing.push(opp);
        byUser.set(opp.assigned_to, existing);
      });

      const performance: SalesPerformance[] = [];

      byUser.forEach((opps, userId) => {
        const won = opps.filter((o: any) => o.pipeline_stages?.is_won);
        const lost = opps.filter((o: any) => o.pipeline_stages?.is_lost);
        const totalValue = won.reduce((sum: number, o: any) => sum + (o.estimated_value || 0), 0);

        const daysToClose = won
          .filter((o: any) => o.actual_close_date)
          .map((o: any) => differenceInDays(new Date(o.actual_close_date), new Date(o.created_at)));
        const avgDays = daysToClose.length > 0 ? daysToClose.reduce((a: number, b: number) => a + b, 0) / daysToClose.length : 0;

        performance.push({
          user_id: userId,
          user_name: userMap.get(userId) || "Utente sconosciuto",
          opportunities_won: won.length,
          opportunities_lost: lost.length,
          total_value: totalValue,
          avg_deal_size: won.length > 0 ? totalValue / won.length : 0,
          conversion_rate: opps.length > 0 ? (won.length / opps.length) * 100 : 0,
          avg_days_to_close: avgDays,
        });
      });

      return performance.sort((a, b) => b.total_value - a.total_value);
    },
  });
}

export function useSourceAnalysis() {
  return useQuery({
    queryKey: ["source-analysis"],
    queryFn: async (): Promise<SourceAnalysis[]> => {
      const { data: opportunities, error } = await supabase
        .from("sales_opportunities")
        .select("id, source, estimated_value, pipeline_stages(is_won)");

      if (error) throw error;

      const bySource = new Map<string, any[]>();
      (opportunities || []).forEach((opp: any) => {
        const source = opp.source || "Non specificato";
        const existing = bySource.get(source) || [];
        existing.push(opp);
        bySource.set(source, existing);
      });

      const analysis: SourceAnalysis[] = [];

      bySource.forEach((opps, source) => {
        const won = opps.filter((o: any) => o.pipeline_stages?.is_won);
        const totalValue = opps.reduce((sum: number, o: any) => sum + (o.estimated_value || 0), 0);

        analysis.push({
          source,
          count: opps.length,
          value: totalValue,
          won_count: won.length,
          won_rate: opps.length > 0 ? (won.length / opps.length) * 100 : 0,
        });
      });

      return analysis.sort((a, b) => b.count - a.count);
    },
  });
}

export function useMonthlyTrend(months: number = 12) {
  return useQuery({
    queryKey: ["monthly-trend", months],
    queryFn: async (): Promise<MonthlyTrend[]> => {
      const startDate = startOfMonth(subMonths(new Date(), months - 1));

      const { data: opportunities, error } = await supabase
        .from("sales_opportunities")
        .select("id, estimated_value, created_at, actual_close_date, pipeline_stages(is_won, is_lost)")
        .gte("created_at", startDate.toISOString());

      if (error) throw error;

      const trends: MonthlyTrend[] = [];

      for (let i = 0; i < months; i++) {
        const monthStart = startOfMonth(subMonths(new Date(), months - 1 - i));
        const monthEnd = endOfMonth(monthStart);
        const monthKey = format(monthStart, "yyyy-MM");

        const monthOpps = (opportunities || []).filter((o: any) => {
          const created = new Date(o.created_at);
          return created >= monthStart && created <= monthEnd;
        });

        const closedInMonth = (opportunities || []).filter((o: any) => {
          if (!o.actual_close_date) return false;
          const closed = new Date(o.actual_close_date);
          return closed >= monthStart && closed <= monthEnd;
        });

        const won = closedInMonth.filter((o: any) => o.pipeline_stages?.is_won);
        const lost = closedInMonth.filter((o: any) => o.pipeline_stages?.is_lost);

        trends.push({
          month: monthKey,
          won_value: won.reduce((sum: number, o: any) => sum + (o.estimated_value || 0), 0),
          lost_value: lost.reduce((sum: number, o: any) => sum + (o.estimated_value || 0), 0),
          pipeline_value: monthOpps.reduce((sum: number, o: any) => sum + (o.estimated_value || 0), 0),
          won_count: won.length,
          lost_count: lost.length,
          new_count: monthOpps.length,
        });
      }

      return trends;
    },
  });
}
