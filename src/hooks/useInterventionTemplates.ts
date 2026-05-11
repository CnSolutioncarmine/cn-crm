import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface InterventionStep {
  order: number;
  title: string;
  description: string;
  estimated_minutes: number;
  completed?: boolean;
  completed_at?: string;
}

export interface InterventionTemplate {
  id: string;
  company_id: string;
  name: string;
  machine_model: string | null;
  machine_brand: string | null;
  fault_type: string | null;
  steps: InterventionStep[];
  required_parts: string[];
  estimated_duration_minutes: number | null;
  documentation_links: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateTemplateData {
  name: string;
  machine_model?: string;
  machine_brand?: string;
  fault_type?: string;
  steps: InterventionStep[];
  required_parts?: string[];
  estimated_duration_minutes?: number;
  documentation_links?: string[];
}

// Fetch templates
export function useInterventionTemplates(options?: { machineModel?: string; faultType?: string }) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["intervention-templates", currentCompany?.id, options],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("intervention_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .order("name");

      if (options?.machineModel) {
        query = query.or(`machine_model.is.null,machine_model.eq.${options.machineModel}`);
      }
      if (options?.faultType) {
        query = query.or(`fault_type.is.null,fault_type.eq.${options.faultType}`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []).map(d => ({ ...d, steps: (d.steps || []) as unknown as InterventionStep[] })) as InterventionTemplate[];
    },
    enabled: !!currentCompany?.id,
  });
}

// Fetch single template
export function useInterventionTemplate(id: string | null) {
  return useQuery({
    queryKey: ["intervention-template", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("intervention_templates")
        .select("*")
        .eq("id", id)
        .single();
      if (error) throw error;
      return { ...data, steps: (data.steps || []) as unknown as InterventionStep[] } as InterventionTemplate;
    },
    enabled: !!id,
  });
}

// Find best matching template for a ticket
export function useSuggestedTemplate(machineModel?: string, machineBrand?: string, faultType?: string) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["suggested-template", currentCompany?.id, machineModel, machineBrand, faultType],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      // Try to find exact match first
      let { data } = await supabase
        .from("intervention_templates")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("is_active", true)
        .eq("machine_model", machineModel || "")
        .eq("fault_type", faultType || "")
        .limit(1);

      if (data && data.length > 0) {
        const d = data[0];
        return { ...d, steps: (d.steps || []) as unknown as InterventionStep[] } as InterventionTemplate;
      }

      // Try brand + fault type
      if (machineBrand && faultType) {
        const { data: brandMatch } = await supabase
          .from("intervention_templates")
          .select("*")
          .eq("company_id", currentCompany.id)
          .eq("is_active", true)
          .eq("machine_brand", machineBrand)
          .eq("fault_type", faultType)
          .limit(1);

        if (brandMatch && brandMatch.length > 0) {
          const d = brandMatch[0];
          return { ...d, steps: (d.steps || []) as unknown as InterventionStep[] } as InterventionTemplate;
        }
      }

      // Try fault type only
      if (faultType) {
        const { data: faultMatch } = await supabase
          .from("intervention_templates")
          .select("*")
          .eq("company_id", currentCompany.id)
          .eq("is_active", true)
          .eq("fault_type", faultType)
          .is("machine_model", null)
          .limit(1);

        if (faultMatch && faultMatch.length > 0) {
          const d = faultMatch[0];
          return { ...d, steps: (d.steps || []) as unknown as InterventionStep[] } as InterventionTemplate;
        }
      }

      return null;
    },
    enabled: !!currentCompany?.id && !!(machineModel || faultType),
  });
}

// Create template
export function useCreateInterventionTemplate() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateTemplateData) => {
      const { error } = await supabase
        .from("intervention_templates")
        .insert({
          company_id: currentCompany?.id,
          ...data,
          steps: data.steps as any,
          required_parts: data.required_parts || [],
          documentation_links: data.documentation_links || [],
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["intervention-templates"] });
      toast.success("Template creato");
    },
    onError: () => {
      toast.error("Errore nella creazione del template");
    },
  });
}

// Update template
export function useUpdateInterventionTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<InterventionTemplate> & { id: string }) => {
      const updateData: any = { ...data, updated_at: new Date().toISOString() };
      if (data.steps) updateData.steps = data.steps as any;
      
      const { error } = await supabase
        .from("intervention_templates")
        .update(updateData)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["intervention-templates"] });
      toast.success("Template aggiornato");
    },
    onError: () => {
      toast.error("Errore nell'aggiornamento del template");
    },
  });
}

// Delete template
export function useDeleteInterventionTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("intervention_templates")
        .update({ is_active: false })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["intervention-templates"] });
      toast.success("Template eliminato");
    },
    onError: () => {
      toast.error("Errore nell'eliminazione del template");
    },
  });
}

// Assign template to ticket
export function useAssignTemplateToTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId, templateId }: { ticketId: string; templateId: string }) => {
      const { error } = await supabase
        .from("tickets")
        .update({ intervention_template_id: templateId })
        .eq("id", ticketId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ticket"] });
      toast.success("Template assegnato al ticket");
    },
    onError: () => {
      toast.error("Errore nell'assegnazione del template");
    },
  });
}
