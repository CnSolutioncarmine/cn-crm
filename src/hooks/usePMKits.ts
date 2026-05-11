import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type PMKitBrand = 'Toshiba' | 'Brother' | 'Epson';

export interface PMKit {
  id: string;
  company_id: string | null;
  brand: PMKitBrand;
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

export interface ModelKit {
  id: string;
  company_id: string | null;
  brand: PMKitBrand;
  printer_model: string;
  kit_id: string;
  is_required: boolean;
  is_color_only: boolean;
  created_at: string;
  kit?: PMKit;
}

export interface CreatePMKitData {
  brand?: PMKitBrand;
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
  brand?: PMKitBrand;
  printer_model: string;
  kit_id: string;
  is_required?: boolean;
  is_color_only?: boolean;
}

// Hook per PM-KIT filtrati per brand
export function usePMKits(brand?: PMKitBrand) {
  const { currentCompany } = useCompanyContext();
  
  return useQuery({
    queryKey: ["pm-kits", currentCompany?.id, brand],
    queryFn: async () => {
      let query = supabase
        .from("toshiba_pm_kits")
        .select("*")
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`);
      
      if (brand) {
        query = query.eq("brand", brand);
      }
      
      const { data, error } = await query
        .order("kit_category", { ascending: true })
        .order("kit_code", { ascending: true });

      if (error) throw error;
      return data as PMKit[];
    },
    enabled: true,
  });
}

export function useCreatePMKit() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (kit: CreatePMKitData) => {
      const { data, error } = await supabase
        .from("toshiba_pm_kits")
        .insert({
          ...kit,
          brand: kit.brand || 'Toshiba',
          company_id: currentCompany?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pm-kits"] });
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("Ricambio aggiunto");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useUpdatePMKit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<PMKit> & { id: string }) => {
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
      queryClient.invalidateQueries({ queryKey: ["pm-kits"] });
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("Ricambio aggiornato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useDeletePMKit() {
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
      queryClient.invalidateQueries({ queryKey: ["pm-kits"] });
      queryClient.invalidateQueries({ queryKey: ["toshiba-pm-kits"] });
      toast.success("Ricambio eliminato");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Hook per associazioni modello-kit filtrate per brand
export function useModelKits(brand?: PMKitBrand, printerModel?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["model-kits", currentCompany?.id, brand, printerModel],
    queryFn: async () => {
      let query = supabase
        .from("toshiba_model_kits")
        .select(`
          *,
          kit:toshiba_pm_kits(*)
        `)
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`);

      if (brand) {
        // Normalize brand comparison (case-insensitive)
        query = query.ilike("brand", brand);
      }

      // Se c'è un modello, usa ilike per ricerca case-insensitive (pattern flessibile)
      if (printerModel) {
        const normalizedModel = printerModel.trim().toUpperCase();
        // Permette match tipo "E-STUDIO2525A"  "e-STUDIO2525AC"
        query = query.ilike("printer_model", `%${normalizedModel}%`);
      }

      const { data, error } = await query.order("printer_model");

      if (error) throw error;
      return data as ModelKit[];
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
          brand: data.brand || 'Toshiba',
          company_id: currentCompany?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["model-kits"] });
      queryClient.invalidateQueries({ queryKey: ["toshiba-model-kits"] });
      toast.success("Associazione creata");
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
      queryClient.invalidateQueries({ queryKey: ["model-kits"] });
      queryClient.invalidateQueries({ queryKey: ["toshiba-model-kits"] });
      toast.success("Associazione rimossa");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

// Hook per calcolo data consumo materiali
export interface MaterialConsumptionPrediction {
  kitId: string;
  kitCode: string;
  materialName: string;
  materialCode: string | null;
  category: string;
  brand: PMKitBrand;
  yieldMono: number;
  yieldColor: number | null;
  currentCounterBw: number;
  currentCounterColor: number;
  remainingCopies: number;
  estimatedDaysRemaining: number;
  estimatedReplacementDate: Date;
  isColorOnly: boolean;
  status: 'ok' | 'warning' | 'critical';
}

export function useCalculateMaterialConsumption(
  machineId: string | undefined,
  printerBrand: string | undefined,
  printerModel: string | undefined,
  currentCounterBw: number = 0,
  currentCounterColor: number = 0,
  lastReadingDate: string | null = null,
  previousCounterBw: number = 0,
  previousCounterColor: number = 0,
  previousReadingDate: string | null = null
) {
  const brand = printerBrand as PMKitBrand | undefined;
  const { data: modelKits, isLoading } = useModelKits(brand, printerModel);

  const predictions = useMemo((): MaterialConsumptionPrediction[] => {
    if (!modelKits || modelKits.length === 0 || !printerModel) {
      return [];
    }

    const result: MaterialConsumptionPrediction[] = [];
    
    // Calcola il volume giornaliero medio
    let dailyVolumeBw = 0;
    let dailyVolumeColor = 0;
    
    if (lastReadingDate && previousReadingDate && previousCounterBw > 0) {
      const daysDiff = Math.max(1, Math.ceil(
        (new Date(lastReadingDate).getTime() - new Date(previousReadingDate).getTime()) / (1000 * 60 * 60 * 24)
      ));
      dailyVolumeBw = Math.max(0, (currentCounterBw - previousCounterBw) / daysDiff);
      dailyVolumeColor = Math.max(0, (currentCounterColor - previousCounterColor) / daysDiff);
    } else {
      // Stima default: 100 pagine/giorno B/N, 20 colore
      dailyVolumeBw = 100;
      dailyVolumeColor = 20;
    }

    const totalDailyVolume = dailyVolumeBw + dailyVolumeColor;

    for (const modelKit of modelKits) {
      if (!modelKit.kit || !modelKit.is_required) continue;

      const kit = modelKit.kit;
      const yieldValue = modelKit.is_color_only 
        ? (kit.yield_color || kit.yield_mono) 
        : kit.yield_mono;
      
      // Calcola copie rimanenti fino alla sostituzione
      const currentTotal = currentCounterBw + (modelKit.is_color_only ? 0 : currentCounterColor);
      const copiesSinceLastReplacement = currentTotal % yieldValue;
      const remainingCopies = yieldValue - copiesSinceLastReplacement;
      
      // Calcola giorni rimanenti
      const relevantDailyVolume = modelKit.is_color_only ? dailyVolumeColor : totalDailyVolume;
      const daysRemaining = relevantDailyVolume > 0 
        ? Math.ceil(remainingCopies / relevantDailyVolume) 
        : 365; // Default a 1 anno se non ci sono dati
      
      // Calcola data stimata sostituzione
      const estimatedDate = new Date();
      estimatedDate.setDate(estimatedDate.getDate() + daysRemaining);
      
      // Determina stato
      let status: 'ok' | 'warning' | 'critical' = 'ok';
      if (daysRemaining <= 7) {
        status = 'critical';
      } else if (daysRemaining <= 30) {
        status = 'warning';
      }

      result.push({
        kitId: kit.id,
        kitCode: kit.kit_code,
        materialName: kit.description || kit.kit_code,
        materialCode: kit.part_number,
        category: kit.kit_category,
        brand: kit.brand as PMKitBrand,
        yieldMono: kit.yield_mono,
        yieldColor: kit.yield_color,
        currentCounterBw,
        currentCounterColor,
        remainingCopies,
        estimatedDaysRemaining: daysRemaining,
        estimatedReplacementDate: estimatedDate,
        isColorOnly: modelKit.is_color_only,
        status,
      });
    }

    // Ordina per data più vicina
    result.sort((a, b) => a.estimatedDaysRemaining - b.estimatedDaysRemaining);

    return result;
  }, [modelKits, printerModel, currentCounterBw, currentCounterColor, lastReadingDate, previousCounterBw, previousCounterColor, previousReadingDate]);

  return { predictions, isLoading };
}

// Hook per auto-associazione kit basata su applicable_models
export function useAutoAssociateKits() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (pmKits: PMKit[]) => {
      const results: { model: string; kitId: string; kitCode: string }[] = [];
      
      // Ottieni le associazioni esistenti
      const { data: existingMappings } = await supabase
        .from("toshiba_model_kits")
        .select("printer_model, kit_id, brand")
        .or(`company_id.is.null,company_id.eq.${currentCompany?.id || "00000000-0000-0000-0000-000000000000"}`);
      
      const existingSet = new Set(
        (existingMappings || []).map(m => `${m.brand}__${m.printer_model}__${m.kit_id}`)
      );

      // Per ogni kit con modelli applicabili, crea le associazioni mancanti
      for (const kit of pmKits) {
        if (!kit.applicable_models || kit.applicable_models.length === 0) continue;
        
        for (const model of kit.applicable_models) {
          const key = `${kit.brand}__${model}__${kit.id}`;
          if (existingSet.has(key)) continue;
          
          const { error } = await supabase
            .from("toshiba_model_kits")
            .insert({
              printer_model: model,
              kit_id: kit.id,
              brand: kit.brand,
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
      queryClient.invalidateQueries({ queryKey: ["model-kits"] });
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
