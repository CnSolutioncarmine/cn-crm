import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";

export type ClientStatus = "lead" | "prospect" | "attivo" | "sospeso" | "cessato";
export type ClientBlockType = "none" | "administrative" | "payment_due" | "other";

export interface Client {
  id: string;
  company_id: string | null;
  company_name: string;
  business_sign: string | null;
  vat_number: string | null;
  fiscal_code: string | null;
  pec: string | null;
  sdi: string | null;
  legal_address: string | null;
  installation_address: string | null;
  sector: string | null;
  company_size: string | null;
  decision_maker_name: string | null;
  decision_maker_email: string | null;
  decision_maker_phone: string | null;
  tech_contact_name: string | null;
  tech_contact_email: string | null;
  tech_contact_phone: string | null;
  admin_contact_name: string | null;
  admin_contact_email: string | null;
  admin_contact_phone: string | null;
  status: ClientStatus;
  notes: string | null;
  block_type: ClientBlockType | null;
  block_reason: string | null;
  block_amount: number | null;
  blocked_at: string | null;
  blocked_by: string | null;
  phone: string | null;
  phone2: string | null;
  email: string | null;
  website: string | null;
  ateco_code: string | null;
  foundation_date: string | null;
  activity_start_date: string | null;
  employee_count: number | null;
  revenue_year: number | null;
  revenue_amount: number | null;
  revenue_trend: string | null;
  rea_number: string | null;
  rea_date: string | null;
  rea_province: string | null;
  share_capital_approved: number | null;
  share_capital_subscribed: number | null;
  share_capital_paid: number | null;
  representative1_name: string | null;
  representative1_role: string | null;
  representative1_fiscal_code: string | null;
  representative2_name: string | null;
  representative2_role: string | null;
  representative2_fiscal_code: string | null;
  belongs_to_group: boolean | null;
  group_name: string | null;
  agent_id: string | null;
  legacy_code: string | null;
  client_tier: string | null;
  sla_multiplier: number | null;
  erp_external_id: string | null;
  erp_last_sync_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateClientData {
  company_name: string;
  business_sign?: string;
  vat_number?: string;
  fiscal_code?: string;
  pec?: string;
  sdi?: string;
  legal_address?: string;
  installation_address?: string;
  sector?: string;
  company_size?: string;
  phone?: string;
  phone2?: string;
  email?: string;
  website?: string;
  decision_maker_name?: string;
  decision_maker_email?: string;
  decision_maker_phone?: string;
  tech_contact_name?: string;
  tech_contact_email?: string;
  tech_contact_phone?: string;
  admin_contact_name?: string;
  admin_contact_email?: string;
  admin_contact_phone?: string;
  status?: ClientStatus;
  notes?: string;
  ateco_code?: string;
  foundation_date?: string;
  activity_start_date?: string;
  employee_count?: number | null;
  revenue_year?: number | null;
  revenue_amount?: number | null;
  revenue_trend?: string;
  rea_number?: string;
  rea_date?: string;
  rea_province?: string;
  share_capital_approved?: number | null;
  share_capital_subscribed?: number | null;
  share_capital_paid?: number | null;
  representative1_name?: string;
  representative1_role?: string;
  representative1_fiscal_code?: string;
  representative2_name?: string;
  representative2_role?: string;
  representative2_fiscal_code?: string;
  belongs_to_group?: boolean;
  group_name?: string;
  agent_id?: string | null;
}

// ── Original hook (returns Client[] for backward compat) ────

export const useClients = () => {
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';

  return useQuery({
    queryKey: ["clients", currentCompany?.id, isCommerciale ? employee?.id : "all"],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const allData: Client[] = [];
      const batchSize = 1000;
      let from = 0;

      while (true) {
        let query = supabase
          .from("clients")
          .select("*")
          .eq("company_id", currentCompany.id);

        if (isCommerciale && employee?.id) {
          query = query.eq("agent_id", employee.id);
        }

        const { data, error } = await query
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);

        if (error) throw error;
        if (!data || data.length === 0) break;
        allData.push(...(data as Client[]));
        if (data.length < batchSize) break;
        from += batchSize;
      }

      return allData;
    },
    enabled: !!currentCompany?.id,
  });
};

// ── Paginated server-side hook (for Clienti list page) ──────

export interface UseClientsPaginatedParams {
  search?: string;
  status?: ClientStatus | null;
  page?: number;
  pageSize?: number;
}

export const useClientsPaginated = (params?: UseClientsPaginatedParams) => {
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';

  const search = params?.search?.trim() || "";
  const status = params?.status || null;
  const page = params?.page ?? 0;
  const pageSize = params?.pageSize ?? 50;

  return useQuery({
    queryKey: ["clients-paginated", currentCompany?.id, isCommerciale ? employee?.id : "all", search, status, page, pageSize],
    queryFn: async () => {
      if (!currentCompany?.id) return { data: [] as Client[], count: 0 };

      let query = supabase
        .from("clients")
        .select("*", { count: "exact" })
        .eq("company_id", currentCompany.id);

      if (isCommerciale && employee?.id) {
        query = query.eq("agent_id", employee.id);
      }

      if (status) {
        query = query.eq("status", status);
      }

      if (search) {
        const s = `%${search}%`;
        query = query.or(
          `company_name.ilike.${s},business_sign.ilike.${s},decision_maker_name.ilike.${s},erp_external_id.ilike.${s},vat_number.ilike.${s},fiscal_code.ilike.${s},phone.ilike.${s},email.ilike.${s},pec.ilike.${s},sdi.ilike.${s},decision_maker_phone.ilike.${s},decision_maker_email.ilike.${s}`
        );
      }

      const from = page * pageSize;
      const to = from + pageSize - 1;

      const { data, error, count } = await query
        .order("company_name", { ascending: true })
        .range(from, to);

      if (error) throw error;
      return { data: (data as Client[]) || [], count: count ?? 0 };
    },
    enabled: !!currentCompany?.id,
  });
};

// ── Count per status (for filter badges) ────────────────────

export const useClientStatusCounts = () => {
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';

  return useQuery({
    queryKey: ["client-status-counts", currentCompany?.id, isCommerciale ? employee?.id : "all"],
    queryFn: async () => {
      if (!currentCompany?.id) return { total: 0, lead: 0, prospect: 0, attivo: 0, sospeso: 0, cessato: 0 };

      let query = supabase
        .from("clients")
        .select("status")
        .eq("company_id", currentCompany.id);

      if (isCommerciale && employee?.id) {
        query = query.eq("agent_id", employee.id);
      }

      // Fetch all statuses (lightweight - only 1 column)
      const allData: { status: string }[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await query.range(from, from + batchSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allData.push(...(data as { status: string }[]));
        if (data.length < batchSize) break;
        from += batchSize;
      }

      const counts = { total: 0, lead: 0, prospect: 0, attivo: 0, sospeso: 0, cessato: 0 };
      allData.forEach((row) => {
        counts.total++;
        if (row.status in counts) {
          counts[row.status as keyof typeof counts]++;
        }
      });
      return counts;
    },
    enabled: !!currentCompany?.id,
    staleTime: 30000, // cache for 30s
  });
};

// ── Mutations ───────────────────────────────────────────────

export const useCreateClient = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (clientData: CreateClientData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const { data, error } = await supabase
        .from("clients")
        .insert({ ...clientData, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data as Client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["clients-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["client-status-counts"] });
      toast.success("Cliente creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del cliente");
      console.error(error);
    },
  });
};

export const useUpdateClient = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...clientData }: Partial<Client> & { id: string }) => {
      const { data, error } = await supabase
        .from("clients")
        .update(clientData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Client;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["clients-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["client-status-counts"] });
      toast.success("Cliente aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del cliente");
      console.error(error);
    },
  });
};

export const useDeleteClient = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["clients-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["client-status-counts"] });
      toast.success("Cliente eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del cliente");
      console.error(error);
    },
  });
};
