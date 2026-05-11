import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ZoneCity {
  id: string;
  zona_id: number | null;
  citta: string;
  provincia: string;
  company_id: string | null;
  created_at: string;
  updated_at: string;
  shipping_zones?: {
    id: number;
    nome: string;
    colore: string;
  } | null;
}

export function useZoneCities() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["zone-cities", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("shipping_zone_cities")
        .select(`
          *,
          shipping_zones (id, nome, colore)
        `)
        .eq("company_id", currentCompany.id)
        .order("citta");

      if (error) throw error;
      return data as unknown as ZoneCity[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateZoneCity() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (city: { citta: string; provincia: string; zona_id: number }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("shipping_zone_cities")
        .insert({ ...city, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zone-cities"] });
      toast.success("Città aggiunta con successo");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateZoneCity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...city }: Partial<ZoneCity> & { id: string }) => {
      const { data, error } = await supabase
        .from("shipping_zone_cities")
        .update(city)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zone-cities"] });
      toast.success("Città aggiornata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteZoneCity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("shipping_zone_cities")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zone-cities"] });
      toast.success("Città eliminata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useZoneCaps() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["zone-caps", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("shipping_zone_caps")
        .select(`
          *,
          shipping_zones (id, nome, colore)
        `)
        .eq("company_id", currentCompany.id)
        .order("cap");

      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateZoneCap() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (cap: { cap: string; citta?: string; provincia: string; zona_id: number }) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("shipping_zone_caps")
        .insert({ ...cap, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zone-caps"] });
      toast.success("CAP aggiunto con successo");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteZoneCap() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("shipping_zone_caps")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zone-caps"] });
      toast.success("CAP eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Auto-assign zone based on city or CAP
export function useFindZone() {
  const { data: cities } = useZoneCities();
  const { data: caps } = useZoneCaps();

  return (citta: string, cap?: string): number | null => {
    // First try by CAP
    if (cap && caps) {
      const capMatch = caps.find(c => c.cap === cap);
      if (capMatch?.zona_id) return capMatch.zona_id;
    }

    // Then try by city
    if (cities) {
      const cityMatch = cities.find(c => 
        c.citta.toLowerCase() === citta.toLowerCase()
      );
      if (cityMatch?.zona_id) return cityMatch.zona_id;
    }

    return null;
  };
}
