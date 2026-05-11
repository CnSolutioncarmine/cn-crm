import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import type { LoyaltyTier, LoyaltyReward, LoyaltyAccount, LoyaltyTransaction } from "./useLoyalty";

// =============================================
// TIER MANAGEMENT
// =============================================

export function useAdminLoyaltyTiers() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["admin-loyalty-tiers", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("loyalty_tiers")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("sort_order", { ascending: true });

      if (error) throw error;
      return data as LoyaltyTier[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateLoyaltyTier() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (tier: Partial<LoyaltyTier>) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const insertData = {
        name: tier.name || "Nuovo Livello",
        company_id: currentCompany.id,
        min_points: tier.min_points ?? 0,
        points_multiplier: tier.points_multiplier ?? 1.00,
        benefits: JSON.parse(JSON.stringify(tier.benefits || [])),
        badge_color: tier.badge_color ?? "#CD7F32",
        badge_icon: tier.badge_icon ?? "medal",
        sort_order: tier.sort_order ?? 0,
        is_active: tier.is_active ?? true,
      };

      const { data, error } = await supabase
        .from("loyalty_tiers")
        .insert([insertData])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-tiers"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-tiers"] });
      toast.success("Livello creato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateLoyaltyTier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...tier }: Partial<LoyaltyTier> & { id: string }) => {
      const { data, error } = await supabase
        .from("loyalty_tiers")
        .update(tier)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-tiers"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-tiers"] });
      toast.success("Livello aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteLoyaltyTier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("loyalty_tiers")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-tiers"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-tiers"] });
      toast.success("Livello eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Inizializza i tier predefiniti
export function useInitializeDefaultTiers() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const defaultTiers = [
        { name: "Bronze", min_points: 0, points_multiplier: 1.00, badge_color: "#CD7F32", sort_order: 0, company_id: currentCompany.id },
        { name: "Silver", min_points: 500, points_multiplier: 1.25, badge_color: "#C0C0C0", sort_order: 1, company_id: currentCompany.id },
        { name: "Gold", min_points: 2000, points_multiplier: 1.50, badge_color: "#FFD700", sort_order: 2, company_id: currentCompany.id },
        { name: "Platinum", min_points: 5000, points_multiplier: 2.00, badge_color: "#E5E4E2", sort_order: 3, company_id: currentCompany.id },
      ];

      const { data, error } = await supabase
        .from("loyalty_tiers")
        .insert(defaultTiers)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-tiers"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-tiers"] });
      toast.success("Livelli predefiniti creati");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// =============================================
// REWARDS MANAGEMENT
// =============================================

export function useAdminLoyaltyRewards() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["admin-loyalty-rewards", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("loyalty_rewards")
        .select(`
          *,
          min_tier:loyalty_tiers(*)
        `)
        .eq("company_id", currentCompany.id)
        .order("points_cost", { ascending: true });

      if (error) throw error;
      return data as LoyaltyReward[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateLoyaltyReward() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (reward: Partial<LoyaltyReward>) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const insertData = {
        name: reward.name || "Nuovo Premio",
        points_cost: reward.points_cost || 100,
        reward_type: reward.reward_type || "discount_fixed",
        company_id: currentCompany.id,
        description: reward.description ?? null,
        image_url: reward.image_url ?? null,
        reward_value: reward.reward_value ?? null,
        product_id: reward.product_id ?? null,
        stock: reward.stock ?? null,
        unlimited_stock: reward.unlimited_stock ?? false,
        min_tier_id: reward.min_tier_id ?? null,
        valid_from: reward.valid_from ?? null,
        valid_until: reward.valid_until ?? null,
        terms_conditions: reward.terms_conditions ?? null,
        is_active: reward.is_active ?? true,
        is_featured: reward.is_featured ?? false,
      };

      const { data, error } = await supabase
        .from("loyalty_rewards")
        .insert([insertData])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-rewards"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-rewards"] });
      toast.success("Premio creato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateLoyaltyReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...reward }: Partial<LoyaltyReward> & { id: string }) => {
      const { data, error } = await supabase
        .from("loyalty_rewards")
        .update(reward)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-rewards"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-rewards"] });
      toast.success("Premio aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteLoyaltyReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("loyalty_rewards")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-rewards"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-rewards"] });
      toast.success("Premio eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// =============================================
// CLIENT LOYALTY MANAGEMENT (CRM)
// =============================================

export function useClientLoyaltyAccount(clientId?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["client-loyalty-account", clientId, currentCompany?.id],
    queryFn: async () => {
      if (!clientId || !currentCompany?.id) return null;

      const { data, error } = await supabase
        .from("loyalty_accounts")
        .select(`
          *,
          current_tier:loyalty_tiers(*)
        `)
        .eq("company_id", currentCompany.id)
        .eq("client_id", clientId)
        .maybeSingle();

      if (error) throw error;
      return data as LoyaltyAccount | null;
    },
    enabled: !!clientId && !!currentCompany?.id,
  });
}

export function useClientLoyaltyTransactions(accountId?: string, limit = 50) {
  return useQuery({
    queryKey: ["client-loyalty-transactions", accountId, limit],
    queryFn: async () => {
      if (!accountId) return [];

      const { data, error } = await supabase
        .from("loyalty_points_transactions")
        .select("*")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as LoyaltyTransaction[];
    },
    enabled: !!accountId,
  });
}

export function useCreateClientLoyaltyAccount() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (clientId: string) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      // Find default tier
      const { data: tiers } = await supabase
        .from("loyalty_tiers")
        .select("id")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("min_points", { ascending: true })
        .limit(1);

      const defaultTierId = tiers?.[0]?.id || null;

      const { data, error } = await supabase
        .from("loyalty_accounts")
        .insert({
          company_id: currentCompany.id,
          client_id: clientId,
          current_tier_id: defaultTierId,
          tier_updated_at: new Date().toISOString(),
        })
        .select(`
          *,
          current_tier:loyalty_tiers(*)
        `)
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-loyalty-account"] });
      toast.success("Account fedeltà creato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useAdjustClientPoints() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      accountId, 
      points, 
      type, 
      description 
    }: { 
      accountId: string; 
      points: number; 
      type: 'add' | 'remove';
      description: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error } = await supabase.rpc("adjust_loyalty_points", {
        p_account_id: accountId,
        p_points: points,
        p_type: type,
        p_description: description,
        p_created_by: user?.id || null,
      });

      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["client-loyalty-account"] });
      queryClient.invalidateQueries({ queryKey: ["client-loyalty-transactions"] });
      toast.success(
        variables.type === 'add' 
          ? `${variables.points} punti aggiunti` 
          : `${variables.points} punti rimossi`
      );
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// =============================================
// REDEMPTIONS MANAGEMENT
// =============================================

export function useAdminRedemptions(status?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["admin-redemptions", currentCompany?.id, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("loyalty_reward_redemptions")
        .select(`
          *,
          reward:loyalty_rewards(*),
          account:loyalty_accounts(
            *,
            client:clients(id, business_name)
          )
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpdateRedemptionStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      id, 
      status, 
      notes 
    }: { 
      id: string; 
      status: string; 
      notes?: string;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();

      const updateData: Record<string, unknown> = {
        status,
        processed_by: user?.id,
        processed_at: new Date().toISOString(),
      };

      if (notes) updateData.notes = notes;
      if (status === 'completed') updateData.completed_at = new Date().toISOString();

      const { data, error } = await supabase
        .from("loyalty_reward_redemptions")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-redemptions"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-redemptions"] });
      toast.success("Stato aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}
