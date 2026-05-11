import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface OpportunityQuote {
  id: string;
  opportunity_id: string;
  quote_type: 'rental' | 'sales';
  rental_quote_id: string | null;
  sales_quote_id: string | null;
  created_at: string;
}

export interface OpportunityQuoteWithDetails extends OpportunityQuote {
  rental_quotes?: {
    id: string;
    quote_number: string;
    client_name: string;
    monthly_fee: number;
    status: string;
    created_at: string;
  } | null;
  sales_quotes?: {
    id: string;
    quote_number: string;
    client_name: string;
    final_price: number;
    status: string;
    created_at: string;
  } | null;
}

export function useOpportunityQuotes(opportunityId: string | null) {
  return useQuery({
    queryKey: ['opportunity-quotes', opportunityId],
    queryFn: async () => {
      if (!opportunityId) return [];

      const { data, error } = await supabase
        .from('opportunity_quotes' as any)
        .select(`
          *,
          rental_quotes(id, quote_number, client_name, monthly_fee, status, created_at),
          sales_quotes(id, quote_number, client_name, final_price, status, created_at)
        `)
        .eq('opportunity_id', opportunityId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data as unknown as OpportunityQuoteWithDetails[]) || [];
    },
    enabled: !!opportunityId,
  });
}

export function useLinkQuoteToOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      opportunityId, 
      quoteId, 
      quoteType 
    }: { 
      opportunityId: string; 
      quoteId: string; 
      quoteType: 'rental' | 'sales';
    }) => {
      const insertData: {
        opportunity_id: string;
        quote_type: 'rental' | 'sales';
        rental_quote_id?: string;
        sales_quote_id?: string;
      } = {
        opportunity_id: opportunityId,
        quote_type: quoteType,
      };

      if (quoteType === 'rental') {
        insertData.rental_quote_id = quoteId;
      } else {
        insertData.sales_quote_id = quoteId;
      }

      const { data, error } = await supabase
        .from('opportunity_quotes' as any)
        .insert(insertData)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-quotes'] });
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      toast.success('Preventivo collegato con successo');
    },
    onError: (error) => {
      toast.error('Errore nel collegamento del preventivo');
      console.error(error);
    },
  });
}

export function useUnlinkQuoteFromOpportunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (linkId: string) => {
      const { error } = await supabase
        .from('opportunity_quotes' as any)
        .delete()
        .eq('id', linkId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunity-quotes'] });
      queryClient.invalidateQueries({ queryKey: ['opportunities'] });
      toast.success('Preventivo scollegato');
    },
    onError: (error) => {
      toast.error('Errore nello scollegamento');
      console.error(error);
    },
  });
}
