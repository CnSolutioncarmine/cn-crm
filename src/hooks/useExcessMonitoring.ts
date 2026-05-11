import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { differenceInDays } from "date-fns";

export interface ExcessMonitoringData {
  contract_id: string;
  contract_number: string;
  client_id: string;
  client_name: string;
  machine_model: string | null;
  serial_number: string | null;
  // Current excess data
  excess_bw: number;
  excess_color: number;
  excess_amount_bw: number;
  excess_amount_color: number;
  total_excess_amount: number;
  copies_produced_bw: number;
  copies_produced_color: number;
  copies_included_bw: number;
  copies_included_color: number;
  price_per_copy_bw: number;
  price_per_copy_color: number;
  // Thresholds
  threshold_bw: number | null;
  threshold_color: number | null;
  notification_enabled: boolean;
  // Period data
  period_from: string | null;
  period_to: string | null;
  days_in_period: number;
  days_elapsed: number;
  period_progress: number;
  // Predictions
  daily_avg_bw: number;
  daily_avg_color: number;
  predicted_total_bw: number;
  predicted_total_color: number;
  predicted_excess_bw: number;
  predicted_excess_color: number;
  predicted_excess_amount: number;
  // Risk level
  risk_level: 'critical' | 'warning' | 'attention' | 'ok';
  trend_percentage_bw: number;
  trend_percentage_color: number;
}

function calculateRiskLevel(
  predictedExcess: number,
  threshold: number | null,
  currentExcess: number
): 'critical' | 'warning' | 'attention' | 'ok' {
  if (!threshold) {
    return currentExcess > 0 ? 'attention' : 'ok';
  }
  
  if (predictedExcess >= threshold * 1.5) return 'critical';
  if (predictedExcess >= threshold) return 'warning';
  if (predictedExcess >= threshold * 0.8) return 'attention';
  return 'ok';
}

export function useExcessMonitoring() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ['excess-monitoring', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      // Get all draft copy billing rows with contract and client info
      const { data: rows, error } = await supabase
        .from('copy_billing_rows')
        .select(`
          *,
          contract:contracts!inner(
            id,
            contract_number,
            client_id,
            machine_id,
            excess_notification_enabled,
            excess_notification_threshold_bw,
            excess_notification_threshold_color,
            client:clients(id, company_name),
            machine:machines(id, brand, model, serial_number)
          )
        `)
        .eq('status', 'draft')
        .eq('company_id', currentCompany.id);

      if (error) throw error;

      // Group by contract
      const contractMap = new Map<string, ExcessMonitoringData>();

      for (const row of rows || []) {
        const contract = row.contract as any;
        const contractId = contract.id;

        if (!contractMap.has(contractId)) {
          // Calculate period info
          const periodFrom = row.period_from ? new Date(row.period_from) : new Date();
          const periodTo = row.period_to ? new Date(row.period_to) : new Date();
          const today = new Date();
          
          const daysInPeriod = differenceInDays(periodTo, periodFrom) + 1;
          const daysElapsed = Math.max(1, Math.min(differenceInDays(today, periodFrom) + 1, daysInPeriod));
          const periodProgress = Math.min((daysElapsed / daysInPeriod) * 100, 100);

          contractMap.set(contractId, {
            contract_id: contractId,
            contract_number: contract.contract_number,
            client_id: contract.client?.id || '',
            client_name: contract.client?.company_name || 'N/D',
            machine_model: contract.machine ? `${contract.machine.brand} ${contract.machine.model}` : null,
            serial_number: contract.machine?.serial_number || null,
            excess_bw: 0,
            excess_color: 0,
            excess_amount_bw: 0,
            excess_amount_color: 0,
            total_excess_amount: 0,
            copies_produced_bw: 0,
            copies_produced_color: 0,
            copies_included_bw: 0,
            copies_included_color: 0,
            price_per_copy_bw: 0,
            price_per_copy_color: 0,
            threshold_bw: contract.excess_notification_threshold_bw,
            threshold_color: contract.excess_notification_threshold_color,
            notification_enabled: contract.excess_notification_enabled || false,
            period_from: row.period_from,
            period_to: row.period_to,
            days_in_period: daysInPeriod,
            days_elapsed: daysElapsed,
            period_progress: periodProgress,
            daily_avg_bw: 0,
            daily_avg_color: 0,
            predicted_total_bw: 0,
            predicted_total_color: 0,
            predicted_excess_bw: 0,
            predicted_excess_color: 0,
            predicted_excess_amount: 0,
            risk_level: 'ok',
            trend_percentage_bw: 0,
            trend_percentage_color: 0,
          });
        }

        const data = contractMap.get(contractId)!;

        // Aggregate based on counter type
        if (row.counter_type === 'bw') {
          data.excess_bw += row.copies_excess || 0;
          data.copies_produced_bw += row.copies_produced || 0;
          data.copies_included_bw += row.copies_included || 0;
          data.price_per_copy_bw = row.price_per_copy || 0;
          data.excess_amount_bw += row.total_amount || 0;
        } else {
          data.excess_color += row.copies_excess || 0;
          data.copies_produced_color += row.copies_produced || 0;
          data.copies_included_color += row.copies_included || 0;
          data.price_per_copy_color = row.price_per_copy || 0;
          data.excess_amount_color += row.total_amount || 0;
        }
      }

      // Calculate predictions and risk levels
      const result: ExcessMonitoringData[] = [];

      for (const [, data] of contractMap) {
        // Total excess amount
        data.total_excess_amount = data.excess_amount_bw + data.excess_amount_color;

        // Daily averages
        data.daily_avg_bw = data.copies_produced_bw / Math.max(1, data.days_elapsed);
        data.daily_avg_color = data.copies_produced_color / Math.max(1, data.days_elapsed);

        // Predicted totals at end of period
        data.predicted_total_bw = Math.round(data.daily_avg_bw * data.days_in_period);
        data.predicted_total_color = Math.round(data.daily_avg_color * data.days_in_period);

        // Predicted excess at end of period
        data.predicted_excess_bw = Math.max(0, data.predicted_total_bw - data.copies_included_bw);
        data.predicted_excess_color = Math.max(0, data.predicted_total_color - data.copies_included_color);

        // Predicted excess amount
        data.predicted_excess_amount = 
          (data.predicted_excess_bw * data.price_per_copy_bw) +
          (data.predicted_excess_color * data.price_per_copy_color);

        // Calculate trend percentages (compared to expected daily average)
        const expectedDailyBw = data.copies_included_bw / Math.max(1, data.days_in_period);
        const expectedDailyColor = data.copies_included_color / Math.max(1, data.days_in_period);

        data.trend_percentage_bw = expectedDailyBw > 0 
          ? ((data.daily_avg_bw - expectedDailyBw) / expectedDailyBw) * 100 
          : 0;
        data.trend_percentage_color = expectedDailyColor > 0 
          ? ((data.daily_avg_color - expectedDailyColor) / expectedDailyColor) * 100 
          : 0;

        // Calculate risk level based on predicted excess
        const maxPredictedExcess = Math.max(data.predicted_excess_bw, data.predicted_excess_color);
        const maxThreshold = data.threshold_bw || data.threshold_color;
        const maxCurrentExcess = Math.max(data.excess_bw, data.excess_color);
        
        data.risk_level = calculateRiskLevel(maxPredictedExcess, maxThreshold, maxCurrentExcess);

        // Only include contracts with excess or predicted excess
        if (data.total_excess_amount > 0 || data.predicted_excess_amount > 0) {
          result.push(data);
        }
      }

      // Sort by predicted excess amount (descending)
      return result.sort((a, b) => b.predicted_excess_amount - a.predicted_excess_amount);
    },
    enabled: !!currentCompany?.id,
    refetchInterval: 60000, // Refresh every minute
  });
}

// Hook for summary stats
export function useExcessMonitoringStats() {
  const { data: monitoring = [] } = useExcessMonitoring();

  const stats = {
    totalCurrentExcess: monitoring.reduce((sum, m) => sum + m.total_excess_amount, 0),
    totalPredictedExcess: monitoring.reduce((sum, m) => sum + m.predicted_excess_amount, 0),
    contractsWithExcess: monitoring.length,
    contractsAtRisk: monitoring.filter(m => m.risk_level === 'critical' || m.risk_level === 'warning').length,
    totalExcessBw: monitoring.reduce((sum, m) => sum + m.excess_bw, 0),
    totalExcessColor: monitoring.reduce((sum, m) => sum + m.excess_color, 0),
    avgDailyBw: monitoring.length > 0 
      ? monitoring.reduce((sum, m) => sum + m.daily_avg_bw, 0) / monitoring.length 
      : 0,
    avgDailyColor: monitoring.length > 0 
      ? monitoring.reduce((sum, m) => sum + m.daily_avg_color, 0) / monitoring.length 
      : 0,
  };

  return stats;
}
