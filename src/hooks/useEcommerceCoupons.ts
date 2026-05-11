import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface EcommerceCoupon {
  id: string;
  company_id: string | null;
  code: string;
  description: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  current_uses: number;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface CreateCouponInput {
  code: string;
  description?: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  min_order_amount?: number;
  max_uses?: number;
  valid_from?: string;
  valid_until?: string;
  is_active?: boolean;
  company_id?: string;
}

export function useEcommerceCoupons(companyId?: string) {
  return useQuery({
    queryKey: ["ecommerce-coupons", companyId],
    queryFn: async () => {
      let query = supabase
        .from("ecommerce_coupons")
        .select("*")
        .order("created_at", { ascending: false });

      if (companyId) {
        query = query.eq("company_id", companyId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data as EcommerceCoupon[];
    },
  });
}

export function useCreateCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateCouponInput) => {
      const { data: userData } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from("ecommerce_coupons")
        .insert({
          ...input,
          created_by: userData.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-coupons"] });
      toast.success("Coupon creato con successo");
    },
    onError: (error: Error) => {
      toast.error(`Errore nella creazione del coupon: ${error.message}`);
    },
  });
}

export function useUpdateCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<EcommerceCoupon> & { id: string }) => {
      const { data, error } = await supabase
        .from("ecommerce_coupons")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-coupons"] });
      toast.success("Coupon aggiornato con successo");
    },
    onError: (error: Error) => {
      toast.error(`Errore nell'aggiornamento del coupon: ${error.message}`);
    },
  });
}

export function useDeleteCoupon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ecommerce_coupons")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ecommerce-coupons"] });
      toast.success("Coupon eliminato con successo");
    },
    onError: (error: Error) => {
      toast.error(`Errore nell'eliminazione del coupon: ${error.message}`);
    },
  });
}

export function useValidateCoupon() {
  return useMutation({
    mutationFn: async ({
      code,
      companyId,
      orderAmount,
    }: {
      code: string;
      companyId?: string;
      orderAmount: number;
    }) => {
      let query = supabase
        .from("ecommerce_coupons")
        .select("*")
        .eq("code", code.toUpperCase())
        .eq("is_active", true)
        .lte("valid_from", new Date().toISOString());

      if (companyId) {
        query = query.eq("company_id", companyId);
      }

      const { data, error } = await query.maybeSingle();

      if (error) throw error;

      if (!data) {
        throw new Error("Coupon non valido o scaduto");
      }

      if (data.valid_until && new Date(data.valid_until) < new Date()) {
        throw new Error("Coupon scaduto");
      }

      if (data.max_uses && data.current_uses >= data.max_uses) {
        throw new Error("Coupon esaurito");
      }

      if (orderAmount < data.min_order_amount) {
        throw new Error(
          `Ordine minimo richiesto: €${data.min_order_amount.toFixed(2)}`
        );
      }

      return data as EcommerceCoupon;
    },
  });
}
