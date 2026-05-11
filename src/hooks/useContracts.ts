import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";

export type ContractType = "noleggio" | "full_service" | "pay_per_copy" | "assistenza" | "noleggio_finanziato" | "noleggio_diretto" | "carnet_ore" | "noleggio_computer" | "assistenza_firewall";
export type ContractStatus = "bozza" | "attivo" | "sospeso" | "scaduto" | "cessato";
export type SlaType = "8h" | "24h" | "48h";
export type BillingFrequency = "mensile" | "trimestrale" | "semestrale" | "annuale" | "biennale" | "quinquennale";
export type ThresholdType = "relative" | "absolute";

export interface Contract {
  id: string;
  company_id: string | null;
  contract_number: string;
  client_id: string;
  machine_id: string | null;
  contract_type: ContractType;
  status: ContractStatus;
  start_date: string;
  end_date: string;
  duration_months: number;
  monthly_fee: number;
  included_copies_bw: number;
  included_copies_color: number;
  extra_copy_cost_bw: number;
  extra_copy_cost_color: number;
  toner_included: boolean;
  assistance_included: boolean;
  parts_included: boolean;
  sla: SlaType | null;
  istat_indexed: boolean;
  istat_percentage: number;
  early_termination_penalty: number;
  auto_renewal: boolean;
  renewal_months: number;
  billing_day: number;
  last_billing_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // New fields
  installation_cost: number;
  fee_billing_frequency: BillingFrequency;
  copies_billing_frequency_mono: BillingFrequency;
  copies_billing_frequency_color: BillingFrequency;
  threshold_type: ThresholdType;
  threshold_type_mono: ThresholdType;
  threshold_type_color: ThresholdType;
  absolute_threshold_mono: number | null;
  absolute_threshold_color: number | null;
  excess_copies_billing_frequency: BillingFrequency;
  carnet_hours: number;
  carnet_hours_remaining: number;
  carnet_hourly_rate: number;
  bank_practice_number?: string | null;
  contract_group_id?: string | null;
  group_fee_share?: number | null;
  is_gift?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  contract_clauses?: any;
  client?: {
    id: string;
    company_name: string;
  } | null;
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial_number: string;
  } | null;
}

export interface CreateContractData {
  client_id: string;
  machine_id?: string | null;
  contract_type?: ContractType;
  status?: ContractStatus;
  start_date: string;
  end_date: string;
  duration_months?: number;
  monthly_fee: number;
  included_copies_bw?: number;
  included_copies_color?: number;
  extra_copy_cost_bw?: number;
  extra_copy_cost_color?: number;
  toner_included?: boolean;
  assistance_included?: boolean;
  parts_included?: boolean;
  sla?: SlaType | null;
  istat_indexed?: boolean;
  istat_percentage?: number;
  early_termination_penalty?: number;
  auto_renewal?: boolean;
  renewal_months?: number;
  billing_day?: number;
  notes?: string | null;
  // Internal control flags
  skip_machine_link?: boolean;
  // New fields
  installation_cost?: number;
  fee_billing_frequency?: BillingFrequency;
  copies_billing_frequency_mono?: BillingFrequency;
  copies_billing_frequency_color?: BillingFrequency;
  threshold_type?: ThresholdType;
  threshold_type_mono?: ThresholdType;
  threshold_type_color?: ThresholdType;
  absolute_threshold_mono?: number | null;
  absolute_threshold_color?: number | null;
  excess_copies_billing_frequency?: BillingFrequency;
  carnet_hours?: number;
  carnet_hourly_rate?: number;
  bank_practice_number?: string | null;
  is_gift?: boolean;
}

export const useContracts = () => {
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';

  return useQuery({
    queryKey: ["contracts", currentCompany?.id, isCommerciale ? employee?.id : "all"],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      // For commerciale: first get their client IDs, then filter contracts
      if (isCommerciale && employee?.id) {
        const { data: agentClients } = await supabase
          .from("clients")
          .select("id")
          .eq("company_id", currentCompany.id)
          .eq("agent_id", employee.id);
        
        const clientIds = agentClients?.map(c => c.id) || [];
        if (clientIds.length === 0) return [];

        const { data, error } = await supabase
          .from("contracts")
          .select(`
            *,
            client:clients!contracts_client_id_fkey(id, company_name, business_sign),
            machine:machines(id, brand, model, serial_number)
          `)
          .eq("company_id", currentCompany.id)
          .in("client_id", clientIds)
          .order("created_at", { ascending: false });

        if (error) throw error;
        return data as Contract[];
      }
      
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients!contracts_client_id_fkey(id, company_name, business_sign),
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Contract[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useContract = (id: string | null) => {
  return useQuery({
    queryKey: ["contract", id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients!contracts_client_id_fkey(id, company_name, business_sign),
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as Contract;
    },
    enabled: !!id,
  });
};

export const useContractsByClient = (clientId: string | null) => {
  return useQuery({
    queryKey: ["contracts", "client", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Contract[];
    },
    enabled: !!clientId,
  });
};

export const useContractsByMachine = (machineId: string | null) => {
  return useQuery({
    queryKey: ["contracts", "machine", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients!contracts_client_id_fkey(id, company_name)
        `)
        .eq("machine_id", machineId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Contract[];
    },
    enabled: !!machineId,
  });
};

export const useExpiringContracts = (days: number = 30) => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contracts", "expiring", days, currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + days);
      
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients!contracts_client_id_fkey(id, company_name),
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("company_id", currentCompany.id)
        .eq("status", "attivo")
        .lte("end_date", futureDate.toISOString().split("T")[0])
        .order("end_date", { ascending: true });

      if (error) throw error;
      return data as Contract[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCarnetContracts = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contracts", "carnet", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("contracts")
        .select(`
          *,
          client:clients!contracts_client_id_fkey(id, company_name),
          machine:machines(id, brand, model, serial_number)
        `)
        .eq("company_id", currentCompany.id)
        .eq("contract_type", "carnet_ore")
        .eq("status", "attivo")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Contract[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateContract = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (contractData: CreateContractData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      // Contract number will be auto-generated by the database trigger
      const insertData = {
        company_id: currentCompany.id,
        contract_number: "", // Will be filled by trigger
        client_id: contractData.client_id,
        machine_id: contractData.machine_id || null,
        contract_type: contractData.contract_type || "noleggio",
        status: contractData.status || "bozza",
        start_date: contractData.start_date,
        end_date: contractData.end_date,
        duration_months: contractData.duration_months || 36,
        monthly_fee: contractData.monthly_fee,
        included_copies_bw: contractData.included_copies_bw || 0,
        included_copies_color: contractData.included_copies_color || 0,
        extra_copy_cost_bw: contractData.extra_copy_cost_bw || 0.01,
        extra_copy_cost_color: contractData.extra_copy_cost_color || 0.08,
        toner_included: contractData.toner_included ?? true,
        assistance_included: contractData.assistance_included ?? true,
        parts_included: contractData.parts_included ?? true,
        sla: contractData.sla || null,
        istat_indexed: contractData.istat_indexed || false,
        istat_percentage: contractData.istat_percentage || 0,
        early_termination_penalty: contractData.early_termination_penalty || 0,
        auto_renewal: contractData.auto_renewal || false,
        renewal_months: contractData.renewal_months || 12,
        billing_day: contractData.billing_day || 1,
        notes: contractData.notes || null,
        // New fields
        installation_cost: contractData.installation_cost || 0,
        fee_billing_frequency: contractData.fee_billing_frequency || "mensile",
        copies_billing_frequency_mono: contractData.copies_billing_frequency_mono || "mensile",
        copies_billing_frequency_color: contractData.copies_billing_frequency_color || "mensile",
        threshold_type: contractData.threshold_type || "relative",
        threshold_type_mono: contractData.threshold_type_mono || contractData.threshold_type || "relative",
        threshold_type_color: contractData.threshold_type_color || contractData.threshold_type || "relative",
        absolute_threshold_mono: contractData.absolute_threshold_mono || null,
        absolute_threshold_color: contractData.absolute_threshold_color || null,
        excess_copies_billing_frequency: contractData.excess_copies_billing_frequency || "mensile",
        carnet_hours: contractData.carnet_hours || 0,
        carnet_hours_remaining: contractData.carnet_hours || 0,
        carnet_hourly_rate: contractData.carnet_hourly_rate || 0,
        is_gift: contractData.is_gift || false,
      };

      const { data, error } = await supabase
        .from("contracts")
        .insert([insertData])
        .select()
        .single();

      if (error) throw error;
      
      const contract = data as Contract;
      
      // Auto-create portal credentials for the client — surface errors visibly
      try {
        const { data: credResult, error: credError } = await supabase.functions.invoke("create-portal-credentials", {
          body: { client_id: contractData.client_id, company_id: currentCompany.id },
        });
        if (credError) {
          console.error("Portal credentials creation failed:", credError);
          toast.warning("Credenziali portale non create. Riprovare dalla scheda cliente.");
        } else if (credResult?.error) {
          console.error("Portal credentials creation returned error:", credResult.error);
          toast.warning("Credenziali portale non create. Riprovare dalla scheda cliente.");
        }
      } catch (e) {
        console.error("Portal credentials creation exception:", e);
        toast.warning("Credenziali portale non create. Riprovare dalla scheda cliente.");
      }
      
      // Auto-create contract_machines entry if machine_id is set
      if (contract.machine_id && !contractData.skip_machine_link) {
        const { error: cmError } = await supabase
          .from("contract_machines")
          .insert({
            contract_id: contract.id,
            machine_id: contract.machine_id,
            start_date: contract.start_date,
            is_primary: true,
            included_copies_bw: contract.included_copies_bw || 0,
            included_copies_color: contract.included_copies_color || 0,
            extra_copy_cost_bw: contract.extra_copy_cost_bw || 0.01,
            extra_copy_cost_color: contract.extra_copy_cost_color || 0.08,
            company_id: currentCompany.id,
          });
        if (cmError) {
          console.error("Auto-create contract_machines failed:", cmError);
        }
      }

      // Auto-generate fee billing rows
      if (contract.monthly_fee > 0) {
        await generateFeeBillingRowsForContract(
          contract.id,
          currentCompany.id,
          contract.start_date,
          contract.end_date,
          contract.fee_billing_frequency,
          contract.monthly_fee
        );
      }
      
      // Auto-generate copy billing rows for B/W if included copies > 0
      // Use calculated copies per period (monthly × frequency multiplier)
      if (contract.included_copies_bw > 0) {
        const frequencyMonths = getFrequencyMonths(contract.copies_billing_frequency_mono);
        const copiesPerPeriod = contract.included_copies_bw * frequencyMonths;
        
        await generateCopyBillingRowsForContract(
          contract.id,
          currentCompany.id,
          'bw',
          contract.start_date,
          contract.end_date,
          contract.copies_billing_frequency_mono,
          copiesPerPeriod, // Use calculated copies per period
          contract.extra_copy_cost_bw
        );
      }
      
      // Auto-generate copy billing rows for Color if included copies > 0
      if (contract.included_copies_color > 0) {
        const frequencyMonths = getFrequencyMonths(contract.copies_billing_frequency_color);
        const copiesPerPeriod = contract.included_copies_color * frequencyMonths;
        
        await generateCopyBillingRowsForContract(
          contract.id,
          currentCompany.id,
          'color',
          contract.start_date,
          contract.end_date,
          contract.copies_billing_frequency_color,
          copiesPerPeriod, // Use calculated copies per period
          contract.extra_copy_cost_color
        );
      }
      
      return contract;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success("Contratto creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del contratto");
      console.error(error);
    },
  });
};

// Helper to get frequency in months
function getFrequencyMonths(frequency: string): number {
  switch (frequency) {
    case 'mensile': return 1;
    case 'bimestrale': return 2;
    case 'trimestrale': return 3;
    case 'quadrimestrale': return 4;
    case 'semestrale': return 6;
    case 'annuale': return 12;
    case 'biennale': return 24;
    case 'quinquennale': return 60;
    default: return 1;
  }
}

// Auto-generate fee billing rows with calendar-aligned pro-rata
async function generateFeeBillingRowsForContract(
  contractId: string,
  companyId: string,
  startDate: string,
  endDate: string,
  frequency: string,
  monthlyFee: number
) {
  const { 
    generateCalendarAlignedPeriods, 
    applyProRataAmount, 
    generateBillingProRataNote 
  } = await import('@/utils/billingPeriodGenerator');
  const { appendProRataSuffix } = await import('@/utils/proRataCalculations');
  const { format } = await import('date-fns');
  
  const frequencyMonths = getFrequencyMonths(frequency);
  const contractStart = new Date(startDate);
  const contractEnd = new Date(endDate);
  const periodicFee = monthlyFee * frequencyMonths;
  
  // Generate calendar-aligned periods
  const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
  
  const rows = periods.map(period => {
    let feeAmount = periodicFee;
    let description = `Canone ${format(period.periodStart, 'MM/yyyy')} - ${format(period.periodEnd, 'MM/yyyy')}`;
    let notes: string | null = null;
    
    if (period.isProRata) {
      feeAmount = applyProRataAmount(periodicFee, period.proRataFactor);
      description = appendProRataSuffix(description);
      notes = generateBillingProRataNote(
        period.proRataPercent, 
        period.actualDays, 
        period.expectedDays, 
        periodicFee, 
        'fee'
      );
    }
    
    return {
      contract_id: contractId,
      company_id: companyId,
      period_from: format(period.periodStart, 'yyyy-MM-dd'),
      period_to: format(period.periodEnd, 'yyyy-MM-dd'),
      issue_date: null,
      fee_amount: feeAmount,
      service_amount: 0,
      financial_amount: 0,
      contractual_fee: periodicFee,
      status: 'to_process',
      description,
      notes,
    };
  });
  
  if (rows.length > 0) {
    await supabase.from('fee_billing_rows').insert(rows);
  }
}

// Auto-generate copy billing rows with calendar-aligned pro-rata
async function generateCopyBillingRowsForContract(
  contractId: string,
  companyId: string,
  counterType: 'bw' | 'color',
  startDate: string,
  endDate: string,
  frequency: string,
  copiesIncludedPerPeriod: number, // Receives copies per full period
  pricePerCopy: number
) {
  const { 
    generateCalendarAlignedPeriods, 
    applyProRataCopies, 
    generateBillingProRataNote 
  } = await import('@/utils/billingPeriodGenerator');
  const { appendProRataSuffix } = await import('@/utils/proRataCalculations');
  const { format } = await import('date-fns');
  
  const frequencyMonths = getFrequencyMonths(frequency);
  const contractStart = new Date(startDate);
  const contractEnd = new Date(endDate);
  
  // Generate calendar-aligned periods
  const periods = generateCalendarAlignedPeriods(contractStart, contractEnd, frequencyMonths);
  
  const rows = periods.map(period => {
    let copiesIncluded = copiesIncludedPerPeriod;
    let description = `Costi copia ${counterType === 'bw' ? 'B/N' : 'Colore'} - ${format(period.periodStart, 'MM/yyyy')} - ${format(period.periodEnd, 'MM/yyyy')}`;
    let notes: string | null = null;
    
    if (period.isProRata) {
      copiesIncluded = applyProRataCopies(copiesIncludedPerPeriod, period.proRataFactor);
      description = appendProRataSuffix(description);
      notes = generateBillingProRataNote(
        period.proRataPercent, 
        period.actualDays, 
        period.expectedDays, 
        copiesIncludedPerPeriod, 
        'copies'
      );
    }
    
    return {
      contract_id: contractId,
      company_id: companyId,
      counter_type: counterType,
      period_from: format(period.periodStart, 'yyyy-MM-dd'),
      period_to: format(period.periodEnd, 'yyyy-MM-dd'),
      copies_start: 0,
      copies_end: 0,
      copies_produced: 0,
      copies_included: copiesIncluded,
      copies_excess: 0,
      price_per_copy: pricePerCopy,
      total_amount: 0,
      status: 'to_process',
      description,
      notes,
    };
  });
  
  if (rows.length > 0) {
    await supabase.from('copy_billing_rows').insert(rows);
  }
}

export const useUpdateContract = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, client, machine, ...contractData }: Partial<Contract> & { id: string }) => {
      const { data, error } = await supabase
        .from("contracts")
        .update(contractData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Contract;
    },
    onSuccess: (data) => {
      // Invalidate all related queries to refresh cache
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      queryClient.invalidateQueries({ queryKey: ["contract", data.id] });
      queryClient.invalidateQueries({ queryKey: ["fee-billing-rows", data.id] });
      queryClient.invalidateQueries({ queryKey: ["copy-billing-rows", data.id] });
      queryClient.invalidateQueries({ queryKey: ["copy-counter-groups", data.id] });
      queryClient.invalidateQueries({ queryKey: ["copy-billing-periods", data.id] });
      queryClient.invalidateQueries({ queryKey: ["contract-service-planning", data.id] });
      queryClient.invalidateQueries({ queryKey: ["free-billing-rows", data.id] });
      toast.success("Contratto aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del contratto");
      console.error(error);
    },
  });
};

export const useDeleteContract = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("contracts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success("Contratto eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del contratto");
      console.error(error);
    },
  });
};

export const useUpdateCarnetHours = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ contractId, hoursChange }: { contractId: string; hoursChange: number }) => {
      // Get current contract
      const { data: contract, error: fetchError } = await supabase
        .from("contracts")
        .select("carnet_hours_remaining")
        .eq("id", contractId)
        .single();

      if (fetchError) throw fetchError;

      const newRemaining = (contract.carnet_hours_remaining || 0) + hoursChange;
      
      if (newRemaining < 0) {
        throw new Error("Ore insufficienti nel carnet");
      }

      const { data, error } = await supabase
        .from("contracts")
        .update({ carnet_hours_remaining: newRemaining })
        .eq("id", contractId)
        .select()
        .single();

      if (error) throw error;
      return data as Contract;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Errore nell'aggiornamento ore carnet");
      console.error(error);
    },
  });
};
