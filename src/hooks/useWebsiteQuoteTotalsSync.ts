import { supabase } from "@/integrations/supabase/client";
import { calculateQuoteTotals, WebsiteQuoteItem } from "./useWebsiteQuoteItems";

/**
 * Sincronizza i totali calcolati dalle voci con i campi price e annual_fee del preventivo
 */
export async function syncQuoteTotals(quoteId: string): Promise<void> {
  // Recupera tutte le voci del preventivo
  const { data: items, error: fetchError } = await supabase
    .from('website_quote_items')
    .select('*')
    .eq('quote_id', quoteId);

  if (fetchError) {
    console.error('Error fetching items for sync:', fetchError);
    return;
  }

  const totals = calculateQuoteTotals((items || []) as WebsiteQuoteItem[]);
  
  // Aggiorna il preventivo con i totali calcolati
  // price = totale una tantum
  // annual_fee = totale ricorrente annuale (mensile * 12 + annuale)
  const { error: updateError } = await supabase
    .from('website_quotes')
    .update({
      price: totals.oneTimeTotal,
      annual_fee: totals.totalRecurringAnnual,
    })
    .eq('id', quoteId);

  if (updateError) {
    console.error('Error syncing quote totals:', updateError);
  }
}
