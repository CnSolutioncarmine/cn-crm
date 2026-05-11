import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface TonerOrder {
  id: string;
  company_id: string | null;
  device_cache_id: string | null;
  machine_id: string | null;
  client_id: string | null;
  supply_type: string;
  supply_name: string | null;
  current_level: number | null;
  status: string;
  priority: string;
  auto_generated: boolean | null;
  consumable_id: string | null;
  quantity: number | null;
  notes: string | null;
  approved_by: string | null;
  approved_at: string | null;
  ordered_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined data
  machine?: {
    serial_number: string | null;
    model: string | null;
    brand: string | null;
  };
  client?: {
    company_name: string;
  };
  consumable?: {
    name: string;
    sku: string;
    quantity: number;
  };
}

export function useTonerOrders(status?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["toner-orders", currentCompany?.id, status],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("toner_orders")
        .select(`
          *,
          machine:machines(serial_number, model, brand),
          client:clients(company_name),
          consumable:consumables(name, sku, quantity)
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (status && status !== "all") {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as TonerOrder[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useTonerOrderStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["toner-order-stats", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      const { data, error } = await supabase
        .from("toner_orders")
        .select("status, priority")
        .eq("company_id", currentCompany.id);

      if (error) throw error;

      const stats = {
        pending: 0,
        approved: 0,
        ordered: 0,
        shipped: 0,
        delivered: 0,
        cancelled: 0,
        critical: 0,
        high: 0,
      };

      data.forEach((order) => {
        if (order.status in stats) {
          stats[order.status as keyof typeof stats]++;
        }
        if (order.priority === "critical") stats.critical++;
        if (order.priority === "high") stats.high++;
      });

      return stats;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useUpdateTonerOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      updates,
    }: {
      orderId: string;
      updates: Partial<TonerOrder>;
    }) => {
      const { data, error } = await supabase
        .from("toner_orders")
        .update(updates)
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine aggiornato");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useApproveTonerOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from("toner_orders")
        .update({
          status: "approved",
          approved_by: user?.id,
          approved_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine approvato");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useMarkOrderShipped() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase
        .from("toner_orders")
        .update({
          status: "shipped",
          shipped_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine segnato come spedito");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useMarkOrderDelivered() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase
        .from("toner_orders")
        .update({
          status: "delivered",
          delivered_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine segnato come consegnato");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useCancelTonerOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase
        .from("toner_orders")
        .update({ status: "cancelled" })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine annullato");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}

export function useCreateTonerOrder() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (order: Partial<TonerOrder>) => {
      const { data, error } = await supabase
        .from("toner_orders")
        .insert({
          supply_type: order.supply_type || "toner_black",
          supply_name: order.supply_name,
          machine_id: order.machine_id,
          client_id: order.client_id,
          current_level: order.current_level,
          priority: order.priority || "normal",
          notes: order.notes,
          company_id: currentCompany?.id,
          auto_generated: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toner-orders"] });
      queryClient.invalidateQueries({ queryKey: ["toner-order-stats"] });
      toast.success("Ordine creato");
    },
    onError: (error) => {
      toast.error(`Errore: ${error.message}`);
    },
  });
}
