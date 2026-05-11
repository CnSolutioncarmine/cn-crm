import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface RenewalProposal {
  contractId: string;
  contractNumber: string;
  clientName: string;
  clientEmail: string | null;
  clientPhone: string | null;
  currentFee: number;
  proposedFee: number;
  istatAdjustment: number;
  daysUntilExpiry: number;
  renewalMonths: number;
  expiryDate: string;
}

interface RenewalCheckResult {
  summary: {
    total: number;
    critical: number;
    urgent: number;
    upcoming: number;
  };
  proposals: {
    critical: RenewalProposal[];
    urgent: RenewalProposal[];
    upcoming: RenewalProposal[];
  };
}

export function useContractRenewals(companyId?: string) {
  return useQuery({
    queryKey: ["contract-renewals", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("contract-renewal-automation", {
        body: { action: "check", companyId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data as RenewalCheckResult;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!companyId,
  });
}

export function useRenewalProposal(contractId: string | null) {
  return useQuery({
    queryKey: ["renewal-proposal", contractId],
    queryFn: async () => {
      if (!contractId) return null;

      const { data, error } = await supabase.functions.invoke("contract-renewal-automation", {
        body: { action: "generate-proposal", contractId },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data;
    },
    enabled: !!contractId,
  });
}

export function useExecuteRenewal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      contractId,
      newFee,
      renewalMonths,
      notes,
    }: {
      contractId: string;
      newFee?: number;
      renewalMonths?: number;
      notes?: string;
    }) => {
      const { data, error } = await supabase.functions.invoke("contract-renewal-automation", {
        body: {
          action: "execute-renewal",
          contractId,
          newFee,
          renewalMonths,
          notes,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["contract-renewals"] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success(`Contratto ${data.newContract.number} creato con successo!`);
    },
    onError: (error) => {
      toast.error(`Errore rinnovo: ${error.message}`);
    },
  });
}

export function useSendRenewalNotifications() {
  return useMutation({
    mutationFn: async (companyId?: string) => {
      const { data, error } = await supabase.functions.invoke("contract-renewal-automation", {
        body: {
          action: "check",
          companyId,
          sendNotifications: true,
        },
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error);

      return data;
    },
    onSuccess: (data) => {
      const sent = data.summary.critical + data.summary.urgent;
      toast.success(`${sent} notifiche di rinnovo inviate`);
    },
    onError: (error) => {
      toast.error(`Errore invio notifiche: ${error.message}`);
    },
  });
}
