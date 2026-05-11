import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface LoyaltyTier {
  id: string;
  company_id: string | null;
  name: string;
  min_points: number;
  points_multiplier: number;
  benefits: string[];
  badge_color: string;
  badge_icon: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface LoyaltyAccount {
  id: string;
  company_id: string | null;
  user_id: string | null;
  client_id: string | null;
  total_points: number;
  available_points: number;
  lifetime_points: number;
  current_tier_id: string | null;
  tier_updated_at: string | null;
  points_expiring_soon: number;
  next_expiry_date: string | null;
  created_at: string;
  updated_at: string;
  current_tier?: LoyaltyTier;
}

export interface LoyaltyTransaction {
  id: string;
  company_id: string | null;
  account_id: string;
  order_id: string | null;
  points: number;
  transaction_type: 'earned' | 'spent' | 'expired' | 'bonus' | 'manual_add' | 'manual_remove' | 'referral' | 'welcome';
  description: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface LoyaltyReward {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  image_url: string | null;
  points_cost: number;
  reward_type: 'discount_percent' | 'discount_fixed' | 'free_shipping' | 'product' | 'gift_card';
  reward_value: number | null;
  product_id: string | null;
  stock: number | null;
  unlimited_stock: boolean;
  min_tier_id: string | null;
  valid_from: string | null;
  valid_until: string | null;
  terms_conditions: string | null;
  is_active: boolean;
  is_featured: boolean;
  redemption_count: number;
  created_at: string;
  min_tier?: LoyaltyTier;
}

export interface LoyaltyRedemption {
  id: string;
  company_id: string | null;
  account_id: string;
  reward_id: string | null;
  points_spent: number;
  status: 'pending' | 'approved' | 'shipped' | 'completed' | 'cancelled' | 'expired';
  coupon_code: string | null;
  discount_value: number | null;
  order_id: string | null;
  notes: string | null;
  created_at: string;
  processed_at: string | null;
  completed_at: string | null;
  expires_at: string | null;
  reward?: LoyaltyReward;
}

// Hook per ottenere l'account loyalty dell'utente corrente
// Cerca prima per user_id diretto, poi tramite customer_users (client_id)
export function useLoyaltyAccount(companyId?: string) {
  return useQuery({
    queryKey: ["loyalty-account", companyId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !companyId) return null;

      // 1. Try direct user_id match
      const { data: directMatch, error: directError } = await supabase
        .from("loyalty_accounts")
        .select(`
          *,
          current_tier:loyalty_tiers(*)
        `)
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (directError) throw directError;
      if (directMatch) return directMatch as LoyaltyAccount;

      // 2. Fallback: find via customer_users -> client_id
      const { data: customerLink } = await supabase
        .from("customer_users")
        .select("client_id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (!customerLink?.client_id) return null;

      const { data: clientMatch, error: clientError } = await supabase
        .from("loyalty_accounts")
        .select(`
          *,
          current_tier:loyalty_tiers(*)
        `)
        .eq("company_id", companyId)
        .eq("client_id", customerLink.client_id)
        .maybeSingle();

      if (clientError) throw clientError;
      return clientMatch as LoyaltyAccount | null;
    },
    enabled: !!companyId,
  });
}

// Hook per ottenere i tier disponibili
export function useLoyaltyTiers(companyId?: string) {
  return useQuery({
    queryKey: ["loyalty-tiers", companyId],
    queryFn: async () => {
      if (!companyId) return [];

      const { data, error } = await supabase
        .from("loyalty_tiers")
        .select("*")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error) throw error;
      return data as LoyaltyTier[];
    },
    enabled: !!companyId,
  });
}

// Hook per ottenere le transazioni punti
export function useLoyaltyTransactions(accountId?: string, limit = 20) {
  return useQuery({
    queryKey: ["loyalty-transactions", accountId, limit],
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

// Hook per ottenere i premi disponibili
export function useLoyaltyRewards(companyId?: string) {
  return useQuery({
    queryKey: ["loyalty-rewards", companyId],
    queryFn: async () => {
      if (!companyId) return [];

      const { data, error } = await supabase
        .from("loyalty_rewards")
        .select(`
          *,
          min_tier:loyalty_tiers(*)
        `)
        .eq("company_id", companyId)
        .eq("is_active", true)
        .or("valid_until.is.null,valid_until.gte." + new Date().toISOString().split('T')[0])
        .order("points_cost", { ascending: true });

      if (error) throw error;
      return data as LoyaltyReward[];
    },
    enabled: !!companyId,
  });
}

// Hook per ottenere i riscatti dell'utente
export function useLoyaltyRedemptions(accountId?: string) {
  return useQuery({
    queryKey: ["loyalty-redemptions", accountId],
    queryFn: async () => {
      if (!accountId) return [];

      const { data, error } = await supabase
        .from("loyalty_reward_redemptions")
        .select(`
          *,
          reward:loyalty_rewards(*)
        `)
        .eq("account_id", accountId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as LoyaltyRedemption[];
    },
    enabled: !!accountId,
  });
}

// Mutation per riscattare un premio
export function useRedeemReward() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ accountId, rewardId, notes }: { 
      accountId: string; 
      rewardId: string; 
      notes?: string;
    }) => {
      const { data, error } = await supabase.rpc("redeem_loyalty_reward", {
        p_account_id: accountId,
        p_reward_id: rewardId,
        p_notes: notes || null,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loyalty-account"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-redemptions"] });
      queryClient.invalidateQueries({ queryKey: ["loyalty-rewards"] });
      toast.success("Premio riscattato con successo!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Errore nel riscatto del premio");
    },
  });
}

// Helper per calcolare i punti stimati per un ordine
export function calculateEstimatedPoints(
  orderTotal: number,
  pointsPerEuro: number = 1,
  tierMultiplier: number = 1
): number {
  return Math.floor(orderTotal * pointsPerEuro * tierMultiplier);
}

// Helper per formattare i punti
export function formatPoints(points: number): string {
  return new Intl.NumberFormat("it-IT").format(points);
}

// Helper per ottenere il prossimo tier
export function getNextTier(
  currentTier: LoyaltyTier | null,
  tiers: LoyaltyTier[],
  lifetimePoints: number
): { tier: LoyaltyTier | null; pointsNeeded: number } {
  const sortedTiers = [...tiers].sort((a, b) => a.min_points - b.min_points);
  const currentIndex = currentTier 
    ? sortedTiers.findIndex(t => t.id === currentTier.id)
    : -1;
  
  const nextTier = sortedTiers[currentIndex + 1] || null;
  const pointsNeeded = nextTier ? Math.max(0, nextTier.min_points - lifetimePoints) : 0;
  
  return { tier: nextTier, pointsNeeded };
}

// Helper per ottenere il colore del tipo transazione
export function getTransactionTypeColor(type: LoyaltyTransaction['transaction_type']): string {
  switch (type) {
    case 'earned':
    case 'bonus':
    case 'manual_add':
    case 'referral':
    case 'welcome':
      return 'text-green-600';
    case 'spent':
    case 'expired':
    case 'manual_remove':
      return 'text-red-600';
    default:
      return 'text-muted-foreground';
  }
}

// Helper per ottenere l'etichetta del tipo transazione
export function getTransactionTypeLabel(type: LoyaltyTransaction['transaction_type']): string {
  switch (type) {
    case 'earned': return 'Acquisto';
    case 'spent': return 'Riscatto';
    case 'expired': return 'Scaduti';
    case 'bonus': return 'Bonus';
    case 'manual_add': return 'Aggiunta manuale';
    case 'manual_remove': return 'Rimozione manuale';
    case 'referral': return 'Referral';
    case 'welcome': return 'Benvenuto';
    default: return type;
  }
}

// Helper per ottenere l'etichetta del tipo premio
export function getRewardTypeLabel(type: LoyaltyReward['reward_type']): string {
  switch (type) {
    case 'discount_percent': return 'Sconto %';
    case 'discount_fixed': return 'Sconto fisso';
    case 'free_shipping': return 'Spedizione gratis';
    case 'product': return 'Prodotto omaggio';
    case 'gift_card': return 'Gift Card';
    default: return type;
  }
}
