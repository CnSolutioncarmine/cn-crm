import React, { useState } from 'react';
import { ShoppingCart, Package, Tag, Sparkles, Check, Plus, Star, Truck, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface ProductRecommendation {
  id: string;
  name: string;
  sku: string;
  category?: string;
  basePrice?: number;
  personalizedPrice: number;
  quantity?: number;
  imageUrl?: string | null;
  reason?: 'frequente' | 'complementare' | 'promozione' | 'compatibile' | 'upsell' | 'crosssell' | 'bundle';
  reasonText?: string;
  inStock?: boolean;
  stock?: number;
  savings?: number;
}

interface ProductRecommendationCardProps {
  product: ProductRecommendation;
  onAddToCart?: (product: ProductRecommendation) => void;
  onViewDetails?: (product: ProductRecommendation) => void;
  compact?: boolean;
  chatStyle?: boolean;
  className?: string;
}

const reasonConfig: Record<string, { label: string; icon: string; color: string }> = {
  frequente: { label: 'Acquistato spesso', icon: '🔄', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  complementare: { label: 'Complementare', icon: '➕', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
  promozione: { label: 'In promozione', icon: '🎁', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  compatibile: { label: 'Compatibile', icon: '✅', color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' },
  upsell: { label: 'Consigliato', icon: '⭐', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  crosssell: { label: 'Spesso insieme', icon: '🔗', color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
  bundle: { label: 'Bundle', icon: '📦', color: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300' },
};

export function ProductRecommendationCard({
  product,
  onAddToCart,
  onViewDetails,
  compact = false,
  chatStyle = false,
  className,
}: ProductRecommendationCardProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  const hasDiscount = product.basePrice && product.personalizedPrice < product.basePrice;
  const discountPercent = hasDiscount 
    ? Math.round((1 - product.personalizedPrice / product.basePrice!) * 100)
    : 0;

  const reasonInfo = product.reason ? reasonConfig[product.reason] : null;

  const handleAddToCart = async () => {
    if (!onAddToCart || isAdding || isAdded) return;
    
    setIsAdding(true);
    await new Promise(resolve => setTimeout(resolve, 300));
    
    onAddToCart(product);
    setIsAdding(false);
    setIsAdded(true);
    
    setTimeout(() => setIsAdded(false), 2500);
  };

  // Chat-optimized card style - more user friendly
  if (chatStyle) {
    return (
      <Card className={cn(
        "overflow-hidden border-2 hover:border-primary/50 transition-all duration-200 hover:shadow-lg group",
        className
      )}>
        <div className="flex gap-3 p-3">
          {/* Image */}
          <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-gradient-to-br from-muted/50 to-muted shrink-0">
            {product.imageUrl ? (
              <img 
                src={product.imageUrl} 
                alt={product.name}
                className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Package className="h-8 w-8 text-muted-foreground/40" />
              </div>
            )}
            {hasDiscount && (
              <Badge className="absolute -top-1 -right-1 text-[10px] px-1.5 py-0 bg-destructive text-destructive-foreground shadow-md">
                -{discountPercent}%
              </Badge>
            )}
          </div>
          
          {/* Content */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            {/* Top: Name & Reason */}
            <div>
              {reasonInfo && (
                <Badge 
                  className={cn(
                    "text-[10px] px-1.5 py-0 mb-1",
                    reasonInfo.color
                  )}
                  variant="secondary"
                >
                  {reasonInfo.icon} {product.reasonText || reasonInfo.label}
                </Badge>
              )}
              <h4 className="font-medium text-sm leading-tight line-clamp-2">
                {product.name}
              </h4>
            </div>
            
            {/* Bottom: Price & Stock */}
            <div className="flex items-end justify-between gap-2 mt-2">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-bold text-primary">
                    €{product.personalizedPrice.toFixed(2)}
                  </span>
                  {hasDiscount && (
                    <span className="text-xs text-muted-foreground line-through">
                      €{product.basePrice!.toFixed(2)}
                    </span>
                  )}
                </div>
                {/* Stock indicator */}
                <div className="flex items-center gap-1 text-[10px] mt-0.5">
                  {product.inStock !== false ? (
                    <>
                      <Check className="h-3 w-3 text-green-500" />
                      <span className="text-green-600">Disponibile</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Su ordinazione</span>
                  )}
                </div>
              </div>
              
              {/* Add to Cart Button */}
              {onAddToCart && (
                <Button 
                  size="sm"
                  className={cn(
                    "h-9 px-3 gap-1.5 shadow-md hover:shadow-lg transition-all font-semibold",
                    isAdded && "bg-success hover:bg-success"
                  )}
                  onClick={handleAddToCart}
                  disabled={isAdding || isAdded}
                >
                  {isAdding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : isAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span className="hidden sm:inline">Aggiunto!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span className="hidden sm:inline">Aggiungi</span>
                      <ShoppingCart className="h-4 w-4 sm:hidden" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
        
        {/* Savings highlight */}
        {(product.savings || hasDiscount) && (
          <div className="px-3 pb-2">
            <div className="flex items-center gap-1.5 text-xs text-green-600 bg-green-50 dark:bg-green-900/20 rounded-md px-2 py-1">
              <Star className="h-3 w-3 fill-current" />
              Risparmi €{(product.savings || (product.basePrice! - product.personalizedPrice)).toFixed(2)}!
            </div>
          </div>
        )}
      </Card>
    );
  }

  if (compact) {
    return (
      <div className={cn(
        "flex items-center gap-3 p-2.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors border border-transparent hover:border-primary/20",
        className
      )}>
        {/* Image */}
        <div className="w-14 h-14 rounded-lg overflow-hidden bg-background flex-shrink-0 border shadow-sm">
          {product.imageUrl ? (
            <img 
              src={product.imageUrl} 
              alt={product.name}
              className="w-full h-full object-contain p-0.5"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>
        
        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium line-clamp-1">{product.name}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-sm font-bold text-primary">
              €{product.personalizedPrice.toFixed(2)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-xs text-muted-foreground line-through">
                  €{product.basePrice!.toFixed(2)}
                </span>
                <Badge variant="destructive" className="text-[10px] px-1 py-0">
                  -{discountPercent}%
                </Badge>
              </>
            )}
          </div>
        </div>

        {/* Action */}
        {onAddToCart && (
          <Button
            size="sm"
            className={cn(
              "shrink-0 h-9 gap-1.5 shadow-sm transition-all",
              isAdded && "bg-success hover:bg-success"
            )}
            onClick={handleAddToCart}
            disabled={isAdding || isAdded}
          >
            {isAdding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isAdded ? (
              <Check className="h-4 w-4" />
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <ShoppingCart className="h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className={cn(
      "overflow-hidden hover:shadow-md transition-shadow",
      className
    )}>
      {/* Image Section */}
      <div className="relative aspect-square bg-gradient-to-br from-muted/50 to-muted">
        {product.imageUrl ? (
          <img 
            src={product.imageUrl} 
            alt={product.name}
            className="w-full h-full object-contain p-2"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="h-12 w-12 text-muted-foreground/40" />
          </div>
        )}
        
        {/* Discount Badge */}
        {hasDiscount && (
          <Badge className="absolute top-2 right-2 bg-destructive text-destructive-foreground">
            -{discountPercent}%
          </Badge>
        )}
        
        {/* Reason Badge */}
        {reasonInfo && (
          <Badge 
            className={cn(
              "absolute top-2 left-2 text-xs",
              reasonInfo.color
            )}
            variant="secondary"
          >
            {reasonInfo.icon} {reasonInfo.label}
          </Badge>
        )}
      </div>
      
      {/* Content */}
      <div className="p-3 space-y-2">
        {/* Category & SKU */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {product.category && (
            <span className="flex items-center gap-1">
              <Tag className="h-3 w-3" />
              {product.category}
            </span>
          )}
          <span className="font-mono">{product.sku}</span>
        </div>
        
        {/* Name */}
        <h4 className="font-medium text-sm line-clamp-2 min-h-[2.5rem]">
          {product.name}
        </h4>
        
        {/* Price */}
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold text-primary">
            €{product.personalizedPrice.toFixed(2)}
          </span>
          {hasDiscount && (
            <span className="text-sm text-muted-foreground line-through">
              €{product.basePrice!.toFixed(2)}
            </span>
          )}
          {product.quantity && product.quantity > 1 && (
            <span className="text-xs text-muted-foreground ml-auto">
              x{product.quantity}
            </span>
          )}
        </div>
        
        {/* Stock Status */}
        {product.inStock !== undefined && (
          <div className="flex items-center gap-1 text-xs">
            <span className={cn(
              "w-2 h-2 rounded-full",
              product.inStock ? "bg-green-500" : "bg-orange-500"
            )} />
            <span className={product.inStock ? "text-green-600" : "text-orange-600"}>
              {product.inStock ? 'Disponibile' : 'Su ordinazione'}
            </span>
          </div>
        )}
        
        {/* Actions */}
        <div className="flex gap-2 pt-2">
          {onAddToCart && (
            <Button 
              size="sm" 
              className={cn(
                "flex-1 gap-1.5 font-semibold transition-all",
                isAdded && "bg-success hover:bg-success"
              )}
              onClick={handleAddToCart}
              disabled={isAdding || isAdded}
            >
              {isAdding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isAdded ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Aggiunto al carrello!
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Aggiungi al carrello
                </>
              )}
            </Button>
          )}
          {onViewDetails && (
            <Button 
              size="sm" 
              variant="outline"
              onClick={() => onViewDetails(product)}
            >
              Dettagli
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

// Grid component for multiple products
interface ProductRecommendationGridProps {
  products: ProductRecommendation[];
  title?: string;
  onAddToCart?: (product: ProductRecommendation) => void;
  onViewDetails?: (product: ProductRecommendation) => void;
  compact?: boolean;
  chatStyle?: boolean;
  className?: string;
}

export function ProductRecommendationGrid({
  products,
  title,
  onAddToCart,
  onViewDetails,
  compact = false,
  chatStyle = false,
  className,
}: ProductRecommendationGridProps) {
  if (products.length === 0) return null;

  return (
    <div className={cn("space-y-3", className)}>
      {title && (
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          {title}
        </div>
      )}
      
      {compact || chatStyle ? (
        <div className="space-y-2">
          {products.map((product) => (
            <ProductRecommendationCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
              onViewDetails={onViewDetails}
              compact={compact}
              chatStyle={chatStyle}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {products.map((product) => (
            <ProductRecommendationCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
              onViewDetails={onViewDetails}
            />
          ))}
        </div>
      )}
    </div>
  );
}
