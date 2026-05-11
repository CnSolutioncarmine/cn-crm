import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import { addMonths, addYears, format, eachMonthOfInterval, eachWeekOfInterval, eachDayOfInterval } from "date-fns";

export interface ServicePlanningFilters {
  plannedFrom?: string;
  plannedTo?: string;
  executedFrom?: string;
  executedTo?: string;
  billingFrom?: string;
  billingTo?: string;
  executionStatus?: "all" | "pending" | "executed" | "cancelled";
  billingStatus?: "all" | "to_bill" | "pending" | "billed" | "external" | "no_charge";
}

export interface ContractServicePlanning {
  id: string;
  contract_id: string;
  service_id: string;
  machine_id: string | null;
  company_id: string | null;
  planned_year: number;
  planned_month: number;
  planned_day: number | null;
  planned_date: string | null;
  is_holiday: boolean;
  executed_year: number | null;
  executed_month: number | null;
  executed_day: number | null;
  executed_date: string | null;
  log_code: string | null;
  log_type: string | null;
  activity_code: string | null;
  activity_type: string | null;
  amount: number;
  notes: string | null;
  period_from: string | null;
  period_to: string | null;
  issue_date: string | null;
  execution_status: string;
  billing_status: string;
  invoice_date: string | null;
  invoice_number: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  service?: {
    service_code: string;
    service_name: string;
    unit_price: number;
  };
  machine?: {
    model: string;
    serial_number: string;
  };
}

export function useContractServicePlanning(
  contractId: string | undefined,
  filters?: ServicePlanningFilters
) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["contract-service-planning", contractId, currentCompany?.id, filters],
    queryFn: async () => {
      if (!contractId) return [];

      let query = supabase
        .from("contract_service_planning")
        .select(`
          *,
          service:contract_services(service_code, service_name, unit_price),
          machine:machines(model, serial_number)
        `)
        .eq("contract_id", contractId)
        .order("planned_date", { ascending: true });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      // Apply filters
      if (filters?.plannedFrom) {
        query = query.gte("planned_date", filters.plannedFrom);
      }
      if (filters?.plannedTo) {
        query = query.lte("planned_date", filters.plannedTo);
      }
      if (filters?.executedFrom) {
        query = query.gte("executed_date", filters.executedFrom);
      }
      if (filters?.executedTo) {
        query = query.lte("executed_date", filters.executedTo);
      }
      if (filters?.billingFrom) {
        query = query.gte("period_from", filters.billingFrom);
      }
      if (filters?.billingTo) {
        query = query.lte("period_to", filters.billingTo);
      }
      if (filters?.executionStatus && filters.executionStatus !== "all") {
        query = query.eq("execution_status", filters.executionStatus);
      }
      if (filters?.billingStatus && filters.billingStatus !== "all") {
        query = query.eq("billing_status", filters.billingStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as ContractServicePlanning[];
    },
    enabled: !!contractId,
  });
}

export function useCreateServicePlanning() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: Partial<ContractServicePlanning> & { contract_id: string; service_id: string; planned_year: number; planned_month: number }) => {
      const { data, error } = await supabase
        .from("contract_service_planning")
        .insert({
          contract_id: input.contract_id,
          service_id: input.service_id,
          machine_id: input.machine_id,
          planned_year: input.planned_year,
          planned_month: input.planned_month,
          planned_day: input.planned_day,
          planned_date: input.planned_date,
          is_holiday: input.is_holiday,
          amount: input.amount,
          notes: input.notes,
          execution_status: input.execution_status || "pending",
          billing_status: input.billing_status || "to_bill",
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-service-planning", data.contract_id],
      });
      toast.success("Pianificazione creata con successo");
    },
    onError: (error) => {
      console.error("Error creating service planning:", error);
      toast.error("Errore nella creazione della pianificazione");
    },
  });
}

export function useUpdateServicePlanning() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      contractId,
      ...updates
    }: Partial<ContractServicePlanning> & { id: string; contractId: string }) => {
      const { data, error } = await supabase
        .from("contract_service_planning")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { ...data, contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-service-planning", data.contractId],
      });
      toast.success("Pianificazione aggiornata");
    },
    onError: (error) => {
      console.error("Error updating service planning:", error);
      toast.error("Errore nell'aggiornamento");
    },
  });
}

export function useDeleteServicePlanning() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      contractId,
    }: {
      id: string;
      contractId: string;
    }) => {
      const { error } = await supabase
        .from("contract_service_planning")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { contractId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-service-planning", data.contractId],
      });
      toast.success("Pianificazione eliminata");
    },
    onError: (error) => {
      console.error("Error deleting service planning:", error);
      toast.error("Errore nell'eliminazione");
    },
  });
}

interface GeneratePlanningInput {
  serviceId: string;
  contractId: string;
  startDate: Date;
  endDate: Date;
  recurrence: string;
  unitPrice: number;
  machineId?: string;
}

export function useGenerateServicePlanning() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      serviceId,
      contractId,
      startDate,
      endDate,
      recurrence,
      unitPrice,
      machineId,
    }: GeneratePlanningInput) => {
      let dates: Date[] = [];
      
      switch (recurrence) {
        case "daily":
          dates = eachDayOfInterval({ start: startDate, end: endDate });
          break;
        case "weekly":
          dates = eachWeekOfInterval({ start: startDate, end: endDate });
          break;
        case "monthly":
          dates = eachMonthOfInterval({ start: startDate, end: endDate });
          break;
        case "quarterly":
          let qDate = startDate;
          while (qDate <= endDate) {
            dates.push(new Date(qDate));
            qDate = addMonths(qDate, 3);
          }
          break;
        case "yearly":
          let yDate = startDate;
          while (yDate <= endDate) {
            dates.push(new Date(yDate));
            yDate = addYears(yDate, 1);
          }
          break;
        default:
          dates = eachMonthOfInterval({ start: startDate, end: endDate });
      }

      if (dates.length === 0) {
        throw new Error("Nessuna pianificazione da generare");
      }

      const plannings = dates.map((date) => ({
        contract_id: contractId,
        service_id: serviceId,
        machine_id: machineId || null,
        company_id: currentCompany?.id || null,
        planned_year: date.getFullYear(),
        planned_month: date.getMonth() + 1,
        planned_day: date.getDate(),
        planned_date: format(date, "yyyy-MM-dd"),
        amount: unitPrice,
        execution_status: "pending",
        billing_status: "to_bill",
      }));

      const { data, error } = await supabase
        .from("contract_service_planning")
        .insert(plannings)
        .select();

      if (error) throw error;
      return { contractId, count: data.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["contract-service-planning", data.contractId],
      });
      toast.success(`Generate ${data.count} pianificazioni`);
    },
    onError: (error) => {
      console.error("Error generating service planning:", error);
      toast.error("Errore nella generazione delle pianificazioni");
    },
  });
}
