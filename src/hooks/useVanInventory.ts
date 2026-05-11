import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { useToast } from "./use-toast";

export function useVanWarehouse() {
  const { data: employee } = useCurrentEmployee();

  return useQuery({
    queryKey: ["van-warehouse", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return null;
      const { data, error } = await (supabase as any)
        .from("warehouses")
        .select("*")
        .eq("warehouse_type", "furgone")
        .eq("assigned_employee_id", employee.id)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!employee?.id,
  });
}

export function useVanInventory() {
  const { data: warehouse } = useVanWarehouse();

  return useQuery({
    queryKey: ["van-inventory", warehouse?.id],
    queryFn: async () => {
      if (!warehouse?.id) return [];
      const { data, error } = await supabase
        .from("warehouse_inventory")
        .select(`
          *,
          consumable:consumables(id, name, sku, consumable_type, min_quantity)
        `)
        .eq("warehouse_id", warehouse.id)
        .order("quantity", { ascending: true });
      if (error) throw error;
      return data as any[];
    },
    enabled: !!warehouse?.id,
  });
}

export function useVanQuickConsumption() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: warehouse } = useVanWarehouse();
  const { data: employee } = useCurrentEmployee();

  return useMutation({
    mutationFn: async ({ consumableId, quantity, notes }: { consumableId: string; quantity: number; notes?: string }) => {
      if (!warehouse) throw new Error("Nessun furgone associato");
      const { error } = await supabase.from("warehouse_movements").insert({
        company_id: warehouse.company_id,
        warehouse_id: warehouse.id,
        consumable_id: consumableId,
        movement_type: "consumption",
        quantity,
        notes: notes || "Scarico da furgone",
        movement_date: new Date().toISOString(),
        created_by: employee?.user_id || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["van-inventory"] });
      toast({ title: "Scarico registrato" });
    },
    onError: (e: Error) => {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    },
  });
}
