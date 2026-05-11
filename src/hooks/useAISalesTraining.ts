import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type SalesTrainingType = 'upsell' | 'crosssell' | 'offer' | 'product_pitch' | 'price_objection' | 'bundle' | 'coupon' | 'gift' | 'flash_offer';

export interface ProductSuggestion {
  sku?: string;
  category?: string;
  brand?: string;
  name?: string;
  discount_percent?: number;
}

export interface PricingRule {
  type?: 'percentage' | 'fixed' | 'bundle';
  value?: number;
  min_quantity?: number;
  max_uses?: number;
}

export interface AISalesTraining {
  id: string;
  company_id: string | null;
  name: string;
  description: string | null;
  training_type: SalesTrainingType;
  trigger_keywords: string[];
  trigger_context: string | null;
  response_template: string;
  products_to_suggest: ProductSuggestion[];
  pricing_rules: PricingRule;
  applies_to_categories: string[];
  applies_to_brands: string[];
  applies_to_client_tiers: string[];
  min_cart_value: number;
  is_active: boolean;
  priority: number;
  times_used: number;
  conversion_count: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
}

export interface CreateSalesTrainingInput {
  name: string;
  description?: string;
  training_type: SalesTrainingType;
  trigger_keywords?: string[];
  trigger_context?: string;
  response_template: string;
  products_to_suggest?: ProductSuggestion[];
  pricing_rules?: PricingRule;
  applies_to_categories?: string[];
  applies_to_brands?: string[];
  applies_to_client_tiers?: string[];
  min_cart_value?: number;
  is_active?: boolean;
  priority?: number;
}

export const TRAINING_TYPES: { value: SalesTrainingType; label: string; icon: string; description: string }[] = [
  { value: 'upsell', label: 'Upselling', icon: '🎯', description: 'Proponi versioni premium o quantità maggiori' },
  { value: 'crosssell', label: 'Cross-selling', icon: '🔗', description: 'Suggerisci prodotti complementari' },
  { value: 'offer', label: 'Offerta', icon: '🎁', description: 'Promozioni e sconti temporanei' },
  { value: 'product_pitch', label: 'Pitch Prodotto', icon: '📣', description: 'Presentazione proattiva di prodotti' },
  { value: 'price_objection', label: 'Obiezione Prezzo', icon: '💬', description: 'Gestione obiezioni sul prezzo' },
  { value: 'bundle', label: 'Bundle', icon: '📦', description: 'Pacchetti di prodotti con sconto' },
  { value: 'coupon', label: 'Coupon', icon: '🏷️', description: 'Proponi codici sconto ai clienti' },
  { value: 'gift', label: 'Omaggio', icon: '🎀', description: 'Offri omaggi e bonus fedeltà' },
  { value: 'flash_offer', label: 'Offerta Lampo', icon: '⚡', description: 'Promozioni a tempo limitato' },
];

export const SAMPLE_PHRASES: Record<SalesTrainingType, string[]> = {
  upsell: [
    "Hai considerato la versione XL? Costa solo il 20% in più ma dura il doppio!",
    "Per ordini di {quantità} o più, applico uno sconto del {sconto}%.",
    "La versione premium include anche {benefici} allo stesso prezzo!",
  ],
  crosssell: [
    "I clienti che acquistano {prodotto} spesso prendono anche {suggerimento}.",
    "Per completare il tuo ordine, ti consiglio {prodotto} - è perfetto insieme a quello che hai scelto.",
    "Vuoi aggiungere {prodotto}? È in offerta questa settimana!",
  ],
  offer: [
    "Solo per questa settimana: {sconto}% di sconto su {categoria}!",
    "Offerta esclusiva per te: {descrizione_offerta}.",
    "Approfitta della promozione: acquista 2 e il terzo è gratis!",
  ],
  product_pitch: [
    "Ti presento {prodotto}: {benefici_principali}.",
    "Novità in catalogo: {prodotto} - perfetto per {uso}.",
    "Hai visto il nostro {prodotto}? È il più venduto della categoria!",
  ],
  price_objection: [
    "Capisco la tua esigenza di risparmio. Posso offrirti {alternativa} a un prezzo più contenuto.",
    "Se acquisti {quantità} pezzi, posso applicare uno sconto del {sconto}%.",
    "Considera che questo prodotto ha una durata maggiore, quindi il costo per utilizzo è inferiore.",
  ],
  bundle: [
    "Acquistando {prodotti} insieme risparmi il {sconto}%!",
    "Ti propongo il Kit {nome_kit}: include {contenuto} a soli {prezzo}€.",
    "Bundle convenienza: {descrizione} con uno sconto di {risparmio}€!",
  ],
  coupon: [
    "Ho un codice sconto per te! Usa {codice} per ottenere {sconto}% sul tuo ordine.",
    "Approfitta del coupon {codice}: {descrizione}. Valido fino a {scadenza}!",
    "Per ringraziarti della fiducia, ecco il codice {codice} con {sconto}% di sconto!",
  ],
  gift: [
    "Per te un omaggio speciale: {omaggio} incluso nel tuo ordine!",
    "Come cliente fedele, ti regalo {omaggio} se completi l'ordine oggi.",
    "Ordina ora e ricevi in omaggio {omaggio}. È il nostro modo di ringraziarti!",
  ],
  flash_offer: [
    "⚡ OFFERTA LAMPO: solo per le prossime {ore} ore, {sconto}% su {categoria}!",
    "⏰ Scade tra poco! {prodotto} a soli {prezzo}€ invece di {prezzo_originale}€.",
    "🔥 Solo oggi: {descrizione}. Non lasciarti sfuggire questa occasione!",
  ],
};

// Helper to transform DB row to typed object
function transformDbRowToTraining(row: any): AISalesTraining {
  return {
    ...row,
    products_to_suggest: Array.isArray(row.products_to_suggest) ? row.products_to_suggest : [],
    pricing_rules: typeof row.pricing_rules === 'object' && row.pricing_rules !== null ? row.pricing_rules : {},
    trigger_keywords: row.trigger_keywords || [],
    applies_to_categories: row.applies_to_categories || [],
    applies_to_brands: row.applies_to_brands || [],
    applies_to_client_tiers: row.applies_to_client_tiers || [],
  };
}

export function useAISalesTrainings(filters?: { type?: SalesTrainingType; isActive?: boolean }) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ai-sales-training", currentCompany?.id, filters],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from("ai_sales_training")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false });

      if (filters?.type) {
        // Cast needed as DB enum may not include new types yet
        query = query.eq("training_type", filters.type as any);
      }
      if (filters?.isActive !== undefined) {
        query = query.eq("is_active", filters.isActive);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []).map(transformDbRowToTraining);
    },
    enabled: !!currentCompany?.id,
  });
}

export function useAISalesTrainingStats() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["ai-sales-training-stats", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return null;

      const { data, error } = await supabase
        .from("ai_sales_training")
        .select("is_active, times_used, conversion_count, training_type")
        .eq("company_id", currentCompany.id);

      if (error) throw error;

      const stats = {
        total: data?.length || 0,
        active: data?.filter(s => s.is_active).length || 0,
        totalUses: data?.reduce((sum, s) => sum + (s.times_used || 0), 0) || 0,
        totalConversions: data?.reduce((sum, s) => sum + (s.conversion_count || 0), 0) || 0,
        byType: {} as Record<SalesTrainingType, number>,
      };

      TRAINING_TYPES.forEach(t => {
        stats.byType[t.value] = data?.filter(s => s.training_type === t.value).length || 0;
      });

      return stats;
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCreateSalesTraining() {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: CreateSalesTrainingInput) => {
      if (!currentCompany?.id) throw new Error("Company not found");

      const { data: userData } = await supabase.auth.getUser();

      const insertData = {
        name: input.name,
        description: input.description,
        training_type: input.training_type,
        trigger_keywords: input.trigger_keywords || [],
        trigger_context: input.trigger_context,
        response_template: input.response_template,
        products_to_suggest: input.products_to_suggest || [],
        pricing_rules: input.pricing_rules || {},
        applies_to_categories: input.applies_to_categories || [],
        applies_to_brands: input.applies_to_brands || [],
        applies_to_client_tiers: input.applies_to_client_tiers || [],
        min_cart_value: input.min_cart_value || 0,
        is_active: input.is_active ?? true,
        priority: input.priority || 0,
        company_id: currentCompany.id,
        created_by: userData.user?.id,
      };

      const { data, error } = await supabase
        .from("ai_sales_training")
        .insert(insertData as any)
        .select()
        .single();

      if (error) throw error;
      return transformDbRowToTraining(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      toast.success("Strategia di vendita creata con successo");
    },
    onError: (error) => {
      toast.error("Errore nella creazione: " + error.message);
    },
  });
}

export function useUpdateSalesTraining() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...input }: Partial<CreateSalesTrainingInput> & { id: string }) => {
      const updateData: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      // Only include provided fields
      if (input.name !== undefined) updateData.name = input.name;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.training_type !== undefined) updateData.training_type = input.training_type;
      if (input.trigger_keywords !== undefined) updateData.trigger_keywords = input.trigger_keywords;
      if (input.trigger_context !== undefined) updateData.trigger_context = input.trigger_context;
      if (input.response_template !== undefined) updateData.response_template = input.response_template;
      if (input.products_to_suggest !== undefined) updateData.products_to_suggest = input.products_to_suggest;
      if (input.pricing_rules !== undefined) updateData.pricing_rules = input.pricing_rules;
      if (input.applies_to_categories !== undefined) updateData.applies_to_categories = input.applies_to_categories;
      if (input.applies_to_brands !== undefined) updateData.applies_to_brands = input.applies_to_brands;
      if (input.applies_to_client_tiers !== undefined) updateData.applies_to_client_tiers = input.applies_to_client_tiers;
      if (input.min_cart_value !== undefined) updateData.min_cart_value = input.min_cart_value;
      if (input.is_active !== undefined) updateData.is_active = input.is_active;
      if (input.priority !== undefined) updateData.priority = input.priority;

      const { data, error } = await supabase
        .from("ai_sales_training")
        .update(updateData)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return transformDbRowToTraining(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      toast.success("Strategia aggiornata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'aggiornamento: " + error.message);
    },
  });
}

export function useDeleteSalesTraining() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("ai_sales_training")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      toast.success("Strategia eliminata con successo");
    },
    onError: (error) => {
      toast.error("Errore nell'eliminazione: " + error.message);
    },
  });
}

export function useToggleSalesTraining() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { data, error } = await supabase
        .from("ai_sales_training")
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return transformDbRowToTraining(data);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
      toast.success(data.is_active ? "Strategia attivata" : "Strategia disattivata");
    },
    onError: (error) => {
      toast.error("Errore: " + error.message);
    },
  });
}

export function useIncrementSalesTrainingUsage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, converted }: { id: string; converted: boolean }) => {
      // Fetch current values
      const { data: current } = await supabase
        .from("ai_sales_training")
        .select("times_used, conversion_count")
        .eq("id", id)
        .single();

      const { error } = await supabase
        .from("ai_sales_training")
        .update({
          times_used: (current?.times_used || 0) + 1,
          conversion_count: converted ? (current?.conversion_count || 0) + 1 : current?.conversion_count,
        })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-sales-training"] });
    },
  });
}
