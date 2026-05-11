import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type WebsiteType = "vetrina" | "ecommerce" | "landing_page" | "portale_custom" | "marketing" | "ads" | "social_media" | "hosting" | "dominio" | "seo" | "email_marketing";
export type WebsitePackage = "base" | "advanced" | "premium";
export type WebsiteQuoteStatus = "bozza" | "inviato" | "accettato" | "rifiutato" | "progetto";

export interface WebsiteQuote {
  id: string;
  company_id: string;
  client_id: string;
  quote_number: string;
  website_type: WebsiteType;
  package: WebsitePackage;
  pages_included: number | null;
  features: {
    blog?: boolean;
    ecommerce?: boolean;
    area_riservata?: boolean;
    multilingua?: boolean;
    seo_base?: boolean;
    gdpr_cookie?: boolean;
  };
  estimated_days: number | null;
  price: number;
  annual_fee: number | null;
  technical_notes: string | null;
  status: WebsiteQuoteStatus;
  sent_at: string | null;
  accepted_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  valid_until: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  clients?: {
    company_name: string;
  };
}

export interface CreateWebsiteQuoteData {
  client_id: string;
  website_type: WebsiteType;
  package: WebsitePackage;
  pages_included?: number | null;
  features?: Record<string, boolean>;
  estimated_days?: number;
  price: number;
  annual_fee?: number;
  technical_notes?: string;
  valid_until?: string;
}

export const useWebsiteQuotes = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["website-quotes", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("website_quotes")
        .select(`
          *,
          clients (company_name, business_sign)
        `)
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as WebsiteQuote[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useWebsiteQuote = (id: string | null) => {
  return useQuery({
    queryKey: ["website-quote", id],
    queryFn: async () => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("website_quotes")
        .select(`
          *,
          clients (company_name, legal_address, vat_number, pec, sdi)
        `)
        .eq("id", id)
        .single();

      if (error) throw error;
      return data as WebsiteQuote;
    },
    enabled: !!id,
  });
};

export const useCreateWebsiteQuote = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (data: CreateWebsiteQuoteData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      // Generate quote number
      const year = new Date().getFullYear();
      const { count } = await supabase
        .from("website_quotes")
        .select("*", { count: "exact", head: true })
        .eq("company_id", currentCompany.id);

      const quoteNumber = `WEB-${year}-${String((count || 0) + 1).padStart(4, "0")}`;

      const { data: session } = await supabase.auth.getSession();

      const { data: result, error } = await supabase
        .from("website_quotes")
        .insert({
          ...data,
          company_id: currentCompany.id,
          quote_number: quoteNumber,
          created_by: session.session?.user?.id,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      toast.success("Preventivo creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del preventivo");
      console.error(error);
    },
  });
};

export const useUpdateWebsiteQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<WebsiteQuote> & { id: string }) => {
      const { data: result, error } = await supabase
        .from("website_quotes")
        .update(data)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      queryClient.invalidateQueries({ queryKey: ["website-quote", data.id] });
      toast.success("Preventivo aggiornato");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento");
      console.error(error);
    },
  });
};

export const useSendWebsiteQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase
        .from("website_quotes")
        .update({
          status: "inviato" as WebsiteQuoteStatus,
          sent_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      toast.success("Preventivo inviato al cliente");
    },
    onError: (error) => {
      toast.error("Errore nell'invio");
      console.error(error);
    },
  });
};

export const useAcceptWebsiteQuote = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (quoteId: string) => {
      // Update quote status
      const { data: quote, error: quoteError } = await supabase
        .from("website_quotes")
        .update({
          status: "accettato" as WebsiteQuoteStatus,
          accepted_at: new Date().toISOString(),
        })
        .eq("id", quoteId)
        .select(`*, clients(company_name)`)
        .single();

      if (quoteError) throw quoteError;

      // Create project automatically
      const { data: project, error: projectError } = await supabase
        .from("website_projects")
        .insert({
          company_id: currentCompany?.id,
          client_id: quote.client_id,
          quote_id: quoteId,
          project_name: `Sito Web - ${(quote as WebsiteQuote).clients?.company_name || "Cliente"}`,
          status: "attesa_materiali",
          start_date: new Date().toISOString().split("T")[0],
        })
        .select()
        .single();

      if (projectError) throw projectError;

      // Create empty materials record
      await supabase
        .from("website_materials")
        .insert({
          project_id: project.id,
          client_id: quote.client_id,
        });

      // Update quote to "progetto" status
      await supabase
        .from("website_quotes")
        .update({ status: "progetto" as WebsiteQuoteStatus })
        .eq("id", quoteId);

      return { quote, project };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      queryClient.invalidateQueries({ queryKey: ["website-projects"] });
      toast.success("Preventivo accettato, progetto creato!");
    },
    onError: (error) => {
      toast.error("Errore nell'accettazione");
      console.error(error);
    },
  });
};

export const useRejectWebsiteQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { data, error } = await supabase
        .from("website_quotes")
        .update({
          status: "rifiutato" as WebsiteQuoteStatus,
          rejected_at: new Date().toISOString(),
          rejection_reason: reason,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      toast.success("Preventivo rifiutato");
    },
    onError: (error) => {
      toast.error("Errore");
      console.error(error);
    },
  });
};

export const useDeleteWebsiteQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("website_quotes")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
      toast.success("Preventivo eliminato");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione");
      console.error(error);
    },
  });
};
