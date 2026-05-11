import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export interface ShippingZone {
  id: number;
  nome: string;
  colore: string;
  giorno: string;
  company_id: string | null;
  created_at: string;
  updated_at: string;
}

export function useShippingZones() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["shipping-zones", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("shipping_zones")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("nome");

      if (error) throw error;
      return data as ShippingZone[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateShippingZone() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (zone: Omit<ShippingZone, "id" | "created_at" | "updated_at" | "company_id">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("shipping_zones")
        .insert({ ...zone, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipping-zones"] });
      toast.success("Zona creata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione della zona: " + error.message);
    },
  });
}

export function useUpdateShippingZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...zone }: Partial<ShippingZone> & { id: number }) => {
      const { data, error } = await supabase
        .from("shipping_zones")
        .update(zone)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipping-zones"] });
      toast.success("Zona aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento della zona: " + error.message);
    },
  });
}

export function useDeleteShippingZone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      const { error } = await supabase
        .from("shipping_zones")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shipping-zones"] });
      toast.success("Zona eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione della zona: " + error.message);
    },
  });
}
