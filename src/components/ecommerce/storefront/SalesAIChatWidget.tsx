import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { 
  MessageCircle, 
  X, 
  Send, 
  User, 
  Loader2, 
  Sparkles,
  Minimize2,
  Maximize2,
  Zap,
  RotateCcw,
  ThumbsUp,
  ThumbsDown
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { EnrichedMessageV2 } from '@/components/chat/EnrichedMessageV2';
import { ProductRecommendation } from '@/components/chat/ProductRecommendationCard';
import { QuickRepliesPanel, QuickReply } from './QuickRepliesPanel';
import { OffersBanner, ActiveOffer } from './OffersBanner';
import { UpsellCrossSellCard, UpsellProduct } from './UpsellCrossSellCard';
import { SalesThinkingIndicator, SalesThinkingStatus } from './SalesThinkingIndicator';
import saraAvatar from '@/assets/sara-avatar.png';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  feedback?: 'positive' | 'negative';
}

interface SalesAIChatWidgetProps {
  companyId: string;
  companyName?: string;
  primaryColor?: string;
  assistantName?: string;
  customerEmail?: string;
  customerName?: string;
  clientId?: string;
  priceListId?: string;
  onAddToCart?: (product: ProductRecommendation) => void;
  cartItems?: Array<{ productId: string; sku: string; category?: string }>;
}

const WELCOME_MESSAGE = `Ciao! 😊 Sono Sara, la tua assistente.

Come posso aiutarti?`;

// Default quick replies
const getDefaultQuickReplies = (messageCount: number, lastMessage?: string): QuickReply[] => {
  if (messageCount <= 1) {
    return [
      { id: '1', label: '🖨️ Toner e Cartucce', value: 'Cerco toner o cartucce per la mia stampante', icon: 'package', category: 'suggestion' },
      { id: '2', label: '📄 Carta e Cancelleria', value: 'Mi servono carta e articoli per ufficio', icon: 'package', category: 'suggestion' },
      { id: '3', label: '🎁 Offerte Attive', value: 'Quali sono le promozioni attive?', icon: 'gift', badge: 'Hot', badgeVariant: 'destructive', category: 'offer' },
      { id: '4', label: '📦 I miei ordini', value: 'Vorrei vedere i miei ordini recenti', icon: 'bag', category: 'action' },
    ];
  }

  // Context-aware suggestions
  const suggestions: QuickReply[] = [];
  const lowerMsg = lastMessage?.toLowerCase() || '';

  if (lowerMsg.includes('toner') || lowerMsg.includes('cartucce')) {
    suggestions.push(
      { id: 'c1', label: '📄 Carta compatibile', value: 'Quale carta è compatibile?', category: 'suggestion' },
      { id: 'c2', label: '🔧 Kit manutenzione', value: 'Avete kit di manutenzione?', category: 'suggestion' },
    );
  }

  if (lowerMsg.includes('prezzo') || lowerMsg.includes('costa')) {
    suggestions.push(
      { id: 'q1', label: '📦 Sconti quantità', value: 'Ci sono sconti per quantità maggiori?', icon: 'trending', category: 'suggestion' },
      { id: 'q2', label: '🔄 Alternative', value: 'Ci sono alternative più economiche?', category: 'suggestion' },
    );
  }

  suggestions.push(
    { id: 'more', label: '🔍 Altri prodotti', value: 'Mostrami altri prodotti simili', category: 'suggestion' },
    { id: 'cart', label: '🛒 Aggiungi al carrello', value: 'Aggiungi questo prodotto al carrello', category: 'action' },
  );

  return suggestions.slice(0, 4);
};

// Default offers
const getActiveOffers = (): ActiveOffer[] => {
  const now = new Date();
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);

  return [
    {
      id: 'flash1',
      title: 'Flash Sale Toner',
      description: '-20% su tutti i toner originali',
      discount: 20,
      type: 'flash',
      validUntil: endOfDay,
    },
    {
      id: 'bundle1',
      title: 'Bundle Ufficio',
      description: 'Carta + Toner = -15%',
      discount: 15,
      type: 'bundle',
    },
  ];
};

export function SalesAIChatWidget({
  companyId,
  companyName = 'E-commerce',
  primaryColor,
  assistantName = 'Sara',
  customerEmail,
  customerName,
  clientId,
  priceListId,
  onAddToCart,
  cartItems = [],
}: SalesAIChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: WELCOME_MESSAGE,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [thinkingStatus, setThinkingStatus] = useState<SalesThinkingStatus>('generic');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showOffers, setShowOffers] = useState(true);
  const [crossSellProducts, setCrossSellProducts] = useState<UpsellProduct[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Memoized quick replies
  const quickReplies = useMemo(() => {
    const lastUserMsg = messages.filter(m => m.role === 'user').pop()?.content;
    return getDefaultQuickReplies(messages.length, lastUserMsg);
  }, [messages]);

  // Memoized offers
  const offers = useMemo(() => getActiveOffers(), []);

  // Show quick suggestions after assistant messages
  const showQuickSuggestions = !isTyping && messages[messages.length - 1]?.role === 'assistant';

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Fetch cross-sell recommendations when cart changes
  useEffect(() => {
    if (cartItems.length === 0) {
      setCrossSellProducts([]);
      return;
    }

    const fetchCrossSell = async () => {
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

        if (response.data?.crossSell) {
          setCrossSellProducts(response.data.crossSell.slice(0, 3).map((p: any) => ({
            id: p.id,
            name: p.name,
            sku: p.sku,
            price: p.personalizedPrice,
            imageUrl: p.imageUrl,
            reason: 'crosssell',
            reasonText: p.reasonText || 'Consigliato',
          })));
        }
      } catch (error) {
        console.error('Error fetching cross-sell:', error);
      }
    };

    fetchCrossSell();
  }, [cartItems, companyId, clientId, priceListId]);

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || isTyping) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageText,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);
    
    // Determine thinking status based on message content
    const lowerMsg = messageText.toLowerCase();
    if (lowerMsg.includes('offert') || lowerMsg.includes('promozion') || lowerMsg.includes('scont')) {
      setThinkingStatus('finding_offers');
    } else if (lowerMsg.includes('prezzo') || lowerMsg.includes('cost') || lowerMsg.includes('quanto')) {
      setThinkingStatus('checking_prices');
    } else if (lowerMsg.includes('disponibil') || lowerMsg.includes('magazzino') || lowerMsg.includes('stock')) {
      setThinkingStatus('checking_availability');
    } else if (lowerMsg.includes('consiglia') || lowerMsg.includes('sugger') || lowerMsg.includes('miglio')) {
      setThinkingStatus('generating_recommendations');
    } else if (lowerMsg.includes('cerco') || lowerMsg.includes('toner') || lowerMsg.includes('cartucce') || lowerMsg.includes('prodott')) {
      setThinkingStatus('searching_products');
    } else {
      setThinkingStatus('analyzing_request');
    }

    try {
      const apiMessages = [...messages, userMessage].map(m => ({
        role: m.role,
        content: m.content,
      }));

      const response = await supabase.functions.invoke('ecommerce-sales-ai', {
        body: {
          action: 'chat',
          messages: apiMessages,
          companyId,
          clientId,
          priceListId,
          customerEmail,
          customerName,
          conversationId,
        },
      });

      if (response.error) throw response.error;

      const data = response.data;
      
      if (data.conversationId && !conversationId) {
        setConversationId(data.conversationId);
      }

      setMessages(prev => [...prev, {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.content || data.message || 'Mi scuso, non sono riuscita a elaborare la risposta.',
        timestamp: new Date(),
      }]);
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [...prev, {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Mi scuso, si è verificato un errore. Riprova tra qualche istante.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsTyping(false);
      setThinkingStatus('generic');
    }
  }, [messages, isTyping, companyId, clientId, priceListId, customerEmail, customerName, conversationId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickReply = (value: string) => {
    sendMessage(value);
  };

  const handleOfferClick = (offer: ActiveOffer) => {
    sendMessage(`Dimmi di più sull'offerta "${offer.title}"`);
    setShowOffers(false);
  };

  const handleAddToCart = (product: ProductRecommendation | UpsellProduct) => {
    if (onAddToCart) {
      onAddToCart(product as ProductRecommendation);
    }
  };

  const handleFeedback = (messageId: string, feedback: 'positive' | 'negative') => {
    setMessages(prev => prev.map(m => 
      m.id === messageId ? { ...m, feedback } : m
    ));
  };

  const resetChat = () => {
    setMessages([{
      id: 'welcome',
      role: 'assistant',
      content: WELCOME_MESSAGE,
      timestamp: new Date(),
    }]);
    setConversationId(null);
    setShowOffers(true);
  };

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className={cn(
            "fixed bottom-6 right-6 z-50",
            "w-16 h-16 rounded-full shadow-2xl",
            "flex items-center justify-center",
            "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground",
            "hover:scale-110 active:scale-95 transition-all duration-300",
            "animate-in slide-in-from-bottom-4"
          )}
          style={primaryColor ? { background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd)` } : undefined}
        >
          <MessageCircle className="h-7 w-7" />
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-background flex items-center justify-center">
            <Sparkles className="h-3 w-3 text-white" />
          </span>
          {/* Pulse animation */}
          <span className="absolute inset-0 rounded-full bg-primary/30 animate-ping" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          className={cn(
            "fixed z-50 bg-background border rounded-2xl shadow-2xl overflow-hidden",
            "flex flex-col transition-all duration-300",
            isExpanded 
              ? "inset-4 md:inset-8" 
              : "bottom-6 right-6 w-[400px] h-[650px] max-h-[85vh]",
            "animate-in slide-in-from-bottom-4 fade-in"
          )}
        >
          {/* Header */}
          <div 
            className="h-16 px-4 flex items-center justify-between border-b shrink-0 bg-gradient-to-r from-primary via-primary/95 to-primary/80 text-primary-foreground"
            style={primaryColor ? { background: `linear-gradient(to right, ${primaryColor}, ${primaryColor}cc)` } : undefined}
          >
            <div className="flex items-center gap-3">
              <div className="relative">
                <img 
                  src={saraAvatar} 
                  alt={assistantName}
                  className="w-10 h-10 rounded-full object-cover shadow-md ring-2 ring-white/30"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-400 rounded-full border-2 border-primary animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-sm flex items-center gap-1.5">
                  {assistantName}
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-white/20 text-white border-0">
                    AI
                  </Badge>
                </h3>
                <p className="text-xs opacity-90">La tua assistente</p>
              </div>
            </div>
            
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/20"
                onClick={resetChat}
                title="Nuova conversazione"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/20"
                onClick={() => setIsExpanded(!isExpanded)}
              >
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-primary-foreground/80 hover:text-primary-foreground hover:bg-white/20"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Offers Banner */}
          {showOffers && messages.length <= 2 && (
            <div className="p-3 border-b bg-muted/30">
              <OffersBanner
                offers={offers}
                onOfferClick={handleOfferClick}
                onDismiss={() => setShowOffers(false)}
              />
            </div>
          )}

          {/* Messages */}
          <ScrollArea className="flex-1 p-4 scroll-smooth" ref={scrollRef}>
            <div className="space-y-3">
              {messages.map((msg, index) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-2.5 group",
                    msg.role === 'user' ? "flex-row-reverse" : "",
                    "animate-in fade-in-0 slide-in-from-bottom-3"
                  )}
                  style={{ 
                    animationDelay: index === messages.length - 1 ? '0ms' : '0ms',
                    animationDuration: '400ms',
                    animationFillMode: 'both'
                  }}
                >
                  {/* Avatar */}
                  {msg.role === 'user' ? (
                    <div 
                      className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-md bg-primary text-primary-foreground"
                      style={primaryColor ? { backgroundColor: primaryColor } : undefined}
                    >
                      <User className="h-4 w-4" />
                    </div>
                  ) : (
                    <img 
                      src={saraAvatar} 
                      alt={assistantName}
                      className="w-9 h-9 rounded-full object-cover shrink-0 shadow-md ring-2 ring-background"
                    />
                  )}

                  {/* Content */}
                  <div className={cn(
                    "max-w-[80%] space-y-1.5",
                    msg.role === 'user' && "text-right"
                  )}>
                    {/* Name label */}
                    <span className={cn(
                      "text-[10px] text-muted-foreground font-medium block",
                      msg.role === 'user' ? "text-right" : "text-left"
                    )}>
                      {msg.role === 'user' ? 'Tu' : assistantName}
                    </span>
                    
                    <div className={cn(
                      "rounded-2xl px-4 py-3 text-sm shadow-sm",
                      msg.role === 'user'
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-gradient-to-br from-card via-card to-muted/30 border border-border/50 rounded-tl-sm backdrop-blur-sm"
                    )}
                      style={msg.role === 'user' && primaryColor ? { backgroundColor: primaryColor } : undefined}
                    >
                      {msg.role === 'assistant' ? (
                        <EnrichedMessageV2 
                          content={msg.content} 
                          onAddToCart={handleAddToCart}
                        />
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                    
                    {/* Feedback + Time */}
                    <div className={cn(
                      "flex items-center gap-2 text-[10px] text-muted-foreground",
                      msg.role === 'user' ? "justify-end" : "justify-start"
                    )}>
                      <span>
                        {msg.timestamp.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {msg.role === 'assistant' && msg.id !== 'welcome' && (
                        <div className="flex gap-0.5">
                          <button
                            onClick={() => handleFeedback(msg.id, 'positive')}
                            className={cn(
                              "p-1 rounded hover:bg-muted transition-colors",
                              msg.feedback === 'positive' && "text-green-500 bg-green-500/10"
                            )}
                          >
                            <ThumbsUp className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.id, 'negative')}
                            className={cn(
                              "p-1 rounded hover:bg-muted transition-colors",
                              msg.feedback === 'negative' && "text-red-500 bg-red-500/10"
                            )}
                          >
                            <ThumbsDown className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {/* Typing indicator with status */}
              {isTyping && (
                <SalesThinkingIndicator 
                  status={thinkingStatus} 
                  assistantName={assistantName}
                />
              )}

              {/* Quick Replies */}
              {showQuickSuggestions && quickReplies.length > 0 && (
                <QuickRepliesPanel
                  replies={quickReplies}
                  onSelect={handleQuickReply}
                  className="pt-2"
                />
              )}

              {/* Cross-sell recommendations when cart has items */}
              {crossSellProducts.length > 0 && messages.length > 2 && (
                <UpsellCrossSellCard
                  type="crosssell"
                  title="Completa il tuo ordine"
                  subtitle="Prodotti spesso acquistati insieme"
                  products={crossSellProducts}
                  onAddToCart={handleAddToCart}
                  className="mt-4"
                />
              )}
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-3 border-t bg-gradient-to-t from-muted/30 to-transparent backdrop-blur-sm">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Scrivi..."
                disabled={isTyping}
                className={cn(
                  "flex-1 rounded-full bg-background border-muted-foreground/20 h-11 px-4",
                  "transition-all duration-200",
                  "focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:border-primary/50",
                  isTyping && "opacity-60"
                )}
              />
              <Button 
                type="submit" 
                size="icon"
                disabled={!input.trim() || isTyping}
                className={cn(
                  "rounded-full shrink-0 h-11 w-11 shadow-lg",
                  "transition-all duration-200",
                  "hover:shadow-xl hover:scale-105",
                  "active:scale-95",
                  "disabled:opacity-50 disabled:scale-100"
                )}
                style={primaryColor ? { backgroundColor: primaryColor } : undefined}
              >
                {isTyping ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
