import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { format } from "date-fns";
import { getFrequencyMonths, appendProRataSuffix } from "@/utils/proRataCalculations";
import { 
  generateCalendarAlignedPeriods, 
  generateBillingProRataNote, 
  applyProRataAmount, 
  applyProRataCopies 
} from "@/utils/billingPeriodGenerator";

export interface CopyBillingRow {
  id: string;
  contract_id: string;
  counter_group_id: string | null;
  company_id: string | null;
  counter_type: 'bw' | 'color';
  period_from: string;
  period_to: string;
  issue_date: string | null;
  copies_start: number;
  copies_end: number;
  copies_produced: number;
  copies_included: number;
  copies_excess: number;
  price_per_copy: number;
  total_amount: number;
  status: 'to_process' | 'draft' | 'invoiced' | 'cancelled';
  description: string | null;
  notes: string | null;
  invoice_number: string | null;
  invoice_series: string | null;
  invoice_date: string | null;
  doc_type: string | null;
  article_code: string | null;
  article_position: number | null;
  article_description: string | null;
  unit_of_measure: string | null;
  counterpart: string | null;
  is_estimated?: boolean;
  created_at: string;
  updated_at: string;
}

export function useCopyBillingRows(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const { data: copyBillingRows = [], isLoading } = useQuery({
    queryKey: ['copy-billing-rows', contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('copy_billing_rows')
        .select('*')
        .eq('contract_id', contractId)
        .order('period_from', { ascending: true });

      if (error) throw error;
      return data as CopyBillingRow[];
    },
    enabled: !!contractId,
  });

  const createMutation = useMutation({
    mutationFn: async (row: Omit<CopyBillingRow, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('copy_billing_rows')
        .insert({ ...row, company_id: currentCompany?.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', contractId] });
      toast.success('Riga costi copia creata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CopyBillingRow> & { id: string }) => {
      const { data, error } = await supabase
        .from('copy_billing_rows')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', contractId] });
      toast.success('Riga aggiornata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('copy_billing_rows')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', contractId] });
      toast.success('Riga eliminata');
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });

  // Calculate totals by counter type
  const bwRows = copyBillingRows.filter(r => r.counter_type === 'bw');
  const colorRows = copyBillingRows.filter(r => r.counter_type === 'color');

  const totals = {
    bw: {
      copies_produced: bwRows.reduce((sum, r) => sum + (r.copies_produced || 0), 0),
      copies_excess: bwRows.reduce((sum, r) => sum + (r.copies_excess || 0), 0),
      total_amount: bwRows.reduce((sum, r) => sum + (r.total_amount || 0), 0),
    },
    color: {
      copies_produced: colorRows.reduce((sum, r) => sum + (r.copies_produced || 0), 0),
      copies_excess: colorRows.reduce((sum, r) => sum + (r.copies_excess || 0), 0),
      total_amount: colorRows.reduce((sum, r) => sum + (r.total_amount || 0), 0),
    },
    total: copyBillingRows.reduce((sum, r) => sum + (r.total_amount || 0), 0),
  };

  return {
    copyBillingRows,
    bwRows,
    colorRows,
    isLoading,
    totals,
    createCopyBillingRow: createMutation.mutate,
    updateCopyBillingRow: updateMutation.mutate,
    deleteCopyBillingRow: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

// Note: getFrequencyMonths is now imported from proRataCalculations

// Generate copy billing rows mutation with pro-rata support
export function useGenerateCopyBillingRows() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      counterType,
      startDate,
      endDate,
      frequency,
      copiesIncluded,
      pricePerCopy,
      counterGroupId,
    }: {
      contractId: string;
      counterType: 'bw' | 'color';
      startDate: string;
      endDate: string;
      frequency: string;
      copiesIncluded: number;
      pricePerCopy: number;
      counterGroupId?: string;
    }) => {
      const frequencyMonths = getFrequencyMonths(frequency);
      const contractStart = new Date(startDate);
      const contractEnd = new Date(endDate);

      // Generate calendar-aligned periods
      const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
      
      const rows: Omit<CopyBillingRow, 'id' | 'created_at' | 'updated_at'>[] = [];

      for (const period of periods) {
        let periodCopiesIncluded = copiesIncluded;
        let description = `Costi copia ${counterType === 'bw' ? 'B/N' : 'Colore'} - ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
        let notes: string | null = null;

        if (period.isProRata) {
          periodCopiesIncluded = applyProRataCopies(copiesIncluded, period.proRataFactor);
          description = appendProRataSuffix(description);
          notes = generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, copiesIncluded, 'copies');
        }

        rows.push({
          contract_id: contractId,
          counter_group_id: counterGroupId || null,
          company_id: currentCompany?.id || null,
          counter_type: counterType,
          period_from: format(period.periodStart, 'yyyy-MM-dd'),
          period_to: format(period.periodEnd, 'yyyy-MM-dd'),
          issue_date: null,
          copies_start: 0,
          copies_end: 0,
          copies_produced: 0,
          copies_included: periodCopiesIncluded,
          copies_excess: 0,
          price_per_copy: pricePerCopy,
          total_amount: 0,
          status: 'to_process',
          description,
          notes,
          invoice_number: null,
          invoice_series: null,
          invoice_date: null,
          doc_type: null,
          article_code: null,
          article_position: null,
          article_description: null,
          unit_of_measure: null,
          counterpart: null,
        });
      }

      if (rows.length === 0) {
        throw new Error('Nessun periodo da generare');
      }

      const { data, error } = await supabase
        .from('copy_billing_rows')
        .insert(rows)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', variables.contractId] });
      toast.success('Righe costi copia generate');
    },
    onError: (error: Error) => {
      toast.error(`Errore nella generazione: ${error.message}`);
    },
  });
}

/**
 * Auto-generate copy billing rows from counter groups + price tiers.
 * Reads groups, tiers, and generates all rows automatically with pro-rata.
 */
export function useAutoGenerateCopyBillingRows() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      startDate,
      endDate,
      regenerate,
    }: {
      contractId: string;
      startDate: string;
      endDate: string;
      regenerate?: boolean;
    }) => {
      // 1. Fetch counter groups
      const { data: groups, error: groupsError } = await supabase
        .from('copy_counter_groups')
        .select('*')
        .eq('contract_id', contractId);

      if (groupsError) throw groupsError;
      if (!groups || groups.length === 0) {
        throw new Error('Nessun gruppo contatori configurato. Configura i gruppi contatori prima di generare.');
      }

      // 2. Fetch price tiers for all groups
      const groupIds = groups.map(g => g.id);
      const { data: allTiers, error: tiersError } = await supabase
        .from('copy_price_tiers')
        .select('*')
        .in('counter_group_id', groupIds)
        .order('position');

      if (tiersError) throw tiersError;

      // 3. If regenerating, delete non-invoiced rows
      let deletedCount = 0;
      if (regenerate) {
        const { data: deletedRows, error: deleteError } = await supabase
          .from('copy_billing_rows')
          .delete()
          .eq('contract_id', contractId)
          .in('status', ['draft', 'to_process'])
          .select('id');

        if (deleteError) throw deleteError;
        deletedCount = deletedRows?.length || 0;
      }

      // 4. Generate rows for each group
      const allRows: any[] = [];

      for (const group of groups) {
        const tiers = (allTiers || []).filter(t => t.counter_group_id === group.id)
          .sort((a, b) => a.position - b.position);
        
        // Determine copies included and price per copy based on threshold type
        let copiesIncluded = 0;
        let pricePerCopy = 0;

        if (group.threshold_type === 'none' || !group.threshold_type) {
          // No threshold: every copy is billed at the first tier's price
          copiesIncluded = 0;
          pricePerCopy = tiers[0]?.price_per_copy || 0;
        } else {
          // With threshold (period/absolute): first tier = included copies, last tier = excess price
          const includedTier = tiers.find(t => t.to_copies !== null && t.to_copies > 0);
          const excessTier = tiers.length > 1 
            ? tiers[tiers.length - 1]  // Last tier is the excess tier
            : tiers[0]; // Fallback to first tier
          copiesIncluded = includedTier?.to_copies || 0;
          pricePerCopy = excessTier?.price_per_copy || 0;
        }
        const isAbsoluteThreshold = group.threshold_type === 'absolute';

        const frequency = group.billing_frequency || 'mensile';
        const frequencyMonths = getFrequencyMonths(frequency);
        const groupStart = new Date(group.start_date || startDate);
        const groupEnd = new Date(group.end_date || endDate);

        const periods = generateCalendarAlignedPeriods(groupStart, groupEnd, frequencyMonths);
        const typeLabel = group.counter_type === 'bw' ? 'B/N' : 'Colore';

        if (isAbsoluteThreshold) {
          // SOGLIA ASSOLUTA: threshold is for the ENTIRE contract, not per period
          // Generate annual tracking rows with copies_included = 0
          // The absolute threshold is checked cumulatively across all rows
          const absoluteThreshold = group.absolute_threshold || copiesIncluded;

          for (const period of periods) {
            let description = `Costi copia ${typeLabel} - ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
            let notes: string | null = `Soglia assoluta contrattuale: ${absoluteThreshold.toLocaleString('it-IT')} copie per l'intero contratto`;

            if (period.isProRata) {
              description = appendProRataSuffix(description);
              notes += ` | ${generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, 0, 'copies')}`;
            }

            allRows.push({
              contract_id: contractId,
              counter_group_id: group.id,
              company_id: currentCompany?.id || null,
              counter_type: group.counter_type,
              period_from: format(period.periodStart, 'yyyy-MM-dd'),
              period_to: format(period.periodEnd, 'yyyy-MM-dd'),
              issue_date: null,
              copies_start: 0,
              copies_end: 0,
              copies_produced: 0,
              copies_included: 0, // Absolute threshold: no per-period included copies
              copies_excess: 0,
              price_per_copy: pricePerCopy,
              total_amount: 0,
              status: 'to_process',
              description,
              notes,
              invoice_number: null,
              invoice_series: null,
              invoice_date: null,
              doc_type: null,
              article_code: null,
              article_position: null,
              article_description: null,
              unit_of_measure: null,
              counterpart: null,
            });
          }
        } else {
          // SOGLIA PERIODICA: threshold is per billing period (standard logic)
          for (const period of periods) {
            let periodCopiesIncluded = copiesIncluded;
            let description = `Costi copia ${typeLabel} - ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
            let notes: string | null = null;

            if (period.isProRata) {
              periodCopiesIncluded = applyProRataCopies(copiesIncluded, period.proRataFactor);
              description = appendProRataSuffix(description);
              notes = generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, copiesIncluded, 'copies');
            }

            allRows.push({
              contract_id: contractId,
              counter_group_id: group.id,
              company_id: currentCompany?.id || null,
              counter_type: group.counter_type,
              period_from: format(period.periodStart, 'yyyy-MM-dd'),
              period_to: format(period.periodEnd, 'yyyy-MM-dd'),
              issue_date: null,
              copies_start: 0,
              copies_end: 0,
              copies_produced: 0,
              copies_included: periodCopiesIncluded,
              copies_excess: 0,
              price_per_copy: pricePerCopy,
              total_amount: 0,
              status: 'to_process',
              description,
              notes,
              invoice_number: null,
              invoice_series: null,
              invoice_date: null,
              doc_type: null,
              article_code: null,
              article_position: null,
              article_description: null,
              unit_of_measure: null,
              counterpart: null,
            });
          }
        }
      }

      if (allRows.length === 0) {
        throw new Error('Nessun periodo da generare');
      }

      const { data, error } = await supabase
        .from('copy_billing_rows')
        .insert(allRows)
        .select();

      if (error) throw error;

      // Calculate copies_produced from meter readings for each inserted row
      const { calculateCopiesFromReadings } = await import('@/hooks/useCopyBillingMeterReadings');
      for (const row of (data || [])) {
        if (!row.counter_group_id) continue;
        try {
          const copiesProduced = await calculateCopiesFromReadings(
            row.counter_group_id,
            row.counter_type as 'bw' | 'color',
            row.period_from,
            row.period_to
          );
          if (copiesProduced > 0) {
            const copiesExcess = Math.max(0, copiesProduced - (row.copies_included || 0));
            const totalAmount = copiesExcess * (row.price_per_copy || 0);
            await supabase
              .from('copy_billing_rows')
              .update({ copies_produced: copiesProduced, copies_excess: copiesExcess, total_amount: totalAmount })
              .eq('id', row.id);
          }
        } catch (e) {
          console.warn('Could not calculate copies for row', row.id, e);
        }
      }

      return { createdCount: data?.length || 0, deletedCount, groupCount: groups.length };
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', variables.contractId] });
      const msg = variables.regenerate 
        ? `Rigenerazione: ${result.deletedCount} eliminate, ${result.createdCount} create da ${result.groupCount} gruppi`
        : `${result.createdCount} righe generate da ${result.groupCount} gruppi contatori`;
      toast.success(msg);
    },
    onError: (error: Error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

// Mark billing rows as invoiced
export function useMarkBillingRowsAsInvoiced() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      periodStart,
      periodEnd,
      invoiceNumber,
      invoiceDate,
    }: {
      contractId: string;
      periodStart: string;
      periodEnd: string;
      invoiceNumber: string;
      invoiceDate: string;
    }) => {
      // Update fee_billing_rows
      const { error: feeError } = await supabase
        .from('fee_billing_rows')
        .update({
          status: 'invoiced',
          invoice_number: invoiceNumber,
          invoice_date: invoiceDate,
        })
        .eq('contract_id', contractId)
        .gte('period_from', periodStart)
        .lte('period_to', periodEnd)
        .eq('status', 'draft');

      if (feeError) console.error('Fee billing rows update error:', feeError);

      // Update copy_billing_rows
      const { error: copyError } = await supabase
        .from('copy_billing_rows')
        .update({
          status: 'invoiced',
          invoice_number: invoiceNumber,
          invoice_date: invoiceDate,
        })
        .eq('contract_id', contractId)
        .gte('period_from', periodStart)
        .lte('period_to', periodEnd)
        .eq('status', 'draft');

      if (copyError) console.error('Copy billing rows update error:', copyError);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows'] });
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows'] });
      queryClient.invalidateQueries({ queryKey: ['excess-monitoring'] });
    },
  });
}

// Generate fee billing rows mutation with pro-rata support
export function useGenerateFeeBillingRows() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      startDate,
      endDate,
      frequency,
      monthlyFee,
      serviceAmount,
      financialAmount,
      isBankBilled,
    }: {
      contractId: string;
      startDate: string;
      endDate: string;
      frequency: string;
      monthlyFee: number;
      serviceAmount?: number;
      financialAmount?: number;
      isBankBilled?: boolean;
    }) => {
      const frequencyMonths = getFrequencyMonths(frequency);
      const contractStart = new Date(startDate);
      const contractEnd = new Date(endDate);

      // Calculate periodic amounts based on frequency
      const periodicFee = monthlyFee * frequencyMonths;
      const periodicService = (serviceAmount || 0) * frequencyMonths;
      const periodicFinancial = (financialAmount || 0) * frequencyMonths;

      // Generate calendar-aligned periods
      const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
      
      const rows: any[] = [];

      for (const period of periods) {
        let feeAmount = periodicFee;
        let serviceAmt = periodicService;
        let financialAmt = periodicFinancial;
        let description = `Canone ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
        let notes: string | null = null;

        if (period.isProRata) {
          feeAmount = applyProRataAmount(periodicFee, period.proRataFactor);
          serviceAmt = applyProRataAmount(periodicService, period.proRataFactor);
          financialAmt = applyProRataAmount(periodicFinancial, period.proRataFactor);
          description = appendProRataSuffix(description);
          notes = generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, periodicFee, 'fee');
        }

        rows.push({
          contract_id: contractId,
          company_id: currentCompany?.id,
          period_from: format(period.periodStart, 'yyyy-MM-dd'),
          period_to: format(period.periodEnd, 'yyyy-MM-dd'),
          issue_date: null,
          fee_amount: feeAmount,
          service_amount: serviceAmt,
          financial_amount: financialAmt,
          contractual_fee: periodicFee,
          status: isBankBilled ? 'invoiced' : 'to_process',
          description: isBankBilled ? `[Banca] ${description}` : description,
          notes,
          doc_type: null,
          invoice_number: null,
          invoice_series: null,
          invoice_date: null,
          counterpart_code: null,
          is_bank_billed: isBankBilled || false,
        });
      }

      if (rows.length === 0) {
        throw new Error('Nessun periodo da generare');
      }

      const { data, error } = await supabase
        .from('fee_billing_rows')
        .insert(rows)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows', variables.contractId] });
      toast.success(variables.isBankBilled ? 'Storico banca generato' : 'Righe canoni generate');
    },
    onError: (error: Error) => {
      toast.error(`Errore nella generazione: ${error.message}`);
    },
  });
}

// Regenerate fee billing rows with pro-rata calculation
export function useRegenerateFeeBillingRows() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      startDate,
      endDate,
      frequency,
      monthlyFee,
      serviceAmount,
      financialAmount,
    }: {
      contractId: string;
      startDate: string;
      endDate: string;
      frequency: string;
      monthlyFee: number;
      serviceAmount?: number;
      financialAmount?: number;
    }) => {
      // First, delete all non-invoiced rows
      const { data: deletedRows, error: deleteError } = await supabase
        .from('fee_billing_rows')
        .delete()
        .eq('contract_id', contractId)
        .in('status', ['draft', 'to_process'])
        .select('id');

      if (deleteError) throw deleteError;

      const deletedCount = deletedRows?.length || 0;

      // Generate new rows with calendar-aligned pro-rata
      const frequencyMonths = getFrequencyMonths(frequency);
      const contractStart = new Date(startDate);
      const contractEnd = new Date(endDate);

      const periodicFee = monthlyFee * frequencyMonths;
      const periodicService = (serviceAmount || 0) * frequencyMonths;
      const periodicFinancial = (financialAmount || 0) * frequencyMonths;

      // Generate calendar-aligned periods
      const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
      
      const rows: any[] = [];

      for (const period of periods) {
        let feeAmount = periodicFee;
        let serviceAmt = periodicService;
        let financialAmt = periodicFinancial;
        let description = `Canone ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
        let notes: string | null = null;

        if (period.isProRata) {
          feeAmount = applyProRataAmount(periodicFee, period.proRataFactor);
          serviceAmt = applyProRataAmount(periodicService, period.proRataFactor);
          financialAmt = applyProRataAmount(periodicFinancial, period.proRataFactor);
          description = appendProRataSuffix(description);
          notes = generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, periodicFee, 'fee');
        }

        rows.push({
          contract_id: contractId,
          company_id: currentCompany?.id,
          period_from: format(period.periodStart, 'yyyy-MM-dd'),
          period_to: format(period.periodEnd, 'yyyy-MM-dd'),
          issue_date: null,
          fee_amount: feeAmount,
          service_amount: serviceAmt,
          financial_amount: financialAmt,
          contractual_fee: periodicFee,
          status: 'to_process',
          description,
          notes,
          doc_type: null,
          invoice_number: null,
          invoice_series: null,
          invoice_date: null,
          counterpart_code: null,
        });
      }

      if (rows.length === 0) {
        throw new Error('Nessun periodo da generare');
      }

      const { data, error } = await supabase
        .from('fee_billing_rows')
        .insert(rows)
        .select();

      if (error) throw error;

      return { deletedCount, createdCount: data?.length || 0 };
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['fee-billing-rows', variables.contractId] });
      toast.success(`Rigenerazione completata: ${result.deletedCount} eliminate, ${result.createdCount} create con pro-rata`);
    },
    onError: (error: Error) => {
      toast.error(`Errore nella rigenerazione: ${error.message}`);
    },
  });
}

// Regenerate copy billing rows with pro-rata calculation
export function useRegenerateCopyBillingRows() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      counterType,
      startDate,
      endDate,
      frequency,
      copiesIncluded,
      pricePerCopy,
      counterGroupId,
    }: {
      contractId: string;
      counterType: 'bw' | 'color';
      startDate: string;
      endDate: string;
      frequency: string;
      copiesIncluded: number;
      pricePerCopy: number;
      counterGroupId?: string;
    }) => {
      // First, delete all non-invoiced rows of this counter type
      const { data: deletedRows, error: deleteError } = await supabase
        .from('copy_billing_rows')
        .delete()
        .eq('contract_id', contractId)
        .eq('counter_type', counterType)
        .in('status', ['draft', 'to_process'])
        .select('id');

      if (deleteError) throw deleteError;

      const deletedCount = deletedRows?.length || 0;

      // Generate new rows with calendar-aligned pro-rata
      const frequencyMonths = getFrequencyMonths(frequency);
      const contractStart = new Date(startDate);
      const contractEnd = new Date(endDate);

      // Generate calendar-aligned periods
      const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
      
      const rows: Omit<CopyBillingRow, 'id' | 'created_at' | 'updated_at'>[] = [];

      for (const period of periods) {
        let periodCopiesIncluded = copiesIncluded;
        let description = `Costi copia ${counterType === 'bw' ? 'B/N' : 'Colore'} - ${format(period.periodStart, 'dd/MM/yyyy')} - ${format(period.periodEnd, 'dd/MM/yyyy')}`;
        let notes: string | null = null;

        if (period.isProRata) {
          periodCopiesIncluded = applyProRataCopies(copiesIncluded, period.proRataFactor);
          description = appendProRataSuffix(description);
          notes = generateBillingProRataNote(period.proRataPercent, period.actualDays, period.expectedDays, copiesIncluded, 'copies');
        }

        rows.push({
          contract_id: contractId,
          counter_group_id: counterGroupId || null,
          company_id: currentCompany?.id || null,
          counter_type: counterType,
          period_from: format(period.periodStart, 'yyyy-MM-dd'),
          period_to: format(period.periodEnd, 'yyyy-MM-dd'),
          issue_date: null,
          copies_start: 0,
          copies_end: 0,
          copies_produced: 0,
          copies_included: periodCopiesIncluded,
          copies_excess: 0,
          price_per_copy: pricePerCopy,
          total_amount: 0,
          status: 'to_process',
          description,
          notes,
          invoice_number: null,
          invoice_series: null,
          invoice_date: null,
          doc_type: null,
          article_code: null,
          article_position: null,
          article_description: null,
          unit_of_measure: null,
          counterpart: null,
        });
      }

      if (rows.length === 0) {
        throw new Error('Nessun periodo da generare');
      }

      const { data, error } = await supabase
        .from('copy_billing_rows')
        .insert(rows)
        .select();

      if (error) throw error;

      return { deletedCount, createdCount: data?.length || 0 };
    },
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['copy-billing-rows', variables.contractId] });
      toast.success(`Rigenerazione completata: ${result.deletedCount} eliminate, ${result.createdCount} create con pro-rata`);
    },
    onError: (error: Error) => {
      toast.error(`Errore nella rigenerazione: ${error.message}`);
    },
  });
}
