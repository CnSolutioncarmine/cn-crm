import React from 'react';
import { Search, Package, Tag, Sparkles, TrendingUp, Star, ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';
import saraAvatar from '@/assets/sara-avatar.png';

export type SalesThinkingStatus =
  | 'searching_products'
  | 'checking_availability'
  | 'checking_prices'
  | 'finding_offers'
  | 'generating_recommendations'
  | 'analyzing_request'
  | 'generic';

interface SalesThinkingIndicatorProps {
  status: SalesThinkingStatus;
  assistantName?: string;
  className?: string;
}

const statusConfig: Record<SalesThinkingStatus, { 
  icon: React.ReactNode; 
  message: string; 
  color: string;
  bgColor: string;
}> = {
  searching_products: {
    icon: <Search className="h-4 w-4" />,
    message: 'Cerco prodotti nel catalogo...',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
  },
  checking_availability: {
    icon: <Package className="h-4 w-4" />,
    message: 'Verifico disponibilità a magazzino...',
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
  },
  checking_prices: {
    icon: <Tag className="h-4 w-4" />,
    message: 'Calcolo prezzi personalizzati...',
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10',
  },
  finding_offers: {
    icon: <Star className="h-4 w-4" />,
    message: 'Cerco offerte e promozioni attive...',
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
  },
  generating_recommendations: {
    icon: <TrendingUp className="h-4 w-4" />,
    message: 'Elaboro suggerimenti personalizzati...',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
  },
  analyzing_request: {
    icon: <Sparkles className="h-4 w-4" />,
    message: 'Analizzo la tua richiesta...',
    color: 'text-pink-500',
    bgColor: 'bg-pink-500/10',
  },
  generic: {
    icon: <ShoppingCart className="h-4 w-4" />,
    message: 'Sto elaborando...',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
};

export function SalesThinkingIndicator({ 
  status, 
  assistantName = 'Sara',
  className 
}: SalesThinkingIndicatorProps) {
  const config = statusConfig[status];

  return (
    <div className={cn("flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300", className)}>
      {/* Avatar con animazione pulse */}
      <div className="relative">
        <img 
          src={saraAvatar} 
          alt={assistantName}
          className="w-9 h-9 rounded-full object-cover shadow-md ring-2 ring-background animate-pulse"
        />
        <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-400 rounded-full border-2 border-background animate-pulse" />
      </div>

      <div className="flex flex-col items-start gap-1.5">
        <span className="text-[10px] text-muted-foreground font-medium">{assistantName}</span>
        
        <div className={cn(
          "flex items-center gap-3 rounded-2xl rounded-tl-md px-4 py-3 shadow-sm border border-border/50",
          "bg-gradient-to-br from-card via-card to-muted/30 backdrop-blur-sm"
        )}>
          {/* Animated dots */}
          <div className="flex gap-1">
            <span 
              className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" 
              style={{ animationDelay: '0ms' }} 
            />
            <span 
              className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" 
              style={{ animationDelay: '150ms' }} 
            />
            <span 
              className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" 
              style={{ animationDelay: '300ms' }} 
            />
          </div>
          
          <div className="h-4 w-px bg-border/50" />
          
          {/* Status icon and text */}
          <div className="flex items-center gap-2">
            <div className={cn(
              "flex items-center justify-center w-6 h-6 rounded-full",
              config.bgColor,
              config.color
            )}>
              {config.icon}
            </div>
            <span className="text-sm text-muted-foreground font-medium">
              {config.message}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
