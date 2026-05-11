import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import type { RentalQuote } from "./useRentalQuotes";

// ─── Templates ───

export interface QuoteTemplate {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  template_data: Record<string, any>;
  template_items: any[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useQuoteTemplates() {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["rental_quote_templates", currentCompany?.id],
    enabled: !!currentCompany?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_quote_templates")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("name");
      if (error) throw error;
      return data as QuoteTemplate[];
    },
  });
}

export function useSaveQuoteTemplate() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();
  return useMutation({
    mutationFn: async ({ name, description, quote, items }: { name: string; description?: string; quote: RentalQuote; items: any[] }) => {
      const user = (await supabase.auth.getUser()).data.user;
      const { client_name, client_email, client_phone, client_address, client_id, id, quote_number, created_at, updated_at, company_id, status, valid_until, current_version, acceptance_token, accepted_at, viewed_at, ...templateData } = quote as any;
      const { data, error } = await supabase
        .from("rental_quote_templates")
        .insert({
          company_id: currentCompany!.id,
          name,
          description: description || null,
          template_data: templateData,
          template_items: items.map(({ id: _id, quote_id: _qid, created_at: _ca, ...rest }: any) => rest),
          created_by: user?.id || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental_quote_templates"] });
      toast.success("Template salvato");
    },
    onError: () => toast.error("Errore nel salvataggio template"),
  });
}

export function useDeleteQuoteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rental_quote_templates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental_quote_templates"] });
      toast.success("Template eliminato");
    },
    onError: () => toast.error("Errore eliminazione template"),
  });
}

// ─── Versions ───

export interface QuoteVersion {
  id: string;
  quote_id: string;
  version_number: number;
  snapshot_data: Record<string, any>;
  snapshot_items: any[];
  changed_by: string | null;
  change_summary: string | null;
  created_at: string;
}

export function useQuoteVersions(quoteId: string | null) {
  return useQuery({
    queryKey: ["rental_quote_versions", quoteId],
    enabled: !!quoteId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_quote_versions")
        .select("*")
        .eq("quote_id", quoteId!)
        .order("version_number", { ascending: false });
      if (error) throw error;
      return data as QuoteVersion[];
    },
  });
}

export function useSaveQuoteVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ quote, items, changeSummary }: { quote: RentalQuote; items: any[]; changeSummary?: string }) => {
      const user = (await supabase.auth.getUser()).data.user;
      // Get current version number
      const { data: versions } = await supabase
        .from("rental_quote_versions")
        .select("version_number")
        .eq("quote_id", quote.id)
        .order("version_number", { ascending: false })
        .limit(1);
      const nextVersion = (versions?.[0]?.version_number || 0) + 1;

      const { data, error } = await supabase
        .from("rental_quote_versions")
        .insert({
          quote_id: quote.id,
          version_number: nextVersion,
          snapshot_data: quote as any,
          snapshot_items: items,
          changed_by: user?.id || null,
          change_summary: changeSummary || `Versione ${nextVersion}`,
        })
        .select()
        .single();
      if (error) throw error;

      // Update quote version number
      await supabase.from("rental_quotes").update({ current_version: nextVersion } as any).eq("id", quote.id);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental_quote_versions"] });
      qc.invalidateQueries({ queryKey: ["rental_quotes"] });
      toast.success("Versione salvata");
    },
    onError: () => toast.error("Errore nel salvataggio versione"),
  });
}

// ─── Convert to Commission ───

export function useConvertToCommission() {
  return useMutation({
    mutationFn: async ({ quote, items }: { quote: RentalQuote; items: any[] }) => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Non autenticato");

      const commissionFields: Record<string, any> = {
        company_id: quote.company_id,
        created_by: user.id,
        status: "bozza",
        ragione_sociale: quote.client_name,
        email: quote.client_email,
        telefono: quote.client_phone,
        client_id: quote.client_id,
        contatore_unico: quote.contatore_unico ?? true,
        copie_bw_incluse: quote.included_copies_bw || 0,
        copie_colore_incluse: quote.included_copies_color || 0,
        eccedenza_bw: quote.eccedenza_bw || 0,
        eccedenza_colore: quote.eccedenza_colore || 0,
        eccedenza_scansioni: quote.eccedenza_scansioni || 0,
        soglia_bw: quote.soglia_bw || 0,
        soglia_colore: quote.soglia_colore || 0,
        omaggi: quote.omaggi,
        source_quote_id: quote.id,
      };

      const { data: commission, error } = await supabase
        .from("sales_commissions")
        .insert(commissionFields as any)
        .select()
        .single();
      if (error) throw error;

      // Create commission lines from quote items
      if (items.length > 0) {
        const lines = items.map((item: any, idx: number) => ({
          commission_id: commission.id,
          line_number: idx + 1,
          description: `${item.brand || ""} ${item.model}`.trim(),
          importo_rata: item.monthly_fee || 0,
          quantita: item.quantity || 1,
          totale: (item.monthly_fee || 0) * (item.quantity || 1),
          nr_rate: item.nr_rate || 36,
          frequenza_fatturazione: item.frequenza_fatturazione || "M",
          tipo: item.tipo || "noleggio",
          copie_bw_incluse: item.included_copies_bw || 0,
          copie_colore_incluse: item.included_copies_color || 0,
          eccedenza_bw: item.eccedenza_bw || 0,
          eccedenza_colore: item.eccedenza_colore || 0,
          eccedenza_scansioni: item.eccedenza_scansioni || 0,
          soglia_bw: item.soglia_bw || 0,
          soglia_colore: item.soglia_colore || 0,
          omaggi: item.omaggi || null,
        }));
        await supabase.from("sales_commission_lines").insert(lines);
      }

      return commission;
    },
    onSuccess: () => toast.success("Commissione creata dal preventivo"),
    onError: (e: any) => toast.error(`Errore: ${e.message}`),
  });
}

// ─── Convert to Contract ───

export function useConvertToContract() {
  // Returns quote_id to navigate. The actual pre-population is done in ContractWizard via URL param
  return useMutation({
    mutationFn: async ({ quote }: { quote: RentalQuote }) => {
      // We use the existing ContractWizard's from_quote parameter
      return quote;
    },
    onSuccess: () => toast.success("Apertura wizard contratto..."),
  });
}
