import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface OpportunityByStage {
  stage_id: string;
  stage_name: string;
  stage_color: string;
  count: number;
  total_value: number;
}

export interface PipelineValueTrend {
  month: string;
  value: number;
}

export interface UpcomingActivity {
  id: string;
  title: string;
  activity_type: string;
  scheduled_at: string;
  opportunity_id: string;
  opportunity_name: string;
}

export const useCRMStats = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["crm-stats", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      // Get opportunities with stages
      const { data: opportunities, error: oppError } = await supabase
        .from("sales_opportunities")
        .select(`
          id,
          name,
          value,
          probability,
          stage_id,
          created_at,
          pipeline_stages(id, name, color, is_won_stage, is_lost_stage)
        `)
        .eq("company_id", currentCompany.id);

      if (oppError) throw oppError;

      // Get upcoming activities
      const { data: activities, error: actError } = await supabase
        .from("opportunity_activities")
        .select(`
          id,
          title,
          activity_type,
          scheduled_at,
          opportunity_id,
          sales_opportunities(name)
        `)
        .eq("is_completed", false)
        .gte("scheduled_at", new Date().toISOString())
        .order("scheduled_at", { ascending: true })
        .limit(10);

      if (actError) throw actError;

      // Get recent leads
      const { data: leads, error: leadsError } = await supabase
        .from("clients")
        .select("id, company_name, created_at, status")
        .eq("company_id", currentCompany.id)
        .eq("status", "lead")
        .order("created_at", { ascending: false })
        .limit(5);

      if (leadsError) throw leadsError;

      // Process opportunities by stage
      const stageMap = new Map<string, OpportunityByStage>();
      let totalPipelineValue = 0;
      let wonCount = 0;
      let lostCount = 0;
      let totalCount = 0;

      opportunities?.forEach((opp: any) => {
        const stage = opp.pipeline_stages;
        if (stage) {
          if (!stageMap.has(stage.id)) {
            stageMap.set(stage.id, {
              stage_id: stage.id,
              stage_name: stage.name,
              stage_color: stage.color || '#6366f1',
              count: 0,
              total_value: 0,
            });
          }
          const stageData = stageMap.get(stage.id)!;
          stageData.count++;
          stageData.total_value += opp.value || 0;
          
          if (!stage.is_won_stage && !stage.is_lost_stage) {
            totalPipelineValue += (opp.value || 0) * ((opp.probability || 0) / 100);
          }
          
          if (stage.is_won_stage) wonCount++;
          if (stage.is_lost_stage) lostCount++;
          totalCount++;
        }
      });

      // Calculate monthly trend (last 6 months)
      const monthlyTrend: PipelineValueTrend[] = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthKey = date.toISOString().substring(0, 7);
        const monthOpps = opportunities?.filter((opp: any) => 
          opp.created_at.startsWith(monthKey)
        ) || [];
        const value = monthOpps.reduce((sum: number, opp: any) => sum + (opp.value || 0), 0);
        monthlyTrend.push({
          month: date.toLocaleDateString('it-IT', { month: 'short', year: '2-digit' }),
          value,
        });
      }

      // Map activities
      const upcomingActivities: UpcomingActivity[] = (activities || []).map((act: any) => ({
        id: act.id,
        title: act.title,
        activity_type: act.activity_type,
        scheduled_at: act.scheduled_at,
        opportunity_id: act.opportunity_id,
        opportunity_name: act.sales_opportunities?.name || 'N/A',
      }));

      // Top opportunities
      const topOpportunities = [...(opportunities || [])]
        .filter((opp: any) => !opp.pipeline_stages?.is_won_stage && !opp.pipeline_stages?.is_lost_stage)
        .sort((a: any, b: any) => (b.value || 0) - (a.value || 0))
        .slice(0, 5);

      return {
        opportunitiesByStage: Array.from(stageMap.values()),
        monthlyTrend,
        upcomingActivities,
        recentLeads: leads || [],
        topOpportunities,
        totalPipelineValue,
        conversionRate: totalCount > 0 ? (wonCount / totalCount) * 100 : 0,
        wonCount,
        lostCount,
        totalCount,
      };
    },
    enabled: !!currentCompany?.id,
  });
};

export const useClientOpportunities = (clientId: string | undefined) => {
  return useQuery({
    queryKey: ["client-opportunities", clientId],
    queryFn: async () => {
      if (!clientId) return [];

      const { data, error } = await supabase
        .from("sales_opportunities")
        .select(`
          id,
          name,
          value,
          probability,
          expected_close_date,
          created_at,
          pipeline_stages(id, name, color, is_won_stage, is_lost_stage)
        `)
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!clientId,
  });
};
