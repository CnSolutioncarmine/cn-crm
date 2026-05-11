import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface IncomeStatementEntry {
  id: string;
  company_id: string | null;
  year: number;
  month: number;
  category: "revenue" | "variable_cost" | "fixed_cost" | "depreciation";
  subcategory: string;
  description: string | null;
  amount: number;
  is_budget: boolean | null;
  created_at: string | null;
  updated_at: string | null;
}

export type IncomeStatementEntryInput = Omit<IncomeStatementEntry, "id" | "created_at" | "updated_at">;

// Category configurations matching the Excel structure - COMPLETE VERSION
export const INCOME_CATEGORIES = {
  revenue: {
    label: "Fatturato",
    subcategories: [
      { value: "noleggio_operativo", label: "Noleggio Operativo" },
      { value: "noleggio_operativo_copie", label: "Noleggio Operativo Copie" },
      { value: "noleggio_diretto", label: "Noleggio Diretto" },
      { value: "noleggio_diretto_copie", label: "Noleggio Diretto Copie" },
      { value: "vendita_servizi", label: "Vendita Servizi" },
      { value: "vendita_prodotti", label: "Vendita Prodotti" },
      { value: "provvigioni", label: "Provvigioni (Prv)" },
      { value: "altri_ricavi", label: "Altri Ricavi" },
    ],
  },
  variable_cost: {
    label: "Costi Variabili",
    subcategories: [
      { value: "toner", label: "Toner" },
      { value: "informatica", label: "Informatica" },
      { value: "ricambi", label: "Ricambi" },
      { value: "multifunzioni_toshiba", label: "Multifunzioni Toshiba" },
      { value: "multifunzioni_epson", label: "Multifunzioni Epson" },
      { value: "multifunzioni_brother", label: "Multifunzioni Brother" },
      { value: "multifunzioni_canon", label: "Multifunzioni Canon" },
      { value: "multifunzioni_usate", label: "Multifunzioni Usate" },
      { value: "arredamento", label: "Arredamento" },
      { value: "cancelleria", label: "Cancelleria" },
      { value: "interventi_tecnici_tcs", label: "Interventi Tecnici TCS" },
      { value: "leasing", label: "Leasing" },
      { value: "costo_copie", label: "Costo Copie" },
      { value: "costo_prodotti", label: "Costo Prodotti" },
      { value: "costo_servizi", label: "Costo Servizi" },
    ],
  },
  fixed_cost: {
    label: "Costi Fissi",
    subcategories: [
      { value: "affitto", label: "Affitto" },
      { value: "carburante", label: "Carburante" },
      { value: "noleggio_autocarro", label: "Noleggio Autocarro" },
      { value: "commercialista", label: "Commercialista" },
      { value: "consulente_lavoro", label: "Consulente del Lavoro" },
      { value: "stipendi_a", label: "Stipendi A (Amministrazione)" },
      { value: "stipendi_b", label: "Stipendi B (Tecnici)" },
      { value: "stipendi_c", label: "Stipendi C (Commerciali)" },
      { value: "inps", label: "INPS" },
      { value: "locazioni_reali", label: "Locazioni Reali (Zonzini/BNP)" },
      { value: "telepass", label: "Telepass" },
      { value: "autostrade", label: "Autostrade" },
      { value: "utenze", label: "Utenze (Luce/Gas/Telefono)" },
      { value: "condominio", label: "Condominio" },
      { value: "consulenza_legale", label: "Consulenza Legale" },
      { value: "pulizie", label: "Pulizie" },
      { value: "business_coaching", label: "Business Coaching" },
      { value: "tecnici_esterni", label: "Tecnici Esterni" },
      { value: "marketing", label: "Marketing" },
      { value: "software", label: "Software (MyWay/Business/MPS Monitor)" },
      { value: "assicurazioni", label: "Assicurazioni" },
      { value: "formazione", label: "Formazione" },
      { value: "altri_costi_fissi", label: "Altri Costi Fissi" },
    ],
  },
  depreciation: {
    label: "Ammortamenti e Rateizzi",
    subcategories: [
      { value: "rateizzi", label: "Rateizzi (Vari)" },
      { value: "iva", label: "IVA" },
      { value: "rottamazione", label: "Rottamazione" },
      { value: "finanziamento", label: "Finanziamento" },
      { value: "locazioni_finanziamento", label: "Locazioni per Finanziamento" },
      { value: "tfr", label: "TFR" },
      { value: "ammortamento_beni", label: "Ammortamento Beni" },
      { value: "ammortamento_software", label: "Ammortamento Software" },
    ],
  },
};

export const MONTHS = [
  "Gen", "Feb", "Mar", "Apr", "Mag", "Giu",
  "Lug", "Ago", "Set", "Ott", "Nov", "Dic"
];

export function useIncomeStatementEntries(year: number, isBudget: boolean = false) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["income-statement", currentCompany?.id, year, isBudget],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("income_statement_entries")
        .select("*")
        .eq("company_id", currentCompany.id)
        .eq("year", year)
        .eq("is_budget", isBudget)
        .order("category")
        .order("subcategory")
        .order("month");

      if (error) throw error;
      return data as IncomeStatementEntry[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateIncomeStatementEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (entry: Omit<IncomeStatementEntryInput, "company_id">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data, error } = await supabase
        .from("income_statement_entries")
        .insert({ ...entry, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["income-statement"] });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateIncomeStatementEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<IncomeStatementEntry> & { id: string }) => {
      const { error } = await supabase
        .from("income_statement_entries")
        .update(data)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["income-statement"] });
    },
    onError: (error) => {
      console.error("Update error:", error);
    },
  });
}

export function useDeleteIncomeStatementEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("income_statement_entries")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["income-statement"] });
      toast({ title: "Voce eliminata" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useBulkUpsertIncomeStatement() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (entries: Omit<IncomeStatementEntryInput, "company_id">[]) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const entriesWithCompany = entries.map(e => ({
        ...e,
        company_id: currentCompany.id,
      }));

      const { error } = await supabase
        .from("income_statement_entries")
        .upsert(entriesWithCompany, {
          onConflict: "company_id,year,month,category,subcategory,is_budget",
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["income-statement"] });
      toast({ title: "Dati importati", description: "Il conto economico è stato aggiornato." });
    },
    onError: (error) => {
      toast({
        title: "Errore import",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Calculate aggregates from entries
export function useIncomeStatementAggregates(year: number, isBudget: boolean = false) {
  const { data: entries, isLoading } = useIncomeStatementEntries(year, isBudget);

  const aggregates = {
    revenue: Array(12).fill(0),
    variableCosts: Array(12).fill(0),
    mdc: Array(12).fill(0), // Margine di Contribuzione
    fixedCosts: Array(12).fill(0),
    depreciation: Array(12).fill(0),
    ebitda: Array(12).fill(0),
    totalRevenue: 0,
    totalVariableCosts: 0,
    totalMDC: 0,
    totalFixedCosts: 0,
    totalDepreciation: 0,
    totalEBITDA: 0,
  };

  if (entries) {
    entries.forEach((entry) => {
      const monthIdx = entry.month - 1;
      const amount = Number(entry.amount) || 0;

      switch (entry.category) {
        case "revenue":
          aggregates.revenue[monthIdx] += amount;
          break;
        case "variable_cost":
          aggregates.variableCosts[monthIdx] += amount;
          break;
        case "fixed_cost":
          aggregates.fixedCosts[monthIdx] += amount;
          break;
        case "depreciation":
          aggregates.depreciation[monthIdx] += amount;
          break;
      }
    });

    // Calculate MDC and EBITDA per month
    for (let i = 0; i < 12; i++) {
      aggregates.mdc[i] = aggregates.revenue[i] - aggregates.variableCosts[i];
      aggregates.ebitda[i] = aggregates.mdc[i] - aggregates.fixedCosts[i];
    }

    // Totals
    aggregates.totalRevenue = aggregates.revenue.reduce((a, b) => a + b, 0);
    aggregates.totalVariableCosts = aggregates.variableCosts.reduce((a, b) => a + b, 0);
    aggregates.totalMDC = aggregates.mdc.reduce((a, b) => a + b, 0);
    aggregates.totalFixedCosts = aggregates.fixedCosts.reduce((a, b) => a + b, 0);
    aggregates.totalDepreciation = aggregates.depreciation.reduce((a, b) => a + b, 0);
    aggregates.totalEBITDA = aggregates.ebitda.reduce((a, b) => a + b, 0);
  }

  return { aggregates, isLoading };
}
