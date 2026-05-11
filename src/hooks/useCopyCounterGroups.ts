import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface CopyCounterGroup {
  id: string;
  contract_id: string;
  machine_id?: string | null;
  name: string;
  counter_type: 'bw' | 'color';
  page_format?: 'a4' | 'a5';
  processing_frequency: string;
  billing_frequency: string;
  solar_year: boolean;
  threshold_type: string;
  adjustment_type: string;
  start_date: string;
  end_date: string | null;
  description: string | null;
  created_at: string;
  absolute_threshold?: number;
  // Opzioni di calcolo (immagine 9.2)
  externally_billed_qty?: number;
  externally_billed_amount?: number;
  adjustment_method?: string;
  copy_discount_type?: string;
  copy_discount_value?: number;
  apply_discount_to?: string;
  min_billable_copies?: number;
  min_billable_description?: string;
  reference_date?: string | null;
  // Giorni validità letture (immagine 9.3)
  reading_validity_days?: number;
  reading_acceptance_days?: number;
  reading_post_validity_days?: number;
  // Dati gestionale (immagine 9.4)
  article_code?: string;
  article_description?: string;
  variant_code?: string;
  variant_description?: string;
  revenue_account?: string;
  revenue_description?: string;
  unit_of_measure?: string;
}

export interface CopyPriceTier {
  id: string;
  counter_group_id: string;
  from_copies: number;
  to_copies: number | null;
  price_per_copy: number;
  invoice_description: string | null;
  position: number;
}

export interface CounterGroupMachine {
  id: string;
  counter_group_id: string;
  contract_machine_id: string;
  multiplier: number;
  start_date: string;
  end_date: string | null;
}

export function useCopyCounterGroups(contractId: string) {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const groupsQuery = useQuery({
    queryKey: ["copy-counter-groups", contractId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("copy_counter_groups")
        .select("*")
        .eq("contract_id", contractId)
        .order("counter_type", { ascending: true });

      if (error) throw error;
      return data as CopyCounterGroup[];
    },
    enabled: !!contractId,
  });

  const createGroup = useMutation({
    mutationFn: async (group: Omit<CopyCounterGroup, "id" | "created_at">) => {
      const { data, error } = await supabase
        .from("copy_counter_groups")
        .insert({
          ...group,
          company_id: currentCompany?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["copy-counter-groups", contractId] });
      toast.success("Gruppo contatori creato");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del gruppo: " + error.message);
    },
  });

  const updateGroup = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CopyCounterGroup> & { id: string }) => {
      const { data, error } = await supabase
        .from("copy_counter_groups")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["copy-counter-groups", contractId] });
      toast.success("Gruppo contatori aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });

  const deleteGroup = useMutation({
    mutationFn: async (groupId: string) => {
      const { error } = await supabase
        .from("copy_counter_groups")
        .delete()
        .eq("id", groupId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["copy-counter-groups", contractId] });
      toast.success("Gruppo contatori eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione: " + error.message);
    },
  });

  return {
    groups: groupsQuery.data || [],
    isLoading: groupsQuery.isLoading,
    createGroup,
    updateGroup,
    deleteGroup,
  };
}

// Standalone hook for updating counter groups from other components
export function useUpdateCopyCounterGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CopyCounterGroup> & { id: string }) => {
      const { data, error } = await supabase
        .from("copy_counter_groups")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["copy-counter-groups"] });
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
}

export function useCopyPriceTiers(counterGroupId: string) {
  const queryClient = useQueryClient();

  const tiersQuery = useQuery({
    queryKey: ["copy-price-tiers", counterGroupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("copy_price_tiers")
        .select("*")
        .eq("counter_group_id", counterGroupId)
        .order("position", { ascending: true });

      if (error) throw error;
      return data as CopyPriceTier[];
    },
    enabled: !!counterGroupId,
  });

  const saveTiers = useMutation({
    mutationFn: async (tiers: Omit<CopyPriceTier, "id">[]) => {
      // Delete existing tiers
      await supabase
        .from("copy_price_tiers")
        .delete()
        .eq("counter_group_id", counterGroupId);

      // Insert new tiers
      if (tiers.length > 0) {
        const { error } = await supabase
          .from("copy_price_tiers")
          .insert(tiers);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["copy-price-tiers", counterGroupId] });
      toast.success("Fasce prezzo salvate");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio: " + error.message);
    },
  });

  return {
    tiers: tiersQuery.data || [],
    isLoading: tiersQuery.isLoading,
    saveTiers,
  };
}

export function useCounterGroupMachines(counterGroupId: string) {
  const queryClient = useQueryClient();

  const machinesQuery = useQuery({
    queryKey: ["counter-group-machines", counterGroupId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("counter_group_machines")
        .select(`
          *,
          contract_machine:contract_machines(
            *,
            machine:machines(*)
          )
        `)
        .eq("counter_group_id", counterGroupId);

      if (error) throw error;
      return data;
    },
    enabled: !!counterGroupId,
  });

  const addMachine = useMutation({
    mutationFn: async (machine: Omit<CounterGroupMachine, "id">) => {
      const { data, error } = await supabase
        .from("counter_group_machines")
        .insert(machine)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counter-group-machines", counterGroupId] });
      toast.success("Macchina aggiunta al gruppo");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });

  const removeMachine = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("counter_group_machines")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counter-group-machines", counterGroupId] });
      toast.success("Macchina rimossa dal gruppo");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });

  return {
    machines: machinesQuery.data || [],
    isLoading: machinesQuery.isLoading,
    addMachine,
    removeMachine,
  };
}
