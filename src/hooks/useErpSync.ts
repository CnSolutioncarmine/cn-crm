import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export const useErpSyncLogs = () => {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["erp_sync_logs", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from("erp_sync_log")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("started_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
};

export const useErpFieldMappings = () => {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["erp_field_mappings", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      const { data, error } = await supabase
        .from("erp_field_mapping")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("erp_field");
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
};

export const useErpSyncAgent = () => {
  const { currentCompany } = useCompanyContext();
  return useQuery({
    queryKey: ["erp_sync_agent", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;
      const { data, error } = await supabase
        .from("remote_agents")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("agent_name", "ERP Sync Agent")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateErpAgent = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda");
      const agentKey = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
      const { data, error } = await supabase
        .from("remote_agents")
        .insert({
          company_id: currentCompany.id,
          agent_name: "ERP Sync Agent",
          agent_key: agentKey,
          status: "offline",
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp_sync_agent"] });
      toast.success("Agent ERP creato");
    },
    onError: (e) => {
      toast.error("Errore: " + e.message);
    },
  });
};

export const useUpdateFieldMapping = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from("erp_field_mapping")
        .update({ is_active })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp_field_mappings"] });
    },
  });
};

export const useInitFieldMappings = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async () => {
      if (!currentCompany?.id) throw new Error("No company");
      const defaultMappings = [
        // Identificativo
        { erp_field: "an_conto", crm_field: "erp_external_id", transform_rule: "trim" },
        // Ragione sociale
        { erp_field: "an_descr1", crm_field: "company_name", transform_rule: "trim" },
        { erp_field: "an_descr2", crm_field: "business_sign", transform_rule: "trim" },
        // Dati fiscali
        { erp_field: "an_pariva", crm_field: "vat_number", transform_rule: "trim" },
        { erp_field: "an_codfis", crm_field: "fiscal_code", transform_rule: "uppercase" },
        { erp_field: "an_coduffpa", crm_field: "sdi", transform_rule: "trim" },
        { erp_field: "an_emailpec", crm_field: "pec", transform_rule: "trim" },
        { erp_field: "an_emailsdi", crm_field: "email", transform_rule: "trim" },
        // Indirizzo
        { erp_field: "an_indir", crm_field: "legal_address", transform_rule: "trim" },
        { erp_field: "an_cap", crm_field: "installation_address", transform_rule: "compose_address" },
        { erp_field: "an_citta", crm_field: "city", transform_rule: "trim" },
        { erp_field: "an_prov", crm_field: "province", transform_rule: "trim" },
        { erp_field: "an_stato", crm_field: "country", transform_rule: "trim" },
        { erp_field: "an_latitud", crm_field: "latitude", transform_rule: "trim" },
        { erp_field: "an_longitud", crm_field: "longitude", transform_rule: "trim" },
        // Contatti
        { erp_field: "an_telef", crm_field: "phone", transform_rule: "trim" },
        { erp_field: "an_cell", crm_field: "phone2", transform_rule: "trim" },
        { erp_field: "an_faxtlx", crm_field: "fax", transform_rule: "trim" },
        { erp_field: "an_email", crm_field: "email", transform_rule: "trim" },
        { erp_field: "an_website", crm_field: "website", transform_rule: "trim" },
        { erp_field: "an_contatt", crm_field: "decision_maker_name", transform_rule: "trim" },
        // Dati bancari
        { erp_field: "an_iban", crm_field: "iban", transform_rule: "trim" },
        { erp_field: "an_swift", crm_field: "swift", transform_rule: "trim" },
        { erp_field: "an_banc1", crm_field: "bank_name", transform_rule: "trim" },
        // Condizioni commerciali
        { erp_field: "an_codpag", crm_field: "erp_payment_code", transform_rule: "trim" },
        { erp_field: "an_zona", crm_field: "erp_zone_code", transform_rule: "trim" },
        { erp_field: "an_categ", crm_field: "erp_category_code", transform_rule: "trim" },
        { erp_field: "an_agente", crm_field: "erp_agent_code", transform_rule: "trim" },
        { erp_field: "an_listino", crm_field: "erp_price_list_code", transform_rule: "trim" },
        { erp_field: "an_fido", crm_field: "credit_limit", transform_rule: "decimal" },
        { erp_field: "an_scont1", crm_field: "discount1_percent", transform_rule: "decimal" },
        { erp_field: "an_scont2", crm_field: "discount2_percent", transform_rule: "decimal" },
        // Rappresentante legale
        { erp_field: "an_cognomerapp", crm_field: "representative1_name", transform_rule: "compose_name" },
        { erp_field: "an_nomerapp", crm_field: "representative1_first_name", transform_rule: "trim" },
        { erp_field: "an_codfisrapp", crm_field: "representative1_fiscal_code", transform_rule: "uppercase" },
        // Persona fisica
        { erp_field: "an_cognome", crm_field: "last_name", transform_rule: "trim" },
        { erp_field: "an_nome", crm_field: "first_name", transform_rule: "trim" },
        // Note
        { erp_field: "an_note", crm_field: "notes", transform_rule: "trim" },
        { erp_field: "an_note2", crm_field: "notes2", transform_rule: "trim" },
        // Classificazioni
        { erp_field: "an_codcla1", crm_field: "classification1", transform_rule: "trim" },
        { erp_field: "an_codcla2", crm_field: "classification2", transform_rule: "trim" },
        { erp_field: "an_codcla3", crm_field: "classification3", transform_rule: "trim" },
        { erp_field: "an_codcla4", crm_field: "classification4", transform_rule: "trim" },
        { erp_field: "an_codcla5", crm_field: "classification5", transform_rule: "trim" },
        // Dati aziendali
        { erp_field: "an_codatec", crm_field: "ateco_code", transform_rule: "trim" },
        { erp_field: "an_numdip", crm_field: "employee_count", transform_rule: "integer" },
        { erp_field: "an_datacost", crm_field: "foundation_date", transform_rule: "date" },
        { erp_field: "an_dtiniatt", crm_field: "activity_start_date", transform_rule: "date" },
        { erp_field: "an_dtcessaz", crm_field: "cessation_date", transform_rule: "date" },
        // Privacy e rating
        { erp_field: "an_privacy", crm_field: "privacy_consent", transform_rule: "trim" },
        { erp_field: "an_rating", crm_field: "rating", transform_rule: "trim" },
        // Stato
        { erp_field: "an_blocco", crm_field: "block_type", transform_rule: "map_block" },
        { erp_field: "an_status", crm_field: "status", transform_rule: "map_status" },
        // REA e Capitale Sociale
        { erp_field: "an_numrea", crm_field: "rea_number", transform_rule: "trim" },
        { erp_field: "an_provrea", crm_field: "rea_province", transform_rule: "trim" },
        { erp_field: "an_dtrea", crm_field: "rea_date", transform_rule: "date" },
        { erp_field: "an_capsoc", crm_field: "share_capital_approved", transform_rule: "decimal" },
        // Sconti aggiuntivi e provvigioni
        { erp_field: "an_scont3", crm_field: "discount3_percent", transform_rule: "decimal" },
        { erp_field: "an_scont4", crm_field: "discount4_percent", transform_rule: "decimal" },
        { erp_field: "an_provvag", crm_field: "agent_commission_percent", transform_rule: "decimal" },
        // Codici contabili/IVA
        { erp_field: "an_codiva", crm_field: "erp_vat_code", transform_rule: "trim" },
        { erp_field: "an_contrpart", crm_field: "erp_accounting_code", transform_rule: "trim" },
        { erp_field: "an_codese", crm_field: "erp_vat_exemption_code", transform_rule: "trim" },
        // Condizioni di trasporto
        { erp_field: "an_trasporto", crm_field: "erp_transport_code", transform_rule: "trim" },
        { erp_field: "an_porto", crm_field: "erp_port_code", transform_rule: "trim" },
        { erp_field: "an_aspetto", crm_field: "erp_shipping_code", transform_rule: "trim" },
      ];

      const rows = defaultMappings.map((m) => ({
        ...m,
        company_id: currentCompany.id,
        erp_table: "anagra",
        is_active: true,
        sync_direction: "bidirectional",
      }));

      const { error } = await supabase.from("erp_field_mapping").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["erp_field_mappings"] });
      toast.success("Mappatura campi inizializzata");
    },
    onError: (e) => {
      toast.error("Errore: " + e.message);
    },
  });
};
