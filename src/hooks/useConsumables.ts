import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type ConsumableType = "toner" | "tamburo" | "vaschetta" | "fusore" | "rullo" | "altro";
export type StockMovementType = "carico" | "scarico" | "reso" | "rettifica";

export interface Consumable {
  id: string;
  company_id: string | null;
  sku: string;
  name: string;
  consumable_type: ConsumableType;
  color: string | null;
  compatible_brands: string[];
  compatible_models: string[];
  quantity: number;
  min_quantity: number;
  max_quantity: number;
  purchase_cost: number;
  sale_price: number;
  supplier: string | null;
  supplier_sku: string | null;
  batch_number: string | null;
  expiry_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  consumable_id: string;
  movement_type: StockMovementType;
  quantity: number;
  machine_id: string | null;
  client_id: string | null;
  ticket_id: string | null;
  shipment_id: string | null;
  unit_cost: number;
  total_cost: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  consumable?: Consumable;
}

export interface CreateConsumableData {
  sku: string;
  name: string;
  consumable_type?: ConsumableType;
  color?: string | null;
  compatible_brands?: string[];
  compatible_models?: string[];
  quantity?: number;
  min_quantity?: number;
  max_quantity?: number;
  purchase_cost?: number;
  sale_price?: number;
  supplier?: string | null;
  supplier_sku?: string | null;
  batch_number?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
}

export interface CreateStockMovementData {
  consumable_id: string;
  movement_type: StockMovementType;
  quantity: number;
  machine_id?: string | null;
  client_id?: string | null;
  ticket_id?: string | null;
  shipment_id?: string | null;
  unit_cost?: number;
  notes?: string | null;
}

export const useConsumables = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["consumables", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("consumables")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("name", { ascending: true });

      if (error) throw error;
      return data as Consumable[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useLowStockConsumables = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["consumables", "low-stock", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("consumables")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("quantity", { ascending: true });

      if (error) throw error;
      return (data as Consumable[]).filter(c => c.quantity <= c.min_quantity);
    },
    enabled: !!currentCompany?.id,
  });
};

export const useStockMovements = (consumableId?: string) => {
  return useQuery({
    queryKey: ["stock-movements", consumableId],
    queryFn: async () => {
      let query = supabase
        .from("stock_movements")
        .select(`
          *,
          consumable:consumables(*)
        `)
        .order("created_at", { ascending: false });

      if (consumableId) {
        query = query.eq("consumable_id", consumableId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as StockMovement[];
    },
  });
};

export const useCreateConsumable = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (consumableData: CreateConsumableData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("consumables")
        .insert({ ...consumableData, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data as Consumable;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consumables"] });
      toast.success("Consumabile creato con successo");
    },
    onError: (error: Error) => {
      if (error.message.includes("duplicate key")) {
        toast.error("SKU già esistente");
      } else {
        toast.error("Errore nella creazione del consumabile");
      }
      console.error(error);
    },
  });
};

export const useUpdateConsumable = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...consumableData }: Partial<Consumable> & { id: string }) => {
      const { data, error } = await supabase
        .from("consumables")
        .update(consumableData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Consumable;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consumables"] });
      toast.success("Consumabile aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del consumabile");
      console.error(error);
    },
  });
};

export const useDeleteConsumable = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("consumables").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consumables"] });
      toast.success("Consumabile eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del consumabile");
      console.error(error);
    },
  });
};

export const useCreateStockMovement = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (movementData: CreateStockMovementData) => {
      const { data, error } = await supabase
        .from("stock_movements")
        .insert({
          ...movementData,
          total_cost: (movementData.unit_cost || 0) * movementData.quantity,
        })
        .select()
        .single();

      if (error) throw error;

      const quantityChange = movementData.movement_type === "carico" || movementData.movement_type === "reso"
        ? movementData.quantity
        : -movementData.quantity;

      const { data: consumable } = await supabase
        .from("consumables")
        .select("quantity")
        .eq("id", movementData.consumable_id)
        .single();

      if (consumable) {
        await supabase
          .from("consumables")
          .update({ quantity: consumable.quantity + quantityChange })
          .eq("id", movementData.consumable_id);
      }

      return data as StockMovement;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
      queryClient.invalidateQueries({ queryKey: ["consumables"] });
      toast.success("Movimento registrato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella registrazione del movimento");
      console.error(error);
    },
  });
};
