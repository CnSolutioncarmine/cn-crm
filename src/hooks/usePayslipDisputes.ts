import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface PayslipDispute {
  id: string;
  payslip_id: string;
  employee_id: string;
  company_id: string;
  type: "contestazione" | "chiarimento";
  subject: string;
  message: string;
  status: "aperta" | "in_lavorazione" | "risolta" | "chiusa";
  hr_response: string | null;
  responded_by: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

// Get disputes for a specific payslip (HR view)
export function usePayslipDisputes(payslipId: string | undefined) {
  return useQuery({
    queryKey: ["payslip-disputes", payslipId],
    queryFn: async () => {
      if (!payslipId) return [];
      const { data, error } = await supabase
        .from("payslip_disputes")
        .select("*")
        .eq("payslip_id", payslipId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as PayslipDispute[];
    },
    enabled: !!payslipId,
  });
}

// Get all disputes for current employee
export function useMyPayslipDisputes() {
  return useQuery({
    queryKey: ["my-payslip-disputes"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!employee) return [];

      const { data, error } = await supabase
        .from("payslip_disputes")
        .select("*")
        .eq("employee_id", employee.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as PayslipDispute[];
    },
  });
}

// Get all company disputes (HR view)
export function useAllPayslipDisputes() {
  return useQuery({
    queryKey: ["all-payslip-disputes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payslip_disputes")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as PayslipDispute[];
    },
  });
}

// Count open disputes for a payslip
export function usePayslipDisputeCount(payslipId: string | undefined) {
  return useQuery({
    queryKey: ["payslip-dispute-count", payslipId],
    queryFn: async () => {
      if (!payslipId) return 0;
      const { count, error } = await supabase
        .from("payslip_disputes")
        .select("*", { count: "exact", head: true })
        .eq("payslip_id", payslipId)
        .in("status", ["aperta", "in_lavorazione"]);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!payslipId,
  });
}

// Create a dispute
export function useCreatePayslipDispute() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (params: {
      payslipId: string;
      type: "contestazione" | "chiarimento";
      subject: string;
      message: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      const { data: employee } = await supabase
        .from("employees")
        .select("id, company_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!employee) throw new Error("Dipendente non trovato");

      const { error } = await supabase.from("payslip_disputes").insert({
        payslip_id: params.payslipId,
        employee_id: employee.id,
        company_id: employee.company_id,
        type: params.type,
        subject: params.subject,
        message: params.message,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-payslip-disputes"] });
      queryClient.invalidateQueries({ queryKey: ["payslip-disputes"] });
      queryClient.invalidateQueries({ queryKey: ["payslip-dispute-count"] });
      queryClient.invalidateQueries({ queryKey: ["all-payslip-disputes"] });
      toast({ title: "Richiesta inviata", description: "La tua richiesta è stata inviata all'HR." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}

// HR responds to a dispute
export function useRespondToDispute() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (params: {
      disputeId: string;
      hrResponse: string;
      status: "in_lavorazione" | "risolta" | "chiusa";
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      const { data: employee } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      const { error } = await supabase
        .from("payslip_disputes")
        .update({
          hr_response: params.hrResponse,
          status: params.status,
          responded_by: employee?.id || null,
          responded_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.disputeId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-payslip-disputes"] });
      queryClient.invalidateQueries({ queryKey: ["payslip-disputes"] });
      queryClient.invalidateQueries({ queryKey: ["payslip-dispute-count"] });
      queryClient.invalidateQueries({ queryKey: ["all-payslip-disputes"] });
      toast({ title: "Risposta inviata", description: "La risposta è stata salvata." });
    },
    onError: (error) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });
}
