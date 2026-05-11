import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tag, ArrowRight, Package, ShoppingCart } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { CatalogProduct } from "@/hooks/useEcommerceCatalog";

const API_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ecommerce-catalog`;
const STOREFRONT_COMPANY_ID = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa';

interface PromoProductsSectionProps {
  onViewAll?: () => void;
  onAddToCart?: (product: CatalogProduct) => void;
  maxProducts?: number;
}

export function PromoProductsSection({ 
  onViewAll, 
  onAddToCart,
  maxProducts = 4 
}: PromoProductsSectionProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["promo-products", maxProducts],
    queryFn: async () => {
      const params = new URLSearchParams({
        company_id: STOREFRONT_COMPANY_ID,
        promo: 'true',
        limit: String(maxProducts),
      });
      
      const response = await fetch(`${API_BASE}?${params}`);
      if (!response.ok) throw new Error("Errore nel caricamento delle promozioni");
      return response.json();
    },
    staleTime: 1000 * 60 * 5, // 5 minuti
  });

  const promoProducts = data?.products || [];

  if (isLoading) {
    return (
      <Card className="border-red-200 bg-gradient-to-br from-red-50/50 to-background">
        <CardHeader>
          <Skeleton className="h-8 w-48" />
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(maxProducts)].map((_, i) => (
              <Skeleton key={i} className="h-64 rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (promoProducts.length === 0) {
    return null; // No promo products available
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  };

  return (
    <Card className="border-red-200 bg-gradient-to-br from-red-50/50 to-background">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2 text-red-600">
          <Tag className="h-5 w-5" />
          🔥 Offerte in Corso
        </CardTitle>
        {onViewAll && (
          <Button variant="ghost" size="sm" onClick={onViewAll} className="text-red-600 hover:text-red-700">
            Vedi tutte
            <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {promoProducts.map((product: CatalogProduct) => (
            <Card key={product.id} className="group overflow-hidden hover:shadow-lg transition-shadow border-red-100">
              {/* Image */}
              <div className="aspect-square relative bg-muted overflow-hidden">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Package className="w-10 h-10 text-muted-foreground/30" />
                  </div>
                )}
                
                {/* Discount badge */}
                <Badge className="absolute top-2 left-2 bg-red-500 text-white animate-pulse">
                  -{product.discount_percent}%
                </Badge>
              </div>

              <CardContent className="p-3 space-y-1">
                {/* Brand */}
                {product.brand && (
                  <p className="text-xs text-muted-foreground uppercase tracking-wide truncate">
                    {product.brand}
                  </p>
                )}
                
                {/* Name */}
                <h4 className="text-sm font-medium line-clamp-2 leading-tight">
                  {product.name}
                </h4>
                
                {/* Prices */}
                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-lg font-bold text-red-600">
                    {formatPrice(product.price_ex_vat || 0)}
                  </span>
                  {product.regular_price_ex_vat && (
                    <span className="text-sm text-muted-foreground line-through">
                      {formatPrice(product.regular_price_ex_vat)}
                    </span>
                  )}
                </div>
                
                {/* Promo end date */}
                {product.promo_end_date && (
                  <p className="text-xs text-red-500">
                    Fino al {format(new Date(product.promo_end_date), "dd/MM", { locale: it })}
                  </p>
                )}
                
                {/* Add to cart */}
                <Button 
                  size="sm" 
                  className="w-full mt-2 bg-red-500 hover:bg-red-600"
                  onClick={() => onAddToCart?.(product)}
                  disabled={product.stock_quantity === 0}
                >
                  <ShoppingCart className="w-4 h-4 mr-1" />
                  Aggiungi
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
