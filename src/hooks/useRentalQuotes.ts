import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";

export type QuoteStatus = "bozza" | "inviato" | "accettato" | "rifiutato";
export type MachineType = "mono" | "colore" | "mfp";
export type MachineCondition = "nuovo" | "ricondizionato";
export type AssistanceType = "full" | "partial";
export type SlaType = "8h" | "24h" | "48h";
export type PeriodicityType = "mensile" | "trimestrale" | "semestrale" | "annuale" | "biennale" | "quinquennale";

export interface RentalQuote {
  id: string;
  company_id: string | null;
  quote_number: string;
  client_id: string | null;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  client_address: string | null;
  brand: string;
  model: string;
  machine_type: MachineType;
  machine_condition: MachineCondition;
  machine_value: number | null;
  duration_months: number;
  monthly_fee: number;
  copy_cost_bw: number;
  copy_cost_color: number | null;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  soglia_assoluta_mono: number | null;
  soglia_assoluta_colore: number | null;
  periodicita_copie: PeriodicityType | null;
  periodicita_canone: PeriodicityType | null;
  assistance_included: boolean | null;
  assistance_type: AssistanceType | null;
  toner_included: boolean | null;
  sla: SlaType | null;
  installation_included: boolean | null;
  old_machine_pickup: boolean | null;
  early_termination_penalty: number | null;
  notes: string | null;
  status: QuoteStatus;
  valid_days: number | null;
  valid_until: string | null;
  // New fields
  contatore_unico: boolean | null;
  eccedenza_bw: number | null;
  eccedenza_colore: number | null;
  eccedenza_scansioni: number | null;
  conguaglio_copie_bw: string | null;
  conguaglio_copie_colore: string | null;
  conguaglio_eccedenze: string | null;
  soglia_bw: number | null;
  soglia_colore: number | null;
  omaggi: string | null;
  sede_operativa_via: string | null;
  sede_operativa_nr: string | null;
  sede_operativa_cap: string | null;
  sede_operativa_citta: string | null;
  sede_operativa_prov: string | null;
  iban: string | null;
  note_installazione: string | null;
  agent_id: string | null;
  documenti_necessari: string | null;
  canone_cumulativo: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRentalQuoteData {
  client_id?: string;
  client_name: string;
  client_email?: string;
  client_phone?: string;
  client_address?: string;
  brand: string;
  model: string;
  machine_type?: MachineType;
  machine_condition?: MachineCondition;
  machine_value?: number;
  duration_months?: number;
  monthly_fee: number;
  copy_cost_bw: number;
  copy_cost_color?: number;
  included_copies_bw?: number;
  included_copies_color?: number;
  soglia_assoluta_mono?: number;
  soglia_assoluta_colore?: number;
  periodicita_copie?: PeriodicityType;
  periodicita_canone?: PeriodicityType;
  assistance_included?: boolean;
  assistance_type?: AssistanceType;
  toner_included?: boolean;
  sla?: SlaType;
  installation_included?: boolean;
  old_machine_pickup?: boolean;
  early_termination_penalty?: number;
  notes?: string;
  status?: QuoteStatus;
  valid_days?: number;
  // New fields
  contatore_unico?: boolean;
  eccedenza_bw?: number;
  eccedenza_colore?: number;
  eccedenza_scansioni?: number;
  conguaglio_copie_bw?: string;
  conguaglio_copie_colore?: string;
  conguaglio_eccedenze?: string;
  soglia_bw?: number;
  soglia_colore?: number;
  omaggi?: string;
  sede_operativa_via?: string;
  sede_operativa_nr?: string;
  sede_operativa_cap?: string;
  sede_operativa_citta?: string;
  sede_operativa_prov?: string;
  iban?: string;
  note_installazione?: string;
  agent_id?: string;
  documenti_necessari?: string;
  canone_cumulativo?: boolean;
}

export const useRentalQuotes = () => {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["rental_quotes", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];
      
      const { data, error } = await supabase
        .from("rental_quotes")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as RentalQuote[];
    },
    enabled: !!currentCompany?.id,
  });
};

export const useCreateRentalQuote = () => {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (quoteData: CreateRentalQuoteData) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");
      
      const insertData = {
        ...quoteData,
        company_id: currentCompany.id,
        quote_number: `PRV-TEMP-${Date.now()}`,
      };
      
      const { data, error } = await supabase
        .from("rental_quotes")
        .insert([insertData])
        .select()
        .single();

      if (error) throw error;
      return data as RentalQuote;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rental_quotes"] });
      toast.success("Preventivo creato con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione del preventivo");
      console.error(error);
    },
  });
};

export const useUpdateRentalQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...quoteData }: Partial<RentalQuote> & { id: string }) => {
      const { data, error } = await supabase
        .from("rental_quotes")
        .update(quoteData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as RentalQuote;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rental_quotes"] });
      toast.success("Preventivo aggiornato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento del preventivo");
      console.error(error);
    },
  });
};

export const useDeleteRentalQuote = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rental_quotes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rental_quotes"] });
      toast.success("Preventivo eliminato con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione del preventivo");
      console.error(error);
    },
  });
};

export const useUpdateRentalQuoteStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: QuoteStatus }) => {
      const { data, error } = await supabase
        .from("rental_quotes")
        .update({ status })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as RentalQuote;
    },
    onSuccess: (_, { status }) => {
      queryClient.invalidateQueries({ queryKey: ["rental_quotes"] });
      const messages: Record<QuoteStatus, string> = {
        bozza: "Preventivo tornato in bozza",
        inviato: "Preventivo inviato al cliente",
        accettato: "Preventivo accettato!",
        rifiutato: "Preventivo rifiutato",
      };
      toast.success(messages[status]);
    },
    onError: (error) => {
      toast.error("Errore nel cambio stato");
      console.error(error);
    },
  });
};
