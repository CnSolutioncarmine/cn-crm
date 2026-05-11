import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface ToshibaPMKit {
  id: string;
  company_id: string | null;
  kit_code: string;
  part_number: string | null;
  description: string | null;
  kit_category: string;
  dealer_price: number;
  yield_mono: number;
  yield_color: number | null;
  applicable_models: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface ToshibaModelKit {
  id: string;
  company_id: string | null;
  printer_model: string;
  kit_id: string;
  is_required: boolean;
  is_color_only: boolean;
  created_at: string;
  kit?: ToshibaPMKit;
}

export interface CreateToshibaPMKitData {
  kit_code: string;
  part_number?: string;
  description?: string;
  kit_category: string;
  dealer_price: number;
  yield_mono: number;
  yield_color?: number;
  applicable_models?: string[];
}

export interface CreateModelKitData {
  printer_model: string;
  kit_id: string;
  is_required?: boolean;
  is_color_only?: boolean;
}

// Hook per PM-KIT
export function useToshibaPMKits() {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["toshiba-pm-kits", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("toshiba_pm_kits")
        .select("*")
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`)
        .order("kit_category", { ascending: true })
        .order("kit_code", { ascending: true });

      if (error) throw error;
      return data as ToshibaPMKit[];
    },
    enabled: true,
  });
}

export function useCreateToshibaPMKit() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (kit: CreateToshibaPMKitData) => {
      const { data, error } = await supabase
        .from("toshiba_pm_kits")
        .insert({
          ...kit,
          company_id: currentCompany?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("PM-KIT aggiunto");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdateToshibaPMKit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ToshibaPMKit> & { id: string }) => {
      const { data, error } = await supabase
        .from("toshiba_pm_kits")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("PM-KIT aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteToshibaPMKit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("toshiba_pm_kits")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("PM-KIT eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Hook per associazioni modello-kit
export function useToshibaModelKits(printerModel?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["toshiba-model-kits", currentCompany?.id, printerModel],
    queryFn: async () => {
      let query = supabase
        .from("toshiba_model_kits")
        .select(`
          *,
          kit:toshiba_pm_kits(*)
        `)
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`);

      if (printerModel) {
        query = query.eq("printer_model", printerModel);
      }

      const { data, error } = await query.order("printer_model");

      if (error) throw error;
      return data as ToshibaModelKit[];
    },
    enabled: true,
  });
}

export function useCreateModelKit() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateModelKitData) => {
      const { data: result, error } = await supabase
        .from("toshiba_model_kits")
        .insert({
          ...data,
          company_id: currentCompany?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-model-kits"] });
      toast.success("Kit associato al modello");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeleteModelKit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("toshiba_model_kits")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-model-kits"] });
      toast.success("Associazione rimossa");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Interface for parts cost breakdown
export interface ToshibaPartsCostBreakdown {
  kitCode: string;
  category: string;
  price: number;
  yield: number;
  replacements: number;
  cost: number;
  isColorOnly: boolean;
}

export interface ToshibaPartsCostResult {
  totalCost: number;
  breakdown: ToshibaPartsCostBreakdown[];
  hasKits: boolean;
}

// Hook per calcolo costo ricambi basato sul volume effettivo
export function useCalculateToshibaPartsCost(
  printerModel: string,
  totalCopiesMono: number,
  totalCopiesColor: number
): ToshibaPartsCostResult & { isLoading: boolean } {
  const { data: modelKits, isLoading } = useToshibaModelKits(printerModel);

  const result = useMemo((): ToshibaPartsCostResult => {
    if (!modelKits || modelKits.length === 0) {
      return { totalCost: 0, breakdown: [], hasKits: false };
    }

    let totalCost = 0;
    const breakdown: ToshibaPartsCostBreakdown[] = [];
    const totalVolume = totalCopiesMono + totalCopiesColor;

    for (const modelKit of modelKits) {
      if (!modelKit.kit || !modelKit.is_required) continue;

      const kit = modelKit.kit;
      // Volume rilevante: se kit color-only → solo copie colore, altrimenti totale
      const relevantVolume = modelKit.is_color_only ? totalCopiesColor : totalVolume;
      // Resa del kit
      const yieldValue = modelKit.is_color_only
        ? (kit.yield_color || kit.yield_mono)
        : kit.yield_mono;

      // Numero sostituzioni = floor(volume / resa)
      const replacements = Math.floor(relevantVolume / yieldValue);
      const kitCost = replacements * kit.dealer_price;

      breakdown.push({
        kitCode: kit.kit_code,
        category: kit.kit_category,
        price: kit.dealer_price,
        yield: yieldValue,
        replacements,
        cost: kitCost,
        isColorOnly: modelKit.is_color_only,
      });

      totalCost += kitCost;
    }

    return { totalCost, breakdown, hasKits: true };
  }, [modelKits, totalCopiesMono, totalCopiesColor]);

  return { ...result, isLoading };
}

// Hook per calcolo automatico CPP (legacy - usato per riferimento)
export function useCalculateToshibaCPP(printerModel: string) {
  const { data: modelKits, isLoading } = useToshibaModelKits(printerModel);

  const calculateCPP = () => {
    if (!modelKits || modelKits.length === 0) {
      return { cppMono: 0, cppColor: 0, breakdown: [] };
    }

    let cppMono = 0;
    let cppColor = 0;
    const breakdown: { kitCode: string; category: string; price: number; yield: number; cpp: number; isColorOnly: boolean }[] = [];

    for (const modelKit of modelKits) {
      if (!modelKit.kit || !modelKit.is_required) continue;

      const kit = modelKit.kit;
      const yieldValue = modelKit.is_color_only ? (kit.yield_color || kit.yield_mono) : kit.yield_mono;
      const cpp = kit.dealer_price / yieldValue;

      breakdown.push({
        kitCode: kit.kit_code,
        category: kit.kit_category,
        price: kit.dealer_price,
        yield: yieldValue,
        cpp,
        isColorOnly: modelKit.is_color_only,
      });

      if (modelKit.is_color_only) {
        cppColor += cpp;
      } else {
        cppMono += cpp;
        cppColor += cpp;
      }
    }

    return { cppMono, cppColor, breakdown };
  };

  return {
    ...calculateCPP(),
    isLoading,
    hasKits: (modelKits?.length ?? 0) > 0,
  };
}

// Hook per ottenere tutti i CPP calcolati per i modelli Toshiba
export function useToshibaCPPMap() {
  const { data: allModelKits, isLoading } = useToshibaModelKits();
  const { data: allPMKits } = useToshibaPMKits();

  const cppMap = new Map<string, { cppMono: number; cppColor: number; hasKits: boolean }>();

  if (allModelKits && allPMKits) {
    // Raggruppa per modello
    const modelGroups = new Map<string, ToshibaModelKit[]>();
    for (const mk of allModelKits) {
      const existing = modelGroups.get(mk.printer_model) || [];
      existing.push(mk);
      modelGroups.set(mk.printer_model, existing);
    }

    // Calcola CPP per ogni modello
    for (const [model, kits] of modelGroups) {
      let cppMono = 0;
      let cppColor = 0;

      for (const modelKit of kits) {
        if (!modelKit.kit || !modelKit.is_required) continue;

        const kit = modelKit.kit;
        const yieldValue = modelKit.is_color_only ? (kit.yield_color || kit.yield_mono) : kit.yield_mono;
        const cpp = kit.dealer_price / yieldValue;

        if (modelKit.is_color_only) {
          cppColor += cpp;
        } else {
          cppMono += cpp;
          cppColor += cpp;
        }
      }

      cppMap.set(model, { cppMono, cppColor, hasKits: kits.length > 0 });
    }
  }

  return { cppMap, isLoading };
}

// Hook per auto-associazione kit basata su applicable_models
export function useAutoAssociateKits() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (pmKits: ToshibaPMKit[]) => {
      const results: { model: string; kitId: string; kitCode: string }[] = [];
      
      // Ottieni le associazioni esistenti
      const { data: existingMappings } = await supabase
        .from("toshiba_model_kits")
        .select("printer_model, kit_id")
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`);
      
      const existingSet = new Set(
        (existingMappings || []).map(m => `${m.printer_model}__${m.kit_id}`)
      );

      // Per ogni kit con modelli applicabili, crea le associazioni mancanti
      for (const kit of pmKits) {
        if (!kit.applicable_models || kit.applicable_models.length === 0) continue;
        
        for (const model of kit.applicable_models) {
          const key = `${model}__${kit.id}`;
          if (existingSet.has(key)) continue;
          
          const { error } = await supabase
            .from("toshiba_model_kits")
            .insert({
              printer_model: model,
              kit_id: kit.id,
              company_id: currentCompany?.id || null,
              is_required: true,
              is_color_only: kit.kit_category.includes("CLR") || kit.kit_category.includes("color"),
            });
          
          if (!error) {
            results.push({ model, kitId: kit.id, kitCode: kit.kit_code });
          }
        }
      }
      
      return results;
    },
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ["toshiba-model-kits"] });
      if (results.length > 0) {
        toast.success(`${results.length} associazioni create automaticamente`);
      } else {
        toast.info("Nessuna nuova associazione da creare");
      }
    },
    onError: (error) => {
      toast.error("Errore durante l'auto-associazione: " + error.message);
    },
  });
}
