import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Configuration, Listino, RecommendationInput, RecommendationResult } from "@/lib/dottore/types";

export interface DottorePreventivo {
  id: string;
  numero: string;
  anno: number;
  vendor_id: string;
  prospect_id: string | null;
  input_snapshot: RecommendationInput;
  recommended_model_code: string;
  configuration: Configuration;
  copy_package_mono: number;
  copy_package_color: number;
  recommendation_snapshot: RecommendationResult;
  listino: Listino;
  duration_months: 36 | 60;
  rate_id: string | null;
  monthly_fee: number;
  vendor_compensation: number;
  status: "bozza" | "inviato" | "accettato" | "rifiutato" | "perso" | "in_pratica" | "archiviato";
  perdita_reason: string | null;
  perdita_note: string | null;
  sent_at: string | null;
  accepted_at: string | null;
  lost_at: string | null;
  pdf_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  billing_periodicity: "mensile" | "trimestrale" | "semestrale" | "annuale";
  included_copies_mono_period: number | null;
  included_copies_color_period: number | null;
  excess_cost_mono: number | null;
  excess_cost_color: number | null;
}

export function useDottorePreventivi(filterStatus?: string) {
  return useQuery({
    queryKey: ["dottore", "preventivi", filterStatus ?? "all"],
    queryFn: async (): Promise<DottorePreventivo[]> => {
      let q = supabase.from("dottore_preventivi" as any).select("*").order("created_at", { ascending: false });
      if (filterStatus && filterStatus !== "all") q = q.eq("status", filterStatus);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as DottorePreventivo[];
    },
  });
}

export function useDottorePreventivo(id: string | undefined) {
  return useQuery({
    queryKey: ["dottore", "preventivo", id],
    enabled: !!id,
    queryFn: async (): Promise<DottorePreventivo | null> => {
      const { data, error } = await supabase
        .from("dottore_preventivi" as any)
        .select("*")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as DottorePreventivo | null;
    },
  });
}

export interface CreatePreventivoInput {
  prospect_id: string | null;
  input_snapshot: RecommendationInput;
  recommended_model_code: string;
  configuration: Configuration;
  copy_package_mono: number;
  copy_package_color: number;
  recommendation_snapshot: RecommendationResult;
  listino: Listino;
  duration_months: 36 | 60;
  rate_id: string | null;
  monthly_fee: number;
  vendor_compensation: number;
  notes?: string | null;
  billing_periodicity?: "mensile" | "trimestrale" | "semestrale" | "annuale";
  included_copies_mono_period?: number | null;
  included_copies_color_period?: number | null;
  excess_cost_mono?: number | null;
  excess_cost_color?: number | null;
}

export function useCreateDottorePreventivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreatePreventivoInput): Promise<DottorePreventivo> => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Utente non autenticato");
      const { data, error } = await supabase
        .from("dottore_preventivi" as any)
        .insert({ ...input, vendor_id: userData.user.id, status: "bozza" } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as DottorePreventivo;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "preventivi"] }),
  });
}

export function useUpdateDottorePreventivoStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      status: DottorePreventivo["status"];
      perdita_reason?: string | null;
      perdita_note?: string | null;
    }) => {
      const patch: Record<string, unknown> = { status: input.status };
      if (input.status === "inviato") patch.sent_at = new Date().toISOString();
      if (input.status === "accettato") patch.accepted_at = new Date().toISOString();
      if (input.status === "perso") {
        patch.lost_at = new Date().toISOString();
        patch.perdita_reason = input.perdita_reason ?? null;
        patch.perdita_note = input.perdita_note ?? null;
      }
      const { error } = await supabase
        .from("dottore_preventivi" as any)
        .update(patch as any)
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dottore", "preventivi"] });
      qc.invalidateQueries({ queryKey: ["dottore", "preventivo"] });
    },
  });
}

export interface UpdatePreventivoInput {
  id: string;
  monthly_fee?: number;
  vendor_compensation?: number;
  duration_months?: 36 | 60;
  copy_package_mono?: number;
  copy_package_color?: number;
  configuration?: Configuration;
  recommended_model_code?: string;
  notes?: string | null;
  listino?: Listino;
  billing_periodicity?: "mensile" | "trimestrale" | "semestrale" | "annuale";
  included_copies_mono_period?: number | null;
  included_copies_color_period?: number | null;
  excess_cost_mono?: number | null;
  excess_cost_color?: number | null;
}

export function useUpdateDottorePreventivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdatePreventivoInput) => {
      const { id, ...patch } = input;
      const { error } = await supabase
        .from("dottore_preventivi" as any)
        .update(patch as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["dottore", "preventivi"] });
      qc.invalidateQueries({ queryKey: ["dottore", "preventivo", vars.id] });
      qc.invalidateQueries({ queryKey: ["dottore", "preventivo-history", vars.id] });
    },
  });
}

export interface DottorePreventivoHistoryEntry {
  id: string;
  preventivo_id: string;
  changed_by: string | null;
  change_type: string;
  diff: Record<string, { from: unknown; to: unknown }>;
  note: string | null;
  created_at: string;
}

export function useDottorePreventivoHistory(preventivoId: string | undefined) {
  return useQuery({
    queryKey: ["dottore", "preventivo-history", preventivoId],
    enabled: !!preventivoId,
    queryFn: async (): Promise<DottorePreventivoHistoryEntry[]> => {
      const { data, error } = await supabase
        .from("dottore_preventivi_history" as any)
        .select("*")
        .eq("preventivo_id", preventivoId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as DottorePreventivoHistoryEntry[];
    },
  });
}