import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "@/hooks/use-toast";

export interface CommissionLine {
  id?: string;
  commission_id?: string;
  line_number: number;
  description: string;
  importo_rata: number;
  quantita: number;
  totale: number;
  nr_rate: number;
  frequenza_fatturazione: string;
  tipo?: string;
  selected_product_name?: string; // client-side only, not persisted
  copie_bw_incluse?: number;
  copie_colore_incluse?: number;
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  soglia_bw?: number;
  soglia_colore?: number;
  omaggi?: string;
  // New fields for model selection and conguaglio
  model_id?: string;
  conguaglio_copie_bw?: string;
  conguaglio_copie_colore?: string;
  conguaglio_eccedenze?: string;
  notes?: string;
  sconto?: number;
  garanzia?: string;
  purchase_price?: number;
  riscatto_finale?: boolean;
  importo_riscatto?: number;
  min_qty?: number;
  multiple_qty?: number;
  selling_unit?: string;
  manual_device_type?: string;
}

export interface SalesCommission {
  id?: string;
  commission_type?: string;
  company_id?: string;
  created_by?: string;
  commission_number?: string;
  status: string;
  agent_id?: string;
  client_id?: string;
  ragione_sociale?: string;
  tipo_soggetto?: string;
  partita_iva?: string;
  sede_legale_via?: string;
  sede_legale_nr?: string;
  sede_legale_cap?: string;
  sede_legale_citta?: string;
  sede_legale_prov?: string;
  telefono?: string;
  cellulare?: string;
  email?: string;
  pec?: string;
  codice_univoco?: string;
  codice_fiscale?: string;
  referente?: string;
  sede_operativa_via?: string;
  sede_operativa_nr?: string;
  sede_operativa_cap?: string;
  sede_operativa_citta?: string;
  sede_operativa_prov?: string;
  sedi_operative?: any[];
  iban?: string;
  presente_camerale?: boolean;
  copie_bw_incluse?: number;
  copie_colore_incluse?: number;
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  frequenza_conguaglio_eccedenze?: string;
  soglia_bw?: number;
  soglia_colore?: number;
  frequenza_conguaglio_soglia?: string;
  omaggi?: string;
  note_installazione?: string;
  termini_pagamento?: string;
  gdpr_consenso?: boolean | null;
  gdpr_codice_fiscale?: string;
  signature_data?: string;
  signer_name?: string;
  signed_at?: string;
  device_info?: string;
  ip_address?: string;
  luogo_firma?: string;
  created_at?: string;
  updated_at?: string;
  contatore_unico?: boolean;
  otp_verified?: boolean;
  otp_email?: string;
  document_hash?: string;
  referrer_id?: string;
  validita_offerta?: string;
  acconto?: number;
  condizioni_consegna?: string;
  riferimento_ordine?: string;
  lines?: CommissionLine[];
}

export function useSalesCommissions() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const currentCompanyId = currentCompany?.id;
  const isCommerciale = employee?.company_role === 'commerciale';

  const commissionsQuery = useQuery({
    queryKey: ["sales-commissions", currentCompanyId, isCommerciale ? employee?.id : "all"],
    queryFn: async () => {
      let query = supabase
        .from("sales_commissions")
        .select("*, sales_commission_lines(*), employees!sales_commissions_agent_id_fkey(id, first_name, last_name)")
        .eq("company_id", currentCompanyId!);

      if (isCommerciale && employee?.id) {
        query = query.eq("agent_id", employee.id);
      }

      const { data, error } = await query.order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentCompanyId,
  });

  const createCommission = useMutation({
    mutationFn: async (commission: SalesCommission) => {
      const { lines, conguaglio_copie_bw: _cb, conguaglio_copie_colore: _cc, conguaglio_eccedenze: _ce, model_id: _mi, ...commissionData } = commission as any;
      const user = (await supabase.auth.getUser()).data.user;
      
      const { data, error } = await supabase
        .from("sales_commissions")
        .insert({
          ...commissionData,
          company_id: currentCompanyId,
          created_by: user?.id,
          status: (commissionData.status || 'bozza') as "bozza" | "compilata" | "firmata" | "annullata",
        } as any)
        .select()
        .single();
      if (error) throw error;

      if (lines && lines.length > 0) {
        const { error: linesError } = await supabase
          .from("sales_commission_lines")
          .insert(lines.map(({ selected_product_name, id: _id, commission_id: _cid, ...l }) => ({ ...l, commission_id: data.id })));
        if (linesError) throw linesError;
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-commissions"] });
      toast({ title: "Commissione creata con successo" });
    },
    onError: (error: any) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });

  const updateCommission = useMutation({
    mutationFn: async ({ id, ...commission }: SalesCommission & { id: string }) => {
      const { lines, conguaglio_copie_bw: _cb, conguaglio_copie_colore: _cc, conguaglio_eccedenze: _ce, model_id: _mi, ...commissionData } = commission as any;
      
      const { data, error } = await supabase
        .from("sales_commissions")
        .update(commissionData as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;

      if (lines) {
        await supabase.from("sales_commission_lines").delete().eq("commission_id", id);
        if (lines.length > 0) {
          const { error: linesError } = await supabase
            .from("sales_commission_lines")
            .insert(lines.map(({ selected_product_name, id: _id, commission_id: _cid, ...l }) => ({ ...l, commission_id: id })));
          if (linesError) throw linesError;
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-commissions"] });
      toast({ title: "Commissione aggiornata" });
    },
    onError: (error: any) => {
      console.error('[UPDATE-COMMISSION-ERROR]', error);
      toast({ title: "Errore", description: error.message || JSON.stringify(error), variant: "destructive" });
    },
  });

  const deleteCommission = useMutation({
    mutationFn: async (id: string) => {
      // Delete lines first
      await supabase.from("sales_commission_lines").delete().eq("commission_id", id);
      const { error } = await supabase.from("sales_commissions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-commissions"] });
      toast({ title: "Commissione eliminata" });
    },
    onError: (error: any) => {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    },
  });

  return {
    commissions: commissionsQuery.data || [],
    isLoading: commissionsQuery.isLoading,
    createCommission,
    updateCommission,
    deleteCommission,
  };
}
