import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export interface QuoteIncludedService {
  id: string;
  company_id: string;
  name: string;
  icon_type: string;
  applies_to: "noleggio" | "vendita" | "entrambi";
  default_included: boolean;
  default_included_categories: string[] | null;
  sort_order: number;
  is_active: boolean;
  device_types: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface RentalQuoteService {
  id: string;
  quote_id: string;
  service_id: string;
  included: boolean;
  line_index: number;
  created_at: string;
}

export interface SalesQuoteService {
  id: string;
  quote_id: string;
  service_id: string;
  included: boolean;
  line_index: number;
  created_at: string;
}

// ─── Service definitions ───

export function useQuoteIncludedServices(appliesTo?: "noleggio" | "vendita") {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["quote_included_services", currentCompany?.id, appliesTo],
    enabled: !!currentCompany?.id,
    queryFn: async () => {
      let q = supabase
        .from("quote_included_services")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .eq("is_active", true)
        .order("sort_order");
      if (appliesTo) {
        q = q.or(`applies_to.eq.${appliesTo},applies_to.eq.entrambi`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data as QuoteIncludedService[];
    },
  });
}

export function useAllQuoteIncludedServices() {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["quote_included_services_all", currentCompany?.id],
    enabled: !!currentCompany?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quote_included_services")
        .select("*")
        .eq("company_id", currentCompany!.id)
        .order("sort_order");
      if (error) throw error;
      return data as QuoteIncludedService[];
    },
  });
}

export function useCreateQuoteService() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();
  return useMutation({
    mutationFn: async (service: Omit<QuoteIncludedService, "id" | "company_id" | "created_at" | "updated_at">) => {
      const { data, error } = await supabase
        .from("quote_included_services")
        .insert({ ...service, company_id: currentCompany!.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quote_included_services"] });
      qc.invalidateQueries({ queryKey: ["quote_included_services_all"] });
      toast.success("Servizio creato");
    },
    onError: () => toast.error("Errore creazione servizio"),
  });
}

export function useUpdateQuoteService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<QuoteIncludedService> & { id: string }) => {
      const { data, error } = await supabase
        .from("quote_included_services")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quote_included_services"] });
      qc.invalidateQueries({ queryKey: ["quote_included_services_all"] });
      toast.success("Servizio aggiornato");
    },
    onError: () => toast.error("Errore aggiornamento servizio"),
  });
}

export function useDeleteQuoteService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quote_included_services").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quote_included_services"] });
      qc.invalidateQueries({ queryKey: ["quote_included_services_all"] });
      toast.success("Servizio eliminato");
    },
    onError: () => toast.error("Errore eliminazione servizio"),
  });
}

// ─── Per-line service selections (Rental) ───

export function useRentalQuoteServices(quoteId: string | null) {
  return useQuery({
    queryKey: ["rental_quote_services", quoteId],
    enabled: !!quoteId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rental_quote_services")
        .select("*")
        .eq("quote_id", quoteId!);
      if (error) throw error;
      return data as RentalQuoteService[];
    },
  });
}

export function useSaveRentalQuoteServices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ quoteId, services }: { quoteId: string; services: { service_id: string; included: boolean; line_index: number }[] }) => {
      await supabase.from("rental_quote_services").delete().eq("quote_id", quoteId);
      if (services.length > 0) {
        const rows = services.map(s => ({ quote_id: quoteId, service_id: s.service_id, included: s.included, line_index: s.line_index }));
        const { error } = await supabase.from("rental_quote_services").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rental_quote_services"] });
    },
  });
}

// ─── Per-line service selections (Sales) ───

export function useSalesQuoteServices(quoteId: string | null) {
  return useQuery({
    queryKey: ["sales_quote_services", quoteId],
    enabled: !!quoteId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales_quote_services")
        .select("*")
        .eq("quote_id", quoteId!);
      if (error) throw error;
      return data as SalesQuoteService[];
    },
  });
}

export function useSaveSalesQuoteServices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ quoteId, services }: { quoteId: string; services: { service_id: string; included: boolean; line_index: number }[] }) => {
      await supabase.from("sales_quote_services").delete().eq("quote_id", quoteId);
      if (services.length > 0) {
        const rows = services.map(s => ({ quote_id: quoteId, service_id: s.service_id, included: s.included, line_index: s.line_index }));
        const { error } = await supabase.from("sales_quote_services").insert(rows);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales_quote_services"] });
    },
  });
}

// ─── Helper: filter services by device type ───
export function filterServicesByDeviceType(
  services: QuoteIncludedService[],
  deviceType: string | null | undefined
): QuoteIncludedService[] {
  if (!services) return [];
  return services.filter(svc => {
    // If service has no device_types filter, it applies to all
    if (!svc.device_types || svc.device_types.length === 0) return true;
    // If no device type known for the line, show all services
    if (!deviceType) return true;
    return svc.device_types.includes(deviceType);
  });
}

// ─── Helper: check if service is default-included for a given device type ───
export function isServiceDefaultForDeviceType(
  service: QuoteIncludedService,
  deviceType: string | null | undefined
): boolean {
  const cats = service.default_included_categories;
  if (!cats || cats.length === 0) return false;
  // If no device type known, fall back to legacy default_included
  if (!deviceType) return service.default_included;
  return cats.includes(deviceType);
}
