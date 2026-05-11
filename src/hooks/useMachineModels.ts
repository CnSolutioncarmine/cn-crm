import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

// =====================================================
// TYPES
// =====================================================

export interface MachineModel {
  id: string;
  company_id: string;
  brand: string;
  model: string;
  full_name: string | null;
  technology: string | null;
  format: string | null;
  is_color: boolean;
  machine_category: string | null;
  usage_type: string | null;
  technical_notes: string | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Computed fields
  machines_count?: number;
}

export interface ModelManual {
  id: string;
  model_id: string;
  company_id: string;
  manual_type: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  version: string | null;
  description: string | null;
  parsed_content: string | null;
  extracted_images: any;
  extraction_status: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModelPart {
  id: string;
  model_id: string;
  consumable_id: string | null;
  company_id: string;
  part_type: string;
  part_number: string | null;
  description: string | null;
  is_critical: boolean;
  is_frequent: boolean;
  usage_notes: string | null;
  ref_no: string | null;
  specification: string | null;
  manufacturer_code: string | null;
  quantity: number | null;
  sales_price: number | null;
  remark: string | null;
  created_at: string;
  // Joined data
  consumable?: {
    id: string;
    name: string;
    quantity: number;
    purchase_cost: number | null;
  } | null;
}

export interface ModelWearComponent {
  id: string;
  model_id: string;
  company_id: string;
  component_name: string;
  component_type: string | null;
  lifecycle_pages: number | null;
  lifecycle_months: number | null;
  alert_threshold_percent: number;
  replacement_notes: string | null;
  linked_part_id: string | null;
  created_at: string;
}

export interface ModelInterventionType {
  id: string;
  model_id: string;
  company_id: string;
  intervention_code: string | null;
  intervention_name: string;
  description: string | null;
  estimated_minutes: number | null;
  suggested_report_text: string | null;
  required_skills: string[] | null;
  created_at: string;
}

export interface ModelRule {
  id: string;
  model_id: string;
  company_id: string;
  rule_type: string;
  rule_name: string | null;
  rule_config: Record<string, any>;
  error_message: string | null;
  is_blocking: boolean;
  created_at: string;
}

export type CreateMachineModelData = Partial<Omit<MachineModel, 'id' | 'created_at' | 'updated_at' | 'machines_count'>> & { company_id: string; brand: string; model: string };
export type UpdateMachineModelData = Partial<CreateMachineModelData>;

// =====================================================
// MACHINE MODELS HOOKS
// =====================================================

export function useMachineModels() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["machine-models", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("machine_models")
        .select(`
          *,
          machines:machines(count)
        `)
        .eq("company_id", currentCompany.id)
        .order("brand", { ascending: true })
        .order("model", { ascending: true });

      if (error) throw error;

      return (data || []).map((model: any) => ({
        ...model,
        machines_count: model.machines?.[0]?.count || 0,
      })) as MachineModel[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useMachineModel(id: string | undefined) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["machine-model", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("machine_models")
        .select(`
          *,
          machines:machines(count)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return {
        ...data,
        machines_count: (data as any).machines?.[0]?.count || 0,
      } as MachineModel;
    },
    enabled: !!id && !!currentCompany?.id,
  });
}

export function useCreateMachineModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateMachineModelData) => {
      const { data: result, error } = await supabase
        .from("machine_models")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machine-models"] });
      toast.success("Modello creato con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore nella creazione del modello: " + error.message);
    },
  });
}

export function useUpdateMachineModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateMachineModelData }) => {
      const { data: result, error } = await supabase
        .from("machine_models")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["machine-models"] });
      queryClient.invalidateQueries({ queryKey: ["machine-model", variables.id] });
      toast.success("Modello aggiornato con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiornamento del modello: " + error.message);
    },
  });
}

export function useDeleteMachineModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("machine_models")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machine-models"] });
      toast.success("Modello eliminato con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'eliminazione del modello: " + error.message);
    },
  });
}

// =====================================================
// MODEL MANUALS HOOKS
// =====================================================

export function useModelManuals(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-manuals", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("model_manuals")
        .select("*")
        .eq("model_id", modelId)
        .order("manual_type")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as ModelManual[];
    },
    enabled: !!modelId,
  });
}

export function useAddModelManual() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<ModelManual, 'id' | 'created_at' | 'updated_at'>) => {
      const { data: result, error } = await supabase
        .from("model_manuals")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["model-manuals", variables.model_id] });
      toast.success("Manuale aggiunto con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiunta del manuale: " + error.message);
    },
  });
}

export function useDeleteModelManual() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from("model_manuals")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-manuals", result.modelId] });
      toast.success("Manuale eliminato con successo");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'eliminazione del manuale: " + error.message);
    },
  });
}

// =====================================================
// MODEL PARTS HOOKS
// =====================================================

export function useModelParts(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-parts", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("model_parts")
        .select(`
          *,
          consumable:consumables(id, name, quantity, purchase_cost)
        `)
        .eq("model_id", modelId)
        .order("is_critical", { ascending: false })
        .order("is_frequent", { ascending: false })
        .order("part_number");

      if (error) throw error;
      return data as ModelPart[];
    },
    enabled: !!modelId,
  });
}

export function useAddModelPart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<ModelPart, 'id' | 'created_at' | 'consumable'>) => {
      const { data: result, error } = await supabase
        .from("model_parts")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["model-parts", variables.model_id] });
      toast.success("Ricambio aggiunto alla Part-List");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiunta del ricambio: " + error.message);
    },
  });
}

export function useUpdateModelPart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId, data }: { id: string; modelId: string; data: Partial<ModelPart> }) => {
      const { data: result, error } = await supabase
        .from("model_parts")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-parts", result.modelId] });
      toast.success("Ricambio aggiornato");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
}

export function useDeleteModelPart() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from("model_parts")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-parts", result.modelId] });
      toast.success("Ricambio rimosso dalla Part-List");
    },
    onError: (error: Error) => {
      toast.error("Errore nella rimozione: " + error.message);
    },
  });
}

// =====================================================
// MODEL WEAR COMPONENTS HOOKS
// =====================================================

export function useModelWearComponents(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-wear-components", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("model_wear_components")
        .select("*")
        .eq("model_id", modelId)
        .order("component_type")
        .order("component_name");

      if (error) throw error;
      return data as ModelWearComponent[];
    },
    enabled: !!modelId,
  });
}

export function useAddModelWearComponent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<ModelWearComponent, 'id' | 'created_at'>) => {
      const { data: result, error } = await supabase
        .from("model_wear_components")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["model-wear-components", variables.model_id] });
      toast.success("Componente usura aggiunto");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiunta: " + error.message);
    },
  });
}

export function useUpdateModelWearComponent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId, data }: { id: string; modelId: string; data: Partial<ModelWearComponent> }) => {
      const { data: result, error } = await supabase
        .from("model_wear_components")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-wear-components", result.modelId] });
      toast.success("Componente aggiornato");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
}

export function useDeleteModelWearComponent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from("model_wear_components")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-wear-components", result.modelId] });
      toast.success("Componente rimosso");
    },
    onError: (error: Error) => {
      toast.error("Errore nella rimozione: " + error.message);
    },
  });
}

// =====================================================
// MODEL INTERVENTION TYPES HOOKS
// =====================================================

export function useModelInterventionTypes(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-intervention-types", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("model_intervention_types")
        .select("*")
        .eq("model_id", modelId)
        .order("intervention_code")
        .order("intervention_name");

      if (error) throw error;
      return data as ModelInterventionType[];
    },
    enabled: !!modelId,
  });
}

export function useAddModelInterventionType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<ModelInterventionType, 'id' | 'created_at'>) => {
      const { data: result, error } = await supabase
        .from("model_intervention_types")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["model-intervention-types", variables.model_id] });
      toast.success("Tipologia intervento aggiunta");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiunta: " + error.message);
    },
  });
}

export function useDeleteModelInterventionType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from("model_intervention_types")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-intervention-types", result.modelId] });
      toast.success("Tipologia rimossa");
    },
    onError: (error: Error) => {
      toast.error("Errore nella rimozione: " + error.message);
    },
  });
}

// =====================================================
// MODEL RULES HOOKS
// =====================================================

export function useModelRules(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-rules", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("model_rules")
        .select("*")
        .eq("model_id", modelId)
        .order("rule_type")
        .order("rule_name");

      if (error) throw error;
      return data as ModelRule[];
    },
    enabled: !!modelId,
  });
}

export function useAddModelRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<ModelRule, 'id' | 'created_at'>) => {
      const { data: result, error } = await supabase
        .from("model_rules")
        .insert(data)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["model-rules", variables.model_id] });
      toast.success("Regola aggiunta");
    },
    onError: (error: Error) => {
      toast.error("Errore nell'aggiunta: " + error.message);
    },
  });
}

export function useDeleteModelRule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, modelId }: { id: string; modelId: string }) => {
      const { error } = await supabase
        .from("model_rules")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return { modelId };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["model-rules", result.modelId] });
      toast.success("Regola rimossa");
    },
    onError: (error: Error) => {
      toast.error("Errore nella rimozione: " + error.message);
    },
  });
}

// =====================================================
// LINKED MACHINES HOOK
// =====================================================

export function useModelLinkedMachines(modelId: string | undefined) {
  return useQuery({
    queryKey: ["model-linked-machines", modelId],
    queryFn: async () => {
      if (!modelId) return [];

      const { data, error } = await supabase
        .from("machines")
        .select(`
          id,
          serial_number,
          brand,
          model,
          machine_type,
          status,
          installation_date,
          client:clients(id, company_name)
        `)
        .eq("model_id", modelId)
        .order("serial_number");

      if (error) throw error;
      return data;
    },
    enabled: !!modelId,
  });
}

// =====================================================
// UTILITY: Link machine to model
// =====================================================

export function useLinkMachineToModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ machineId, modelId }: { machineId: string; modelId: string | null }) => {
      const { error } = await supabase
        .from("machines")
        .update({ model_id: modelId })
        .eq("id", machineId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      queryClient.invalidateQueries({ queryKey: ["machine-models"] });
      queryClient.invalidateQueries({ queryKey: ["model-linked-machines"] });
      toast.success("Macchina collegata al modello");
    },
    onError: (error: Error) => {
      toast.error("Errore nel collegamento: " + error.message);
    },
  });
}
