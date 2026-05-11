import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type CarnetTransactionType = "initial" | "recharge_paid" | "recharge_free" | "usage";

export interface CarnetTransaction {
  id: string;
  contract_id: string;
  transaction_type: CarnetTransactionType;
  hours: number;
  ticket_id: string | null;
  description: string | null;
  created_by: string | null;
  created_at: string;
  company_id: string | null;
  is_gift: boolean | null;
}

export interface CreateCarnetTransactionData {
  contract_id: string;
  transaction_type: CarnetTransactionType;
  hours: number;
  ticket_id?: string | null;
  description?: string | null;
  is_gift?: boolean;
}

export const useCarnetTransactions = (contractId: string | null) => {
  return useQuery({
    queryKey: ["carnet_transactions", contractId],
    queryFn: async () => {
      if (!contractId) return [];
      
      const { data, error } = await supabase
        .from("carnet_transactions")
        .select("*")
        .eq("contract_id", contractId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as CarnetTransaction[];
    },
    enabled: !!contractId,
  });
};

export const useCarnetBalance = (contractId: string | null) => {
  return useQuery({
    queryKey: ["carnet_balance", contractId],
    queryFn: async () => {
      if (!contractId) return { total: 0, used: 0, remaining: 0 };
      
      const { data, error } = await supabase
        .from("contracts")
        .select("carnet_hours, carnet_hours_remaining")
        .eq("id", contractId)
        .single();

      if (error) throw error;
      
      return {
        total: data.carnet_hours || 0,
        remaining: data.carnet_hours_remaining || 0,
        used: (data.carnet_hours || 0) - (data.carnet_hours_remaining || 0),
      };
    },
    enabled: !!contractId,
  });
};

export const useCreateCarnetTransaction = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (transactionData: CreateCarnetTransactionData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      // Get current contract to validate hours
      const { data: contract, error: contractError } = await supabase
        .from("contracts")
        .select("carnet_hours_remaining, carnet_hours")
        .eq("id", transactionData.contract_id)
        .single();

      if (contractError) throw contractError;

      // For usage transactions, validate available hours
      if (transactionData.transaction_type === "usage") {
        const hoursToDeduct = Math.abs(transactionData.hours);
        if (hoursToDeduct > (contract.carnet_hours_remaining || 0)) {
          throw new Error(`Ore insufficienti. Disponibili: ${contract.carnet_hours_remaining}h`);
        }
      }

      // Insert transaction
      const { data, error } = await supabase
        .from("carnet_transactions")
        .insert([{
          contract_id: transactionData.contract_id,
          transaction_type: transactionData.transaction_type,
          hours: transactionData.hours,
          ticket_id: transactionData.ticket_id || null,
          description: transactionData.description || null,
          company_id: currentCompany.id,
          is_gift: transactionData.is_gift ?? false,
        }])
        .select()
        .single();

      if (error) throw error;

      // Update contract carnet_hours_remaining
      let newRemaining = contract.carnet_hours_remaining || 0;
      let newTotal = contract.carnet_hours || 0;

      if (transactionData.transaction_type === "usage") {
        newRemaining -= Math.abs(transactionData.hours);
      } else if (transactionData.transaction_type === "recharge_paid" || transactionData.transaction_type === "recharge_free") {
        newRemaining += transactionData.hours;
        newTotal += transactionData.hours;
      }

      const { error: updateError } = await supabase
        .from("contracts")
        .update({ 
          carnet_hours_remaining: newRemaining,
          carnet_hours: newTotal,
        })
        .eq("id", transactionData.contract_id);

      if (updateError) throw updateError;

      return data as CarnetTransaction;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["carnet_transactions", variables.contract_id] });
      queryClient.invalidateQueries({ queryKey: ["carnet_balance", variables.contract_id] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      
      const typeMessages: Record<CarnetTransactionType, string> = {
        initial: "Carnet inizializzato",
        recharge_paid: "Ricarica a pagamento registrata",
        recharge_free: "Ricarica omaggio registrata",
        usage: "Ore scaricate dal carnet",
      };
      
      toast.success(typeMessages[variables.transaction_type] || "Transazione registrata");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Errore nella transazione carnet");
      console.error(error);
    },
  });
};

export const useDeleteCarnetTransaction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, contractId }: { id: string; contractId: string }) => {
      // Get transaction to revert hours
      const { data: transaction, error: fetchError } = await supabase
        .from("carnet_transactions")
        .select("*")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;

      // Get current contract
      const { data: contract, error: contractError } = await supabase
        .from("contracts")
        .select("carnet_hours_remaining, carnet_hours")
        .eq("id", contractId)
        .single();

      if (contractError) throw contractError;

      // Calculate reverted hours
      let newRemaining = contract.carnet_hours_remaining || 0;
      let newTotal = contract.carnet_hours || 0;

      if (transaction.transaction_type === "usage") {
        newRemaining += Math.abs(transaction.hours);
      } else if (transaction.transaction_type === "recharge_paid" || transaction.transaction_type === "recharge_free") {
        newRemaining -= transaction.hours;
        newTotal -= transaction.hours;
      }

      // Delete transaction
      const { error: deleteError } = await supabase
        .from("carnet_transactions")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;

      // Update contract
      const { error: updateError } = await supabase
        .from("contracts")
        .update({ 
          carnet_hours_remaining: Math.max(0, newRemaining),
          carnet_hours: Math.max(0, newTotal),
        })
        .eq("id", contractId);

      if (updateError) throw updateError;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["carnet_transactions", variables.contractId] });
      queryClient.invalidateQueries({ queryKey: ["carnet_balance", variables.contractId] });
      queryClient.invalidateQueries({ queryKey: ["contracts"] });
      toast.success("Transazione eliminata");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della transazione");
      console.error(error);
    },
  });
};
