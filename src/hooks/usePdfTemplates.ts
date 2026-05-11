import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";
import type { 
  PdfTemplate, 
  PdfTemplateModule, 
  PdfTemplateAssignment,
  PdfTemplateType,
} from "@/types/pdfTemplate";
import type { Json } from "@/integrations/supabase/types";

export function usePdfTemplates() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const queryClient = useQueryClient();

  const templatesQuery = useQuery({
    queryKey: ["pdf-templates", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      
      const { data, error } = await supabase
        .from("pdf_templates")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as PdfTemplate[];
    },
    enabled: !!companyId,
  });

  const modulesQuery = useQuery({
    queryKey: ["pdf-template-modules", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_template_modules")
        .select("*")
        .or(`company_id.eq.${companyId},is_system.eq.true`)
        .order("is_system", { ascending: false });

      if (error) throw error;
      return data as unknown as PdfTemplateModule[];
    },
    enabled: !!companyId,
  });

  const assignmentsQuery = useQuery({
    queryKey: ["pdf-template-assignments", companyId],
    queryFn: async () => {
      if (!companyId) return [];
      
      const { data, error } = await supabase
        .from("pdf_template_assignments")
        .select("*, template:pdf_templates(*)")
        .eq("company_id", companyId);

      if (error) throw error;
      return data as unknown as (PdfTemplateAssignment & { template: PdfTemplate })[];
    },
    enabled: !!companyId,
  });

  const createTemplate = useMutation({
    mutationFn: async (template: Partial<PdfTemplate>) => {
      if (!companyId) throw new Error("Company ID required");

      const { data, error } = await supabase
        .from("pdf_templates")
        .insert({
          company_id: companyId,
          name: template.name || "Nuovo Template",
          description: template.description || null,
          template_type: template.template_type || "custom",
          layout_config: (template.layout_config || { elements: [], pageSettings: {} }) as unknown as Json,
          style_config: (template.style_config || {}) as unknown as Json,
          header_config: (template.header_config || {}) as unknown as Json,
          footer_config: (template.footer_config || {}) as unknown as Json,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-templates"] });
      toast.success("Template creato con successo");
    },
    onError: (error) => {
      console.error("Error creating template:", error);
      toast.error("Errore nella creazione del template");
    },
  });

  const updateTemplate = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<PdfTemplate> & { id: string }) => {
      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      
      if (updates.name !== undefined) updateData.name = updates.name;
      if (updates.description !== undefined) updateData.description = updates.description;
      if (updates.template_type !== undefined) updateData.template_type = updates.template_type;
      if (updates.is_default !== undefined) updateData.is_default = updates.is_default;
      if (updates.is_active !== undefined) updateData.is_active = updates.is_active;
      if (updates.layout_config !== undefined) updateData.layout_config = updates.layout_config as unknown as Json;
      if (updates.style_config !== undefined) updateData.style_config = updates.style_config as unknown as Json;
      if (updates.header_config !== undefined) updateData.header_config = updates.header_config as unknown as Json;
      if (updates.footer_config !== undefined) updateData.footer_config = updates.footer_config as unknown as Json;
      
      const { data, error } = await supabase
        .from("pdf_templates")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-templates"] });
      toast.success("Template aggiornato");
    },
    onError: (error) => {
      console.error("Error updating template:", error);
      toast.error("Errore nell'aggiornamento del template");
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("pdf_templates")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-templates"] });
      toast.success("Template eliminato");
    },
    onError: (error) => {
      console.error("Error deleting template:", error);
      toast.error("Errore nell'eliminazione del template");
    },
  });

  const duplicateTemplate = useMutation({
    mutationFn: async (templateId: string) => {
      const template = templatesQuery.data?.find(t => t.id === templateId);
      if (!template) throw new Error("Template not found");

      const { data, error } = await supabase
        .from("pdf_templates")
        .insert({
          company_id: companyId,
          name: `${template.name} (Copia)`,
          description: template.description,
          template_type: template.template_type,
          layout_config: template.layout_config as unknown as Json,
          style_config: template.style_config as unknown as Json,
          header_config: template.header_config as unknown as Json,
          footer_config: template.footer_config as unknown as Json,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-templates"] });
      toast.success("Template duplicato");
    },
    onError: (error) => {
      console.error("Error duplicating template:", error);
      toast.error("Errore nella duplicazione del template");
    },
  });

  const setDefaultTemplate = useMutation({
    mutationFn: async ({ templateId, templateType }: { templateId: string; templateType: PdfTemplateType }) => {
      if (!companyId) throw new Error("Company ID required");

      // First, remove existing default for this type
      await supabase
        .from("pdf_template_assignments")
        .delete()
        .eq("company_id", companyId)
        .eq("template_type", templateType)
        .is("client_id", null);

      // Then, create new assignment
      const { error } = await supabase
        .from("pdf_template_assignments")
        .insert({
          company_id: companyId,
          template_id: templateId,
          template_type: templateType,
          is_default: true,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pdf-template-assignments"] });
      toast.success("Template predefinito impostato");
    },
    onError: (error) => {
      console.error("Error setting default template:", error);
      toast.error("Errore nell'impostazione del template predefinito");
    },
  });

  return {
    templates: templatesQuery.data || [],
    modules: modulesQuery.data || [],
    assignments: assignmentsQuery.data || [],
    isLoading: templatesQuery.isLoading || modulesQuery.isLoading,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    duplicateTemplate,
    setDefaultTemplate,
    refetch: () => {
      templatesQuery.refetch();
      modulesQuery.refetch();
      assignmentsQuery.refetch();
    },
  };
}

export function usePdfTemplate(templateId: string | null) {
  return useQuery({
    queryKey: ["pdf-template", templateId],
    queryFn: async () => {
      if (!templateId) return null;
      
      const { data, error } = await supabase
        .from("pdf_templates")
        .select("*")
        .eq("id", templateId)
        .single();

      if (error) throw error;
      return data as unknown as PdfTemplate;
    },
    enabled: !!templateId,
  });
}
