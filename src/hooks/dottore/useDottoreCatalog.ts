import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { PrinterModel, RentalRate } from "@/lib/dottore/types";

export function useDottorePrinterModels() {
  return useQuery({
    queryKey: ["dottore", "printer-models"],
    queryFn: async (): Promise<PrinterModel[]> => {
      const { data, error } = await supabase
        .from("dottore_printer_models" as any)
        .select("*")
        .eq("active", true)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as unknown as PrinterModel[];
    },
    staleTime: 5 * 60_000,
  });
}

export function useDottoreRentalRates() {
  return useQuery({
    queryKey: ["dottore", "rental-rates"],
    queryFn: async (): Promise<RentalRate[]> => {
      const { data, error } = await supabase
        .from("dottore_rental_rates" as any)
        .select("*")
        .eq("is_active", true)
        .order("model_code")
        .order("configuration")
        .order("duration_months")
        .order("mono_copies_included");
      if (error) throw error;
      return (data ?? []) as unknown as RentalRate[];
    },
    staleTime: 5 * 60_000,
  });
}

export interface RentalRatePatch {
  monthly_fee?: number;
  vendor_compensation?: number;
  mono_copies_included?: number;
  color_copies_included?: number;
  needs_review?: boolean;
  review_notes?: string | null;
}

export function useUpdateDottoreRentalRate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: RentalRatePatch }) => {
      const { data, error } = await supabase
        .from("dottore_rental_rates" as any)
        .update(patch as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as RentalRate;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dottore", "rental-rates"] });
    },
  });
}