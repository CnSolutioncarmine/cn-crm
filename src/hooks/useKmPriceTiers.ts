import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface KmPriceTier {
  id: string;
  price_list_id: string;
  company_id: string | null;
  from_km: number;
  to_km: number | null;
  price_per_km: number;
  fixed_price: number | null;
  description: string | null;
  position: number;
  created_at: string;
}

export function useKmPriceTiers(priceListId: string | undefined) {
  return useQuery({
    queryKey: ["km_price_tiers", priceListId],
    queryFn: async () => {
      if (!priceListId) return [];
      
      const { data, error } = await supabase
        .from("km_price_tiers")
        .select("*")
        .eq("price_list_id", priceListId)
        .order("position", { ascending: true });

      if (error) throw error;
      return data as KmPriceTier[];
    },
    enabled: !!priceListId,
  });
}

export function useSaveKmPriceTiers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({ 
      priceListId, 
      tiers 
    }: { 
      priceListId: string; 
      tiers: Omit<KmPriceTier, 'id' | 'created_at' | 'company_id' | 'price_list_id'>[] 
    }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      // Delete existing tiers
      await supabase
        .from("km_price_tiers")
        .delete()
        .eq("price_list_id", priceListId);

      // Insert new tiers
      if (tiers.length > 0) {
        const tiersWithData = tiers.map((tier, index) => ({
          ...tier,
          price_list_id: priceListId,
          company_id: currentCompany.id,
          position: index,
        }));

        const { error } = await supabase
          .from("km_price_tiers")
          .insert(tiersWithData);

        if (error) throw error;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["km_price_tiers", variables.priceListId] });
      toast({
        title: "Fasce salvate",
        description: "Le fasce chilometriche sono state aggiornate.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile salvare le fasce: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Calculate km cost using tiers
export function calculateKmCostWithTiers(
  tiers: KmPriceTier[],
  distanceKm: number,
  roundTrip: boolean = true
): number {
  if (tiers.length === 0) return 0;
  
  const totalKm = roundTrip ? distanceKm * 2 : distanceKm;
  let totalCost = 0;
  let remainingKm = totalKm;

  // Sort tiers by from_km
  const sortedTiers = [...tiers].sort((a, b) => a.from_km - b.from_km);

  for (const tier of sortedTiers) {
    if (remainingKm <= 0) break;

    const tierStart = tier.from_km;
    const tierEnd = tier.to_km ?? Infinity;
    
    // Calculate km in this tier
    const kmInTier = Math.min(remainingKm, tierEnd - tierStart + 1);
    
    if (kmInTier > 0 && totalKm >= tierStart) {
      if (tier.fixed_price !== null) {
        // Use fixed price for this tier
        totalCost += tier.fixed_price;
      } else {
        // Use price per km
        totalCost += kmInTier * tier.price_per_km;
      }
      remainingKm -= kmInTier;
    }
  }

  return totalCost;
}
