import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export type LeaveType = 'ferie' | 'permesso' | 'malattia' | 'altro';
export type LeaveStatus = 'in_attesa' | 'approvata' | 'rifiutata' | 'annullata' | 'controproposta';

export interface LeaveRequest {
  id: string;
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  hours: number | null;
  reason: string | null;
  status: LeaveStatus;
  approved_by: string | null;
  approved_at: string | null;
  manager_approved_by: string | null;
  manager_approved_at: string | null;
  hr_approved_by: string | null;
  hr_approved_at: string | null;
  rejection_reason: string | null;
  counter_start_date: string | null;
  counter_end_date: string | null;
  counter_start_time: string | null;
  counter_end_time: string | null;
  counter_hours: number | null;
  counter_message: string | null;
  counter_proposed_by: string | null;
  counter_proposed_at: string | null;
  created_at: string;
  updated_at: string;
  employee?: {
    first_name: string;
    last_name: string;
    department: string | null;
  };
}

export interface CreateLeaveRequestData {
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  start_time?: string;
  end_time?: string;
  hours?: number;
  reason?: string;
}

export function useLeaveRequests(employeeId?: string) {
  return useQuery({
    queryKey: ["leave_requests", employeeId],
    queryFn: async () => {
      let query = supabase
        .from("leave_requests")
        .select(`
          *,
          employee:employees!leave_requests_employee_id_fkey(first_name, last_name, department)
        `)
        .order("created_at", { ascending: false });

      if (employeeId) {
        query = query.eq("employee_id", employeeId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as LeaveRequest[];
    },
  });
}

export function usePendingLeaveRequests() {
  return useQuery({
    queryKey: ["leave_requests", "pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("leave_requests")
        .select(`
          *,
          employee:employees!leave_requests_employee_id_fkey(first_name, last_name, department)
        `)
        .eq("status", "in_attesa")
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as LeaveRequest[];
    },
  });
}

export function useCreateLeaveRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateLeaveRequestData) => {
      const { data: result, error } = await supabase
        .from("leave_requests")
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Richiesta inviata",
        description: "La richiesta è stata inviata per approvazione al responsabile e all'HR.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile inviare la richiesta: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useApproveLeaveRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, approvedBy, role }: { id: string; approvedBy: string; role: 'manager' | 'hr' }) => {
      const updateData: Record<string, unknown> = {};

      if (role === 'manager') {
        updateData.manager_approved_by = approvedBy;
        updateData.manager_approved_at = new Date().toISOString();
      } else {
        updateData.hr_approved_by = approvedBy;
        updateData.hr_approved_at = new Date().toISOString();
      }

      const { data: result, error } = await supabase
        .from("leave_requests")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      queryClient.invalidateQueries({ queryKey: ["attendance"] });
      const bothApproved = data.manager_approved_by && data.hr_approved_by;
      toast({
        title: bothApproved ? "Richiesta approvata" : "Approvazione registrata",
        description: bothApproved 
          ? "La richiesta è stata approvata da entrambi e inserita nelle presenze."
          : "In attesa della seconda approvazione.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile approvare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useRejectLeaveRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { data: result, error } = await supabase
        .from("leave_requests")
        .update({
          status: "rifiutata",
          rejection_reason: reason,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Richiesta rifiutata",
        description: "La richiesta è stata rifiutata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile rifiutare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useCancelLeaveRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data: result, error } = await supabase
        .from("leave_requests")
        .update({ status: "annullata" })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Richiesta annullata",
        description: "La richiesta è stata annullata.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile annullare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// --- Counter-proposal ---
export function useCounterPropose() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      counter_start_date: string;
      counter_end_date: string;
      counter_start_time?: string;
      counter_end_time?: string;
      counter_hours?: number;
      counter_message: string;
      counter_proposed_by: string;
    }) => {
      const { id, ...updateData } = data;
      const { data: result, error } = await supabase
        .from("leave_requests")
        .update({
          ...updateData,
          counter_proposed_at: new Date().toISOString(),
          status: "controproposta",
        } as any)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Controproposta inviata",
        description: "Il dipendente riceverà la controproposta.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile inviare controproposta: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// --- Accept counter-proposal (employee accepts) ---
export function useAcceptCounterProposal() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      // First get the request to read counter values
      const { data: req, error: fetchError } = await supabase
        .from("leave_requests")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;

      const { data: result, error } = await supabase
        .from("leave_requests")
        .update({
          start_date: req.counter_start_date || req.start_date,
          end_date: req.counter_end_date || req.end_date,
          start_time: req.counter_start_time || req.start_time,
          end_time: req.counter_end_time || req.end_time,
          hours: req.counter_hours || req.hours,
          status: "in_attesa",
          // Reset approvals so new dates get re-approved
          manager_approved_by: null,
          manager_approved_at: null,
          hr_approved_by: null,
          hr_approved_at: null,
        } as any)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Controproposta accettata",
        description: "La richiesta è stata aggiornata e reinviata per approvazione.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile accettare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// --- Edit leave request (approver direct edit) ---
export function useEditLeaveRequest() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: {
      id: string;
      leave_type: LeaveType;
      start_date: string;
      end_date: string;
      start_time?: string;
      end_time?: string;
      hours?: number;
      reason?: string;
    }) => {
      const { id, ...updateData } = data;
      const { data: result, error } = await supabase
        .from("leave_requests")
        .update(updateData as any)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave_requests"] });
      toast({
        title: "Richiesta modificata",
        description: "La richiesta è stata aggiornata con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile modificare: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useLeaveBalance(employeeId?: string) {
  return useQuery({
    queryKey: ["leave_balance", employeeId],
    queryFn: async () => {
      if (!employeeId) return null;

      const currentYear = new Date().getFullYear();
      const yearStart = `${currentYear}-01-01`;
      const yearEnd = `${currentYear}-12-31`;

      const { data, error } = await supabase
        .from("leave_requests")
        .select("leave_type, start_date, end_date, hours, status")
        .eq("employee_id", employeeId)
        .in("status", ["approvata", "in_attesa"])
        .gte("start_date", yearStart)
        .lte("start_date", yearEnd);

      if (error) throw error;

      let ferieDaysUsed = 0;
      let ferieDaysPending = 0;
      let permessoHoursUsed = 0;
      let permessoHoursPending = 0;
      let malattiadays = 0;

      data?.forEach((r) => {
        const days = Math.max(1, Math.ceil((new Date(r.end_date).getTime() - new Date(r.start_date).getTime()) / 86400000) + 1);

        if (r.leave_type === 'ferie') {
          if (r.status === 'approvata') ferieDaysUsed += days;
          else ferieDaysPending += days;
        } else if (r.leave_type === 'permesso') {
          const h = r.hours || 8;
          if (r.status === 'approvata') permessoHoursUsed += h;
          else permessoHoursPending += h;
        } else if (r.leave_type === 'malattia' && r.status === 'approvata') {
          malattiadays += days;
        }
      });

      // Sovrascrivi con i saldi della busta paga più recente, se disponibili.
      // Il cedolino è la "fonte di verità" per i residui ferie/permessi.
      const { data: payslip } = await supabase
        .from("payslips")
        .select(
          "period_month, period_year, vacation_balance_days, vacation_used_ytd_days, permission_balance_hours, permission_used_ytd_hours, balances_extracted_at",
        )
        .eq("employee_id", employeeId)
        .not("balances_extracted_at", "is", null)
        .order("period_year", { ascending: false })
        .order("period_month", { ascending: false })
        .limit(1)
        .maybeSingle();

      const vacationBalance = payslip?.vacation_balance_days;
      const vacationUsedFromPayslip = payslip?.vacation_used_ytd_days;
      const permissionBalance = payslip?.permission_balance_hours;
      const permissionUsedFromPayslip = payslip?.permission_used_ytd_hours;

      const ferieRemaining =
        vacationBalance != null
          ? Number(vacationBalance)
          : 26 - ferieDaysUsed;

      const ferieUsed =
        vacationUsedFromPayslip != null
          ? Number(vacationUsedFromPayslip)
          : ferieDaysUsed;

      const ferieTotal =
        vacationBalance != null && vacationUsedFromPayslip != null
          ? Number(vacationBalance) + Number(vacationUsedFromPayslip)
          : 26;

      return {
        ferieTotal,
        ferieDaysUsed: ferieUsed,
        ferieDaysPending,
        ferieRemaining,
        permessoHoursUsed:
          permissionUsedFromPayslip != null
            ? Number(permissionUsedFromPayslip)
            : permessoHoursUsed,
        permessoHoursPending,
        permessoHoursRemaining:
          permissionBalance != null ? Number(permissionBalance) : null,
        malattiaDays: malattiadays,
        source: payslip?.balances_extracted_at ? "payslip" : "calculated",
        payslipPeriod: payslip
          ? { month: payslip.period_month, year: payslip.period_year }
          : null,
      };
    },
    enabled: !!employeeId,
  });
}
