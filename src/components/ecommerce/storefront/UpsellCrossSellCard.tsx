import React, { useState } from 'react';
import { Plus, TrendingUp, Package, Star, ShoppingCart, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface UpsellProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  originalPrice?: number;
  imageUrl?: string;
  reason: 'upsell' | 'crosssell' | 'bundle' | 'complementary' | 'popular';
  reasonText?: string;
  savings?: number;
  stock?: number;
}

interface UpsellCrossSellCardProps {
  type: 'upsell' | 'crosssell' | 'bundle';
  title: string;
  subtitle?: string;
  products: UpsellProduct[];
  onAddToCart: (product: UpsellProduct) => void;
  onAddAll?: () => void;
  bundlePrice?: number;
  bundleSavings?: number;
  className?: string;
}

const reasonIcons = {
  upsell: TrendingUp,
  crosssell: Package,
  bundle: Package,
  complementary: Plus,
  popular: Star,
};

const reasonLabels = {
  upsell: 'Upgrade consigliato',
  crosssell: 'Spesso acquistati insieme',
  bundle: 'Bundle conveniente',
  complementary: 'Prodotto complementare',
  popular: 'Bestseller',
};

const typeColors = {
  upsell: 'from-blue-500 to-indigo-600',
  crosssell: 'from-green-500 to-emerald-600',
  bundle: 'from-purple-500 to-violet-600',
};

export function UpsellCrossSellCard({
  type,
  title,
  subtitle,
  products,
  onAddToCart,
  onAddAll,
  bundlePrice,
  bundleSavings,
  className,
}: UpsellCrossSellCardProps) {
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  if (products.length === 0) return null;

  const handleAddToCart = async (product: UpsellProduct) => {
    setLoadingIds(prev => new Set(prev).add(product.id));
    
    // Simulate short delay for feedback
    await new Promise(resolve => setTimeout(resolve, 300));
    
    onAddToCart(product);
    
    setLoadingIds(prev => {
      const next = new Set(prev);
      next.delete(product.id);
      return next;
    });
    
    setAddedIds(prev => new Set(prev).add(product.id));
    
    // Reset after 2 seconds
    setTimeout(() => {
      setAddedIds(prev => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }, 2000);
  };

  const Icon = type === 'bundle' ? Package : type === 'upsell' ? TrendingUp : Plus;

  return (
    <Card className={cn(
      "overflow-hidden border-2",
      type === 'bundle' && "border-purple-200 dark:border-purple-800",
      type === 'upsell' && "border-blue-200 dark:border-blue-800",
      type === 'crosssell' && "border-green-200 dark:border-green-800",
      className
    )}>
      {/* Header */}
      <div className={cn(
        "px-3 py-2 bg-gradient-to-r text-white",
        typeColors[type]
      )}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4" />
            <span className="font-semibold text-sm">{title}</span>
          </div>
          {bundleSavings && bundleSavings > 0 && (
            <Badge className="bg-white/20 text-white text-xs">
              Risparmi €{bundleSavings.toFixed(2)}
            </Badge>
          )}
        </div>
        {subtitle && (
          <p className="text-xs text-white/80 mt-0.5">{subtitle}</p>
        )}
      </div>

      {/* Products */}
      <div className="p-3 space-y-2">
        {products.map((product, idx) => {
          const ReasonIcon = reasonIcons[product.reason];
          return (
            <div 
              key={product.id}
              className={cn(
                "flex items-center gap-3 p-2 rounded-lg",
                "bg-muted/50 hover:bg-muted transition-colors",
                "group"
              )}
            >
              {/* Image */}
              <div className="w-12 h-12 rounded-lg bg-background border overflow-hidden shrink-0">
                {product.imageUrl ? (
                  <img 
                    src={product.imageUrl} 
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    <Package className="h-5 w-5" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-sm truncate">{product.name}</h4>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground">SKU: {product.sku}</span>
                  {product.reasonText && (
                    <span className="flex items-center gap-1 text-xs text-primary">
                      <ReasonIcon className="h-3 w-3" />
                      {product.reasonText}
                    </span>
                  )}
                </div>
              </div>

              {/* Price & Add */}
              <div className="text-right shrink-0">
                <div className="flex items-center gap-1.5">
                  {product.originalPrice && product.originalPrice > product.price && (
                    <span className="text-xs text-muted-foreground line-through">
                      €{product.originalPrice.toFixed(2)}
                    </span>
                  )}
                  <span className="font-bold text-sm">€{product.price.toFixed(2)}</span>
                </div>
                <Button
                  size="sm"
                  variant={addedIds.has(product.id) ? "default" : "ghost"}
                  className={cn(
                    "h-7 text-xs px-2 mt-0.5 transition-all",
                    addedIds.has(product.id) 
                      ? "bg-green-500 hover:bg-green-500 text-white" 
                      : "text-primary hover:text-primary hover:bg-primary/10"
                  )}
                  onClick={() => handleAddToCart(product)}
                  disabled={loadingIds.has(product.id) || addedIds.has(product.id)}
                >
                  {loadingIds.has(product.id) ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : addedIds.has(product.id) ? (
                    <>
                      <Check className="h-3 w-3 mr-1" />
                      Aggiunto!
                    </>
                  ) : (
                    <>
                      <Plus className="h-3 w-3 mr-1" />
                      Aggiungi
                    </>
                  )}
                </Button>
              </div>

              {/* Connector line for bundles */}
              {type === 'bundle' && idx < products.length - 1 && (
                <div className="absolute left-6 transform -translate-x-1/2">
                  <Plus className="h-3 w-3 text-muted-foreground" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bundle footer */}
      {type === 'bundle' && bundlePrice && onAddAll && (
        <div className="px-3 pb-3">
          <Button
            className="w-full gap-2"
            onClick={onAddAll}
          >
            <ShoppingCart className="h-4 w-4" />
            Aggiungi Tutto - €{bundlePrice.toFixed(2)}
            {bundleSavings && bundleSavings > 0 && (
              <Badge variant="secondary" className="ml-2">
                -€{bundleSavings.toFixed(2)}
              </Badge>
            )}
          </Button>
        </div>
      )}

      {/* Cross-sell footer */}
      {type === 'crosssell' && products.length > 1 && onAddAll && (
        <div className="px-3 pb-3 border-t bg-muted/30">
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-xs text-muted-foreground">Aggiungi tutti ({products.length} prodotti)</p>
              <p className="font-bold">
                €{products.reduce((sum, p) => sum + p.price, 0).toFixed(2)}
              </p>
            </div>
            <Button size="sm" onClick={onAddAll}>
              <Plus className="h-4 w-4 mr-1" />
              Aggiungi Tutti
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
