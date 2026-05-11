import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { differenceInDays, addDays, format, subDays } from "date-fns";

export type RiskLevel = 'critical' | 'warning' | 'attention' | 'ok';
export type ReadingStatus = 'missing' | 'warning' | 'ok';

export interface BillingPrediction {
  // Contract info
  contract_id: string;
  contract_number: string;
  contract_type: string;
  client_id: string;
  client_name: string;
  machine_id: string | null;
  machine_model: string | null;
  serial_number: string | null;
  
  // Period info
  period_start: string;
  period_end: string;
  days_total: number;
  days_elapsed: number;
  days_remaining: number;
  period_progress: number;
  
  // Fee (certain amount)
  fee_amount: number;
  financial_amount: number;
  service_amount: number;
  fee_status: string;
  is_financed: boolean; // noleggio_finanziato
  
  // B/N excess prediction
  included_bw: number;
  current_produced_bw: number;
  avg_daily_bw: number;
  predicted_total_bw: number;
  predicted_excess_bw: number;
  price_bw: number;
  predicted_excess_amount_bw: number;
  trend_bw: 'up' | 'down' | 'stable';
  
  // Color excess prediction
  included_color: number;
  current_produced_color: number;
  avg_daily_color: number;
  predicted_total_color: number;
  predicted_excess_color: number;
  price_color: number;
  predicted_excess_amount_color: number;
  trend_color: 'up' | 'down' | 'stable';
  
  // Totals
  total_excess_amount: number;
  total_invoice_amount: number;
  
  // Reliability metrics
  readings_count: number;
  last_reading_date: string | null;
  days_since_reading: number | null;
  confidence: number; // 0-100
  
  // Risk assessment
  risk_level: RiskLevel;
  risk_score: number; // 0-100
  alerts: string[];
  
  // Reading status (traffic light)
  reading_status: ReadingStatus;
  reading_status_reason: string;
}

export interface BillingPredictionStats {
  totalFeeAmount: number;
  totalExcessAmount: number;
  totalInvoiceAmount: number;
  contractsCount: number;
  contractsAtRisk: number;
  contractsCritical: number;
  contractsWithoutData: number;
  avgConfidence: number;
  // Reading status counts
  readingsMissing: number;
  readingsWarning: number;
  readingsOk: number;
  // Financed contracts
  financedContractsCount: number;
  financedExcessAmount: number;
}

function calculateReadingStatus(
  readingsCount: number,
  daysSinceReading: number | null,
  periodStart: string,
  lastReadingDate: string | null
): { status: ReadingStatus; reason: string } {
  // RED: No readings at all
  if (readingsCount === 0) {
    return { status: 'missing', reason: 'Nessuna lettura registrata' };
  }
  
  // RED: Last reading too old (> 7 days)
  if (daysSinceReading !== null && daysSinceReading > 7) {
    return { status: 'missing', reason: `Ultima lettura ${daysSinceReading} giorni fa` };
  }
  
  // RED: No reading in current billing period
  if (lastReadingDate) {
    const periodStartDate = new Date(periodStart);
    const lastReading = new Date(lastReadingDate);
    if (lastReading < periodStartDate) {
      return { status: 'missing', reason: 'Nessuna lettura nel periodo corrente' };
    }
  }
  
  // ORANGE: Readings present but need attention
  if (daysSinceReading !== null && daysSinceReading >= 3 && daysSinceReading <= 7) {
    return { status: 'warning', reason: `Lettura da aggiornare (${daysSinceReading}gg)` };
  }
  
  if (readingsCount < 3) {
    return { status: 'warning', reason: 'Poche letture nel periodo' };
  }
  
  // GREEN: All good
  return { status: 'ok', reason: 'Letture aggiornate' };
}

function calculateTrend(readings: { counter_bw: number; counter_color: number; reading_date: string }[]): { bw: 'up' | 'down' | 'stable'; color: 'up' | 'down' | 'stable' } {
  if (readings.length < 3) return { bw: 'stable', color: 'stable' };
  
  // Compare first half avg daily to second half avg daily
  const mid = Math.floor(readings.length / 2);
  const firstHalf = readings.slice(0, mid);
  const secondHalf = readings.slice(mid);
  
  const avgFirstBw = firstHalf.reduce((sum, r, i) => {
    if (i === 0) return 0;
    return sum + (r.counter_bw - firstHalf[i - 1].counter_bw);
  }, 0) / Math.max(1, firstHalf.length - 1);
  
  const avgSecondBw = secondHalf.reduce((sum, r, i) => {
    if (i === 0) return 0;
    return sum + (r.counter_bw - secondHalf[i - 1].counter_bw);
  }, 0) / Math.max(1, secondHalf.length - 1);
  
  const avgFirstColor = firstHalf.reduce((sum, r, i) => {
    if (i === 0) return 0;
    return sum + ((r.counter_color || 0) - (firstHalf[i - 1].counter_color || 0));
  }, 0) / Math.max(1, firstHalf.length - 1);
  
  const avgSecondColor = secondHalf.reduce((sum, r, i) => {
    if (i === 0) return 0;
    return sum + ((r.counter_color || 0) - (secondHalf[i - 1].counter_color || 0));
  }, 0) / Math.max(1, secondHalf.length - 1);
  
  const threshold = 0.15; // 15% change
  
  return {
    bw: avgSecondBw > avgFirstBw * (1 + threshold) ? 'up' : avgSecondBw < avgFirstBw * (1 - threshold) ? 'down' : 'stable',
    color: avgSecondColor > avgFirstColor * (1 + threshold) ? 'up' : avgSecondColor < avgFirstColor * (1 - threshold) ? 'down' : 'stable'
  };
}

function calculateRiskLevel(
  predictedExcessAmount: number,
  currentExcessBw: number,
  currentExcessColor: number,
  includedBw: number,
  includedColor: number,
  daysRemaining: number,
  confidence: number
): { level: RiskLevel; score: number } {
  let score = 0;
  
  // High predicted excess amount
  if (predictedExcessAmount > 500) score += 40;
  else if (predictedExcessAmount > 200) score += 25;
  else if (predictedExcessAmount > 100) score += 15;
  else if (predictedExcessAmount > 0) score += 5;
  
  // Already over included
  const totalIncluded = includedBw + includedColor;
  const totalCurrentExcess = currentExcessBw + currentExcessColor;
  if (totalIncluded > 0) {
    const overagePercent = totalCurrentExcess / totalIncluded;
    if (overagePercent > 0.5) score += 30;
    else if (overagePercent > 0.2) score += 20;
    else if (overagePercent > 0) score += 10;
  }
  
  // Days remaining - less time = less chance to catch up
  if (daysRemaining <= 5) score += 15;
  else if (daysRemaining <= 10) score += 10;
  
  // Low confidence means uncertain
  if (confidence < 30) score -= 10; // Less certain of risk
  
  score = Math.min(100, Math.max(0, score));
  
  let level: RiskLevel = 'ok';
  if (score >= 70) level = 'critical';
  else if (score >= 50) level = 'warning';
  else if (score >= 25) level = 'attention';
  
  return { level, score };
}

function getFrequencyMultiplier(frequency: string): number {
  switch (frequency) {
    case 'mensile': return 1;
    case 'bimestrale': return 2;
    case 'trimestrale': return 3;
    case 'quadrimestrale': return 4;
    case 'semestrale': return 6;
    case 'annuale': return 12;
    default: return 1;
  }
}

export function useBillingPredictions() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ['billing-predictions', currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const today = new Date();
      const thirtyDaysAgo = subDays(today, 30);
      
      // Get active contracts with fee rows to process
      const { data: feeRows, error: feeError } = await supabase
        .from('fee_billing_rows')
        .select(`
          *,
          contract:contracts!inner(
            id,
            contract_number,
            contract_type,
            client_id,
            machine_id,
            included_copies_bw,
            included_copies_color,
            extra_copy_cost_bw,
            extra_copy_cost_color,
            fee_billing_frequency,
            copies_billing_frequency_mono,
            copies_billing_frequency_color,
            client:clients(id, company_name),
            machine:machines(id, brand, model, serial_number)
          )
        `)
        .eq('status', 'to_process')
        .eq('company_id', currentCompany.id);
      
      if (feeError) throw feeError;
      
      // Group fee rows by contract
      const contractMap = new Map<string, {
        feeRow: typeof feeRows[0];
        contract: any;
      }>();
      
      for (const row of feeRows || []) {
        const contractId = row.contract_id;
        if (!contractMap.has(contractId)) {
          contractMap.set(contractId, {
            feeRow: row,
            contract: row.contract
          });
        }
      }
      
      // Get meter readings for the past 30 days for all machines
      const machineIds = [...contractMap.values()]
        .map(c => c.contract.machine_id)
        .filter(Boolean);
      
      let readingsMap = new Map<string, any[]>();
      
      if (machineIds.length > 0) {
        const { data: readings } = await supabase
          .from('meter_readings')
          .select('machine_id, counter_bw, counter_color, reading_date, reading_at')
          .in('machine_id', machineIds)
          .gte('reading_date', format(thirtyDaysAgo, 'yyyy-MM-dd'))
          .order('reading_at', { ascending: true });
        
        // Group readings by machine
        for (const reading of readings || []) {
          if (!readingsMap.has(reading.machine_id)) {
            readingsMap.set(reading.machine_id, []);
          }
          readingsMap.get(reading.machine_id)!.push(reading);
        }
      }
      
      // Also get copy billing rows draft to understand current production
      const { data: copyRows } = await supabase
        .from('copy_billing_rows')
        .select('*')
        .eq('status', 'draft')
        .eq('company_id', currentCompany.id);
      
      // Group copy rows by contract
      const copyRowsMap = new Map<string, { bw: any[]; color: any[] }>();
      for (const row of copyRows || []) {
        if (!copyRowsMap.has(row.contract_id)) {
          copyRowsMap.set(row.contract_id, { bw: [], color: [] });
        }
        if (row.counter_type === 'bw') {
          copyRowsMap.get(row.contract_id)!.bw.push(row);
        } else {
          copyRowsMap.get(row.contract_id)!.color.push(row);
        }
      }
      
      // Build predictions
      const predictions: BillingPrediction[] = [];
      
      for (const [contractId, { feeRow, contract }] of contractMap) {
        const isFinanced = contract.contract_type === 'noleggio_finanziato';
        const machineId = contract.machine_id;
        const readings = machineId ? (readingsMap.get(machineId) || []) : [];
        const contractCopyRows = copyRowsMap.get(contractId) || { bw: [], color: [] };
        
        // Period info
        const periodStart = feeRow.period_from;
        const periodEnd = feeRow.period_to;
        const periodStartDate = new Date(periodStart);
        const periodEndDate = new Date(periodEnd);
        const daysTotal = differenceInDays(periodEndDate, periodStartDate) + 1;
        const daysElapsed = Math.max(1, Math.min(differenceInDays(today, periodStartDate) + 1, daysTotal));
        const daysRemaining = Math.max(0, daysTotal - daysElapsed);
        const periodProgress = Math.min(100, (daysElapsed / daysTotal) * 100);
        
        // Fee amounts
        const feeAmount = Number(feeRow.fee_amount) || 0;
        const financialAmount = Number(feeRow.financial_amount) || 0;
        const serviceAmount = Number(feeRow.service_amount) || 0;
        
        // Calculate included copies for the period (use copy frequency for each type)
        const freqMultiplierBw = getFrequencyMultiplier(contract.copies_billing_frequency_mono || contract.fee_billing_frequency || 'mensile');
        const freqMultiplierColor = getFrequencyMultiplier(contract.copies_billing_frequency_color || contract.fee_billing_frequency || 'mensile');
        const includedBw = (contract.included_copies_bw || 0) * freqMultiplierBw;
        const includedColor = (contract.included_copies_color || 0) * freqMultiplierColor;
        const priceBw = contract.extra_copy_cost_bw || 0;
        const priceColor = contract.extra_copy_cost_color || 0;
        
        // Current produced copies from copy billing rows
        const currentProducedBw = contractCopyRows.bw.reduce((sum, r) => sum + (r.copies_produced || 0), 0);
        const currentProducedColor = contractCopyRows.color.reduce((sum, r) => sum + (r.copies_produced || 0), 0);
        
        // Calculate daily averages from MPS readings
        let avgDailyBw = 0;
        let avgDailyColor = 0;
        let lastReadingDate: string | null = null;
        let daysSinceReading: number | null = null;
        
        if (readings.length >= 2) {
          const sortedReadings = [...readings].sort((a, b) => 
            new Date(a.reading_at || a.reading_date).getTime() - new Date(b.reading_at || b.reading_date).getTime()
          );
          
          const firstReading = sortedReadings[0];
          const lastReading = sortedReadings[sortedReadings.length - 1];
          
          const daysBetween = Math.max(1, differenceInDays(
            new Date(lastReading.reading_at || lastReading.reading_date),
            new Date(firstReading.reading_at || firstReading.reading_date)
          ));
          
          const deltaBw = lastReading.counter_bw - firstReading.counter_bw;
          const deltaColor = (lastReading.counter_color || 0) - (firstReading.counter_color || 0);
          
          avgDailyBw = deltaBw / daysBetween;
          avgDailyColor = deltaColor / daysBetween;
          
          lastReadingDate = lastReading.reading_date;
          daysSinceReading = differenceInDays(today, new Date(lastReading.reading_at || lastReading.reading_date));
        } else if (daysElapsed > 0 && (currentProducedBw > 0 || currentProducedColor > 0)) {
          // Fallback: use copy billing rows to estimate
          avgDailyBw = currentProducedBw / daysElapsed;
          avgDailyColor = currentProducedColor / daysElapsed;
        }
        
        // Predict totals at end of period
        const predictedTotalBw = Math.round(avgDailyBw * daysTotal);
        const predictedTotalColor = Math.round(avgDailyColor * daysTotal);
        
        // Calculate predicted excess
        const predictedExcessBw = Math.max(0, predictedTotalBw - includedBw);
        const predictedExcessColor = Math.max(0, predictedTotalColor - includedColor);
        const predictedExcessAmountBw = predictedExcessBw * priceBw;
        const predictedExcessAmountColor = predictedExcessColor * priceColor;
        const totalExcessAmount = predictedExcessAmountBw + predictedExcessAmountColor;
        
        // Total invoice (for financed contracts, only show excess)
        const totalInvoiceAmount = isFinanced ? totalExcessAmount : feeAmount + totalExcessAmount;
        
        // Calculate trends
        const trends = calculateTrend(readings);
        
        // Calculate confidence
        let confidence = 0;
        if (readings.length >= 10) confidence = 90;
        else if (readings.length >= 5) confidence = 70;
        else if (readings.length >= 2) confidence = 50;
        else if (currentProducedBw > 0 || currentProducedColor > 0) confidence = 30;
        
        // Adjust confidence based on recency of data
        if (daysSinceReading !== null) {
          if (daysSinceReading > 7) confidence = Math.max(0, confidence - 20);
          else if (daysSinceReading > 3) confidence = Math.max(0, confidence - 10);
        }
        
        // Calculate current excess (already over)
        const currentExcessBw = Math.max(0, currentProducedBw - includedBw);
        const currentExcessColor = Math.max(0, currentProducedColor - includedColor);
        
        // Risk assessment
        const { level: riskLevel, score: riskScore } = calculateRiskLevel(
          totalExcessAmount,
          currentExcessBw,
          currentExcessColor,
          includedBw,
          includedColor,
          daysRemaining,
          confidence
        );
        
        // Generate alerts
        const alerts: string[] = [];
        if (daysSinceReading !== null && daysSinceReading > 5) {
          alerts.push(`Nessuna lettura da ${daysSinceReading} giorni`);
        }
        if (readings.length === 0 && !currentProducedBw && !currentProducedColor) {
          alerts.push('Dati insufficienti per previsione');
        }
        if (currentExcessBw > 0 || currentExcessColor > 0) {
          alerts.push('Soglia già superata');
        }
        if (trends.bw === 'up' && predictedExcessBw > 0) {
          alerts.push('Trend B/N in aumento');
        }
        if (trends.color === 'up' && predictedExcessColor > 0) {
          alerts.push('Trend Colore in aumento');
        }
        
        predictions.push({
          contract_id: contractId,
          contract_number: contract.contract_number,
          contract_type: contract.contract_type,
          client_id: contract.client?.id || '',
          client_name: contract.client?.company_name || 'N/D',
          machine_id: machineId,
          machine_model: contract.machine ? `${contract.machine.brand} ${contract.machine.model}` : null,
          serial_number: contract.machine?.serial_number || null,
          
          period_start: periodStart,
          period_end: periodEnd,
          days_total: daysTotal,
          days_elapsed: daysElapsed,
          days_remaining: daysRemaining,
          period_progress: periodProgress,
          
          fee_amount: feeAmount,
          financial_amount: financialAmount,
          service_amount: serviceAmount,
          fee_status: feeRow.status,
          is_financed: isFinanced,
          
          included_bw: includedBw,
          current_produced_bw: currentProducedBw,
          avg_daily_bw: avgDailyBw,
          predicted_total_bw: predictedTotalBw,
          predicted_excess_bw: predictedExcessBw,
          price_bw: priceBw,
          predicted_excess_amount_bw: predictedExcessAmountBw,
          trend_bw: trends.bw,
          
          included_color: includedColor,
          current_produced_color: currentProducedColor,
          avg_daily_color: avgDailyColor,
          predicted_total_color: predictedTotalColor,
          predicted_excess_color: predictedExcessColor,
          price_color: priceColor,
          predicted_excess_amount_color: predictedExcessAmountColor,
          trend_color: trends.color,
          
          total_excess_amount: totalExcessAmount,
          total_invoice_amount: totalInvoiceAmount,
          
          readings_count: readings.length,
          last_reading_date: lastReadingDate,
          days_since_reading: daysSinceReading,
          confidence,
          
          // Calculate reading status (traffic light)
          reading_status: calculateReadingStatus(readings.length, daysSinceReading, periodStart, lastReadingDate).status,
          reading_status_reason: calculateReadingStatus(readings.length, daysSinceReading, periodStart, lastReadingDate).reason,
          
          risk_level: riskLevel,
          risk_score: riskScore,
          alerts
        });
      }
      
      // Sort by risk score descending
      return predictions.sort((a, b) => b.risk_score - a.risk_score);
    },
    enabled: !!currentCompany?.id,
    refetchInterval: 60000, // Refresh every minute
  });
}

export function useBillingPredictionStats() {
  const { data: predictions = [] } = useBillingPredictions();
  
  const financedPredictions = predictions.filter(p => p.is_financed);
  
  const stats: BillingPredictionStats = {
    totalFeeAmount: predictions.reduce((sum, p) => sum + (p.is_financed ? 0 : p.fee_amount), 0),
    totalExcessAmount: predictions.reduce((sum, p) => sum + p.total_excess_amount, 0),
    totalInvoiceAmount: predictions.reduce((sum, p) => sum + p.total_invoice_amount, 0),
    contractsCount: predictions.length,
    contractsAtRisk: predictions.filter(p => p.risk_level === 'critical' || p.risk_level === 'warning').length,
    contractsCritical: predictions.filter(p => p.risk_level === 'critical').length,
    contractsWithoutData: predictions.filter(p => p.confidence < 30).length,
    avgConfidence: predictions.length > 0 
      ? predictions.reduce((sum, p) => sum + p.confidence, 0) / predictions.length 
      : 0,
    // Reading status counts
    readingsMissing: predictions.filter(p => p.reading_status === 'missing').length,
    readingsWarning: predictions.filter(p => p.reading_status === 'warning').length,
    readingsOk: predictions.filter(p => p.reading_status === 'ok').length,
    // Financed contracts
    financedContractsCount: financedPredictions.length,
    financedExcessAmount: financedPredictions.reduce((sum, p) => sum + p.total_excess_amount, 0),
  };
  
  return stats;
}
