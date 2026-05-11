import { useState, useCallback, useMemo, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { QuickReply } from '@/components/ecommerce/storefront/QuickRepliesPanel';
import { ActiveOffer } from '@/components/ecommerce/storefront/OffersBanner';
import { UpsellProduct } from '@/components/ecommerce/storefront/UpsellCrossSellCard';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface UseSalesAISuggestionsOptions {
  companyId: string;
  clientId?: string;
  priceListId?: string;
  messages: Message[];
  cartItems?: Array<{ productId: string; sku: string; category?: string }>;
}

interface SalesAISuggestionsState {
  quickReplies: QuickReply[];
  offers: ActiveOffer[];
  upsellProducts: UpsellProduct[];
  crossSellProducts: UpsellProduct[];
  bundleProducts: UpsellProduct[];
  bundlePrice?: number;
  bundleSavings?: number;
  isLoading: boolean;
}

// Default quick suggestions based on conversation state
const getDefaultQuickReplies = (messageCount: number, lastMessage?: string): QuickReply[] => {
  if (messageCount <= 1) {
    // Initial suggestions
    return [
      { id: '1', label: '🖨️ Toner e Cartucce', value: 'Cerco toner o cartucce per la mia stampante', icon: 'package', category: 'suggestion' },
      { id: '2', label: '📄 Carta e Cancelleria', value: 'Mi servono carta e articoli per ufficio', icon: 'package', category: 'suggestion' },
      { id: '3', label: '💻 Accessori IT', value: 'Cerco accessori per computer e informatica', icon: 'package', category: 'suggestion' },
      { id: '4', label: '🎁 Offerte Attive', value: 'Quali sono le promozioni attive al momento?', icon: 'gift', badge: 'Hot', badgeVariant: 'destructive', category: 'offer' },
    ];
  }

  // Context-aware suggestions based on conversation
  const suggestions: QuickReply[] = [];

  if (lastMessage?.toLowerCase().includes('toner') || lastMessage?.toLowerCase().includes('cartucce')) {
    suggestions.push(
      { id: 'comp1', label: 'Carta compatibile', value: 'Quale carta è compatibile con questa stampante?', icon: 'package', category: 'suggestion' },
      { id: 'comp2', label: 'Kit manutenzione', value: 'Avete kit di manutenzione per questa stampante?', icon: 'package', category: 'suggestion' },
    );
  }

  if (lastMessage?.toLowerCase().includes('prezzo') || lastMessage?.toLowerCase().includes('costa')) {
    suggestions.push(
      { id: 'qty', label: '📦 Sconti quantità', value: 'Ci sono sconti per acquisti in quantità?', icon: 'trending', category: 'suggestion' },
      { id: 'alt', label: '🔄 Alternative', value: 'Ci sono alternative più economiche?', icon: 'package', category: 'suggestion' },
    );
  }

  // Always add some default actions
  suggestions.push(
    { id: 'order', label: '📋 Vedi ordini', value: 'Vorrei vedere i miei ordini recenti', icon: 'bag', category: 'action' },
    { id: 'help', label: '👤 Parla con operatore', value: 'Vorrei parlare con un operatore', icon: 'sparkles', category: 'action' },
  );

  return suggestions.slice(0, 6);
};

// Generate contextual offers
const getActiveOffers = (): ActiveOffer[] => {
  const now = new Date();
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  return [
    {
      id: 'flash1',
      title: 'Flash Sale Toner',
      description: 'Sconto del 20% su tutti i toner originali',
      discount: 20,
      type: 'flash',
      validUntil: endOfDay,
      code: 'TONER20',
    },
    {
      id: 'bundle1',
      title: 'Bundle Ufficio',
      description: 'Carta + Toner = -15% sul totale',
      discount: 15,
      type: 'bundle',
    },
    {
      id: 'gift1',
      title: 'Omaggio Fedeltà',
      description: 'Penna USB 16GB omaggio su ordini > €100',
      type: 'gift',
    },
  ];
};

export function useSalesAISuggestions({
  companyId,
  clientId,
  priceListId,
  messages,
  cartItems = [],
}: UseSalesAISuggestionsOptions) {
  const [state, setState] = useState<SalesAISuggestionsState>({
    quickReplies: [],
    offers: [],
    upsellProducts: [],
    crossSellProducts: [],
    bundleProducts: [],
    isLoading: false,
  });

  // Get quick replies based on conversation context
  const quickReplies = useMemo(() => {
    const lastUserMessage = messages.filter(m => m.role === 'user').pop()?.content;
    return getDefaultQuickReplies(messages.length, lastUserMessage);
  }, [messages]);

  // Get active offers
  const offers = useMemo(() => getActiveOffers(), []);

  // Fetch upsell/cross-sell recommendations
  const fetchRecommendations = useCallback(async () => {
    if (!companyId || cartItems.length === 0) {
      setState(prev => ({
        ...prev,
        upsellProducts: [],
        crossSellProducts: [],
        bundleProducts: [],
      }));
      return;
    }

    setState(prev => ({ ...prev, isLoading: true }));

    try {
      const response = await supabase.functions.invoke('ecommerce-sales-ai', {
        body: {
          action: 'get_recommendations',
          companyId,
          clientId,
          priceListId,
          cartItems,
        },
      });

      if (response.data) {
        setState(prev => ({
          ...prev,
          upsellProducts: response.data.upsell || [],
          crossSellProducts: response.data.crossSell || [],
          bundleProducts: response.data.bundle || [],
          bundlePrice: response.data.bundlePrice,
          bundleSavings: response.data.bundleSavings,
          isLoading: false,
        }));
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [companyId, clientId, priceListId, cartItems]);

  // Fetch recommendations when cart changes
  useEffect(() => {
    if (cartItems.length > 0) {
      fetchRecommendations();
    }
  }, [fetchRecommendations, cartItems.length]);

  // Update state with computed values
  useEffect(() => {
    setState(prev => ({
      ...prev,
      quickReplies,
      offers,
    }));
  }, [quickReplies, offers]);

  const refresh = useCallback(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  return {
    ...state,
    refresh,
  };
}
