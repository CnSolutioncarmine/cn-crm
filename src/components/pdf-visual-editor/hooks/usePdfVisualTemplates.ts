import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

export interface PdfVisualTemplate {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  category: string;
  pages: any[];
  variables_schema: any[];
  is_active: boolean;
  is_locked: boolean;
  version: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function usePdfVisualTemplates() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["pdf-visual-templates", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      const { data, error } = await supabase
        .from("pdf_visual_templates")
        .select("*")
        .eq("company_id", companyId)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as unknown as PdfVisualTemplate[];
    },
    enabled: !!companyId,
  });

  const createTemplate = useMutation({
    mutationFn: async (template: Partial<PdfVisualTemplate>) => {
      if (!companyId) throw new Error("Company ID required");
      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("pdf_visual_templates")
        .insert({
          company_id: companyId,
          name: template.name || "Nuovo Template",
          description: template.description || null,
          category: template.category || "custom",
          pages: (template.pages || [{ width: 794, height: 1123, orientation: "portrait", format: "a4", elements: [] }]) as unknown as Json,
          variables_schema: (template.variables_schema || []) as unknown as Json,
          created_by: user?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as PdfVisualTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-visual-templates"] });
      toast.success("Template creato");
    },
    onError: () => toast.error("Errore nella creazione del template"),
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<PdfVisualTemplate> & { id: string }) => {
      const updateData: Record<string, unknown> = {};
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.category !== undefined) updateData.category = updates.category;
      if (updates.pages !== undefined) updateData.pages = updates.pages as unknown as Json;
      if (updates.variables_schema !== undefined) updateData.variables_schema = updates.variables_schema as unknown as Json;
      if (updates.is_active !== undefined) updateData.is_active = updates.is_active;
      if (updates.is_locked !== undefined) updateData.is_locked = updates.is_locked;
      if (updates.version !== undefined) updateData.version = updates.version;

      const { data, error } = await supabase
        .from("pdf_visual_templates")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as unknown as PdfVisualTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-visual-templates"] });
    },
    onError: () => toast.error("Errore nel salvataggio"),
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("pdf_visual_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-visual-templates"] });
      toast.success("Template eliminato");
    },
    onError: () => toast.error("Errore nell'eliminazione"),
  });

  const duplicateTemplate = useMutation({
    mutationFn: async (templateId: string) => {
      const template = templatesQuery.data?.find(t => t.id === templateId);
      if (!template) throw new Error("Template non trovato");

      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("pdf_visual_templates")
        .insert({
          company_id: companyId,
          name: `${template.name} (Copia)`,
          description: template.description,
          category: template.category,
          pages: template.pages as unknown as Json,
          variables_schema: template.variables_schema as unknown as Json,
          created_by: user?.id || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as PdfVisualTemplate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-visual-templates"] });
      toast.success("Template duplicato");
    },
    onError: () => toast.error("Errore nella duplicazione"),
  });

  return {
    templates: templatesQuery.data || [],
    isLoading: templatesQuery.isLoading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    duplicateTemplate,
    refetch: templatesQuery.refetch,
  };
}

export function usePdfVisualTemplate(templateId: string | null) {
  return useQuery({
    queryKey: ["pdf-visual-template", templateId],
    queryFn: async () => {
      if (!templateId) return null;
      const { data, error } = await supabase
        .from("pdf_visual_templates")
        .select("*")
        .eq("id", templateId)
        .single();
      if (error) throw error;
      return data as unknown as PdfVisualTemplate;
    },
    enabled: !!templateId,
  });
}
