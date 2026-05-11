import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

// Helper hook
function useCompany() {
  const { currentCompany } = useCompanyContext();
  return { company: currentCompany };
}

export interface InvoiceTemplate {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  template_type: string;
  is_default: boolean | null;
  is_active: boolean | null;
  
  // Layout
  layout_style: string | null;
  
  // Header
  header_bg_color: string | null;
  header_text_color: string | null;
  header_accent_color: string | null;
  show_company_logo: boolean | null;
  logo_position: string | null;
  logo_size: string | null;
  
  // Body
  primary_color: string | null;
  secondary_color: string | null;
  text_color: string | null;
  background_color: string | null;
  table_header_color: string | null;
  table_stripe_color: string | null;
  
  // Typography
  font_family: string | null;
  title_font_size: number | null;
  body_font_size: number | null;
  
  // Visibility
  show_vat_number: boolean | null;
  show_fiscal_code: boolean | null;
  show_sdi: boolean | null;
  show_pec: boolean | null;
  show_payment_terms: boolean | null;
  show_due_date: boolean | null;
  show_period_reference: boolean | null;
  show_notes: boolean | null;
  show_footer: boolean | null;
  
  // Content
  header_text: string | null;
  footer_text: string | null;
  terms_and_conditions: string | null;
  payment_instructions: string | null;
  
  created_at: string | null;
  updated_at: string | null;
}

export interface InvoiceEmailTemplate {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  email_type: string;
  is_default: boolean | null;
  is_active: boolean | null;
  subject: string;
  body_html: string;
  body_plain: string | null;
  from_name: string | null;
  from_email: string | null;
  reply_to: string | null;
  cc_emails: string[] | null;
  bcc_emails: string[] | null;
  attach_pdf: boolean | null;
  pdf_template_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ClientTemplateAssignment {
  id: string;
  client_id: string;
  company_id: string | null;
  pdf_template_id: string | null;
  email_template_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

// PDF Templates
export function useInvoiceTemplates() {
  const { company } = useCompany();
  
  return useQuery({
    queryKey: ["invoice-templates", company?.id],
    queryFn: async () => {
      if (!company?.id) return [];
      const { data, error } = await supabase
        .from("invoice_templates")
        .select("*")
        .eq("company_id", company.id)
        .order("name");
      if (error) throw error;
      return data as InvoiceTemplate[];
    },
    enabled: !!company?.id,
  });
}

export function useInvoiceTemplate(templateId: string | null) {
  return useQuery({
    queryKey: ["invoice-template", templateId],
    queryFn: async () => {
      if (!templateId) return null;
      const { data, error } = await supabase
        .from("invoice_templates")
        .select("*")
        .eq("id", templateId)
        .single();
      if (error) throw error;
      return data as InvoiceTemplate;
    },
    enabled: !!templateId,
  });
}

export function useCreateInvoiceTemplate() {
  const queryClient = useQueryClient();
  const { company } = useCompany();
  
  return useMutation({
    mutationFn: async (template: Omit<Partial<InvoiceTemplate>, 'id' | 'created_at' | 'updated_at'> & { name: string }) => {
      const { data, error } = await supabase
        .from("invoice_templates")
        .insert({
          ...template,
          company_id: company?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-templates"] });
      toast.success("Template creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del template");
      console.error(error);
    },
  });
}

export function useUpdateInvoiceTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<InvoiceTemplate> & { id: string }) => {
      const { data, error } = await supabase
        .from("invoice_templates")
        .update(updates as Record<string, unknown>)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-templates"] });
      queryClient.invalidateQueries({ queryKey: ["invoice-template"] });
      toast.success("Template aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
}

export function useDeleteInvoiceTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("invoice_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-templates"] });
      toast.success("Template eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
}

// Email Templates
export function useInvoiceEmailTemplates() {
  const { company } = useCompany();
  
  return useQuery({
    queryKey: ["invoice-email-templates", company?.id],
    queryFn: async () => {
      if (!company?.id) return [];
      const { data, error } = await supabase
        .from("invoice_email_templates")
        .select("*")
        .eq("company_id", company.id)
        .order("name");
      if (error) throw error;
      return data as InvoiceEmailTemplate[];
    },
    enabled: !!company?.id,
  });
}

export function useCreateInvoiceEmailTemplate() {
  const queryClient = useQueryClient();
  const { company } = useCompany();
  
  return useMutation({
    mutationFn: async (template: Omit<Partial<InvoiceEmailTemplate>, 'id' | 'created_at' | 'updated_at'> & { name: string; subject: string; body_html: string }) => {
      const { data, error } = await supabase
        .from("invoice_email_templates")
        .insert({
          ...template,
          company_id: company?.id,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-email-templates"] });
      toast.success("Template email creato");
    },
    onError: (error) => {
      toast.error("Errore nella creazione");
      console.error(error);
    },
  });
}

export function useUpdateInvoiceEmailTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<InvoiceEmailTemplate> & { id: string }) => {
      const { data, error } = await supabase
        .from("invoice_email_templates")
        .update(updates as Record<string, unknown>)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-email-templates"] });
      toast.success("Template email aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
}

export function useDeleteInvoiceEmailTemplate() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("invoice_email_templates")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-email-templates"] });
      toast.success("Template email eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
}

// Client Template Assignments
export function useClientTemplateAssignment(clientId: string | null) {
  return useQuery({
    queryKey: ["client-template-assignment", clientId],
    queryFn: async () => {
      if (!clientId) return null;
      const { data, error } = await supabase
        .from("client_template_assignments")
        .select("*")
        .eq("client_id", clientId)
        .maybeSingle();
      if (error) throw error;
      return data as ClientTemplateAssignment | null;
    },
    enabled: !!clientId,
  });
}

export function useUpsertClientTemplateAssignment() {
  const queryClient = useQueryClient();
  const { company } = useCompany();
  
  return useMutation({
    mutationFn: async (assignment: Partial<ClientTemplateAssignment> & { client_id: string }) => {
      const insertData = {
        ...assignment,
        company_id: company?.id,
      };
      const { data, error } = await supabase
        .from("client_template_assignments")
        .upsert(insertData, { onConflict: "client_id" })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-template-assignment"] });
      toast.success("Assegnazione template salvata");
    },
    onError: (error) => {
      toast.error("Errore nel salvataggio");
      console.error(error);
    },
  });
}

// Default template for company
export function useDefaultInvoiceTemplate() {
  const { company } = useCompany();
  
  return useQuery({
    queryKey: ["default-invoice-template", company?.id],
    queryFn: async () => {
      if (!company?.id) return null;
      const { data, error } = await supabase
        .from("invoice_templates")
        .select("*")
        .eq("company_id", company.id)
        .eq("is_default", true)
        .eq("template_type", "pdf")
        .maybeSingle();
      if (error) throw error;
      return data as InvoiceTemplate | null;
    },
    enabled: !!company?.id,
  });
}
