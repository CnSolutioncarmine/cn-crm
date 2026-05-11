import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface DottoreVendor {
  id: string;
  user_id: string;
  display_name: string;
  email: string;
  phone: string | null;
  zone: string | null;
  partner_di: string | null;
  default_listino: "DLL" | "GRENKE";
  extra_commission_pct: number;
  active: boolean;
  notes: string | null;
  created_by: string | null;
  manager_user_id: string | null;
  created_at: string;
  updated_at: string;
}

export function useDottoreVendors() {
  return useQuery({
    queryKey: ["dottore", "vendors"],
    queryFn: async (): Promise<DottoreVendor[]> => {
      const { data, error } = await supabase
        .from("dottore_vendors" as any)
        .select("*")
        .order("display_name");
      if (error) throw error;
      return (data ?? []) as unknown as DottoreVendor[];
    },
  });
}

export interface CreateVendorInput {
  user_id: string;
  display_name: string;
  email: string;
  phone?: string | null;
  zone?: string | null;
  partner_di?: string | null;
  default_listino: "DLL" | "GRENKE";
  extra_commission_pct: number;
  notes?: string | null;
}

export function useCreateDottoreVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateVendorInput) => {
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from("dottore_vendors" as any)
        .insert({ ...input, created_by: userData.user?.id ?? null } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as DottoreVendor;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "vendors"] }),
  });
}

export function useUpdateDottoreVendor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Omit<DottoreVendor, "id" | "user_id" | "created_at" | "updated_at" | "created_by">>;
    }) => {
      const { data, error } = await supabase
        .from("dottore_vendors" as any)
        .update(patch as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as DottoreVendor;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "vendors"] }),
  });
}

/** Aggregato provvigioni per vendor sui preventivi accettati / in pratica. */
export interface VendorCommissionSummary {
  vendor_id: string;
  display_name: string;
  email: string;
  zone: string | null;
  active: boolean;
  preventivi_inviati: number;
  preventivi_accettati: number;
  preventivi_persi: number;
  hit_rate: number;
  provvigioni_accettate: number;
  provvigioni_in_pratica: number;
  provvigioni_totali: number;
}

export function useDottoreVendorCommissions() {
  return useQuery({
    queryKey: ["dottore", "vendor-commissions"],
    queryFn: async (): Promise<VendorCommissionSummary[]> => {
      const [vendorsRes, preventiviRes] = await Promise.all([
        supabase.from("dottore_vendors" as any).select("id, user_id, display_name, email, zone, active"),
        supabase
          .from("dottore_preventivi" as any)
          .select("vendor_id, status, vendor_compensation"),
      ]);
      if (vendorsRes.error) throw vendorsRes.error;
      if (preventiviRes.error) throw preventiviRes.error;

      const vendors = (vendorsRes.data ?? []) as any[];
      const preventivi = (preventiviRes.data ?? []) as any[];

      return vendors.map((v) => {
        const own = preventivi.filter((p) => p.vendor_id === v.user_id);
        const inviati = own.filter((p) => ["inviato", "accettato", "perso", "in_pratica"].includes(p.status)).length;
        const accettati = own.filter((p) => ["accettato", "in_pratica"].includes(p.status)).length;
        const persi = own.filter((p) => p.status === "perso").length;
        const provAcc = own
          .filter((p) => p.status === "accettato")
          .reduce((sum, p) => sum + Number(p.vendor_compensation || 0), 0);
        const provInPratica = own
          .filter((p) => p.status === "in_pratica")
          .reduce((sum, p) => sum + Number(p.vendor_compensation || 0), 0);
        return {
          vendor_id: v.id,
          display_name: v.display_name,
          email: v.email,
          zone: v.zone,
          active: v.active,
          preventivi_inviati: inviati,
          preventivi_accettati: accettati,
          preventivi_persi: persi,
          hit_rate: inviati > 0 ? (accettati / inviati) * 100 : 0,
          provvigioni_accettate: provAcc,
          provvigioni_in_pratica: provInPratica,
          provvigioni_totali: provAcc + provInPratica,
        };
      });
    },
  });
}