import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Package, Truck, AlertTriangle, Tag, Lock } from "lucide-react";
import type { CatalogProduct } from "@/hooks/useEcommerceCatalog";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ProductCardProps {
  product: CatalogProduct;
  onAddToCart?: (product: CatalogProduct) => void;
  hasActiveContract?: boolean;
}

export function ProductCard({ product, onAddToCart, hasActiveContract = false }: ProductCardProps) {
  const navigate = useNavigate();
  const specs = product.technical_specs;
  const attributes = specs?.attributes || specs?.filters || {};
  
  // Get key attributes to display
  const displayAttributes = Object.entries(attributes).slice(0, 3);
  
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(price);
  };

  const isInStock = product.stock_quantity > 0;
  const minQty = specs?.min_qty || 1;
  const multipleQty = specs?.multiple_qty || 1;
  const sellingUnit = specs?.selling_unit || "PZ";
  
  // Status checks
  const isObsolete = product.product_status === 'obsolete';
  const isDiscontinued = product.product_status === 'discontinued';
  const hasNextArrival = !isInStock && product.next_arrival_date;
  
  // Promo check (with real discount)
  const showPromo = product.is_promo && product.discount_percent > 0 && product.promo_end_date;
  
  // New product badge check (7 days validity)
  const isNewValid = product.is_new && product.marked_new_at && 
    (new Date().getTime() - new Date(product.marked_new_at).getTime() < 7 * 24 * 60 * 60 * 1000);

  // Contract restriction
  const isContractOnly = product.requires_contract && !hasActiveContract;

  return (
    <Card
      className={`group h-full flex flex-col overflow-hidden hover:shadow-lg transition-shadow cursor-pointer ${isObsolete ? 'opacity-75' : ''}`}
      onClick={() => navigate(`/catalogo/${product.id}`)}
    >
      {/* Image */}
      <div className="aspect-square relative bg-muted overflow-hidden">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="w-16 h-16 text-muted-foreground/30" />
          </div>
        )}
        
        {/* Top-right badges: Stock status */}
        <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
          {isObsolete ? (
            <Badge variant="destructive" className="text-xs gap-1">
              <AlertTriangle className="w-3 h-3" />
              Obsoleto
            </Badge>
          ) : isDiscontinued ? (
            <Badge variant="destructive" className="text-xs gap-1">
              <AlertTriangle className="w-3 h-3" />
              Fuori produzione
            </Badge>
          ) : isInStock ? (
            <Badge variant="secondary" className="text-xs">
              {product.stock_quantity} disp.
            </Badge>
          ) : hasNextArrival ? (
            <Badge variant="outline" className="bg-background text-xs gap-1">
              <Truck className="w-3 h-3" />
              Arrivo: {format(new Date(product.next_arrival_date!), "dd/MM", { locale: it })}
            </Badge>
          ) : (
            <Badge variant="destructive" className="text-xs">
              Esaurito
            </Badge>
          )}
        </div>
        
        {/* Top-left badges: Promo and New */}
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {/* Promo badge */}
          {showPromo && (
            <Badge className="bg-red-500 hover:bg-red-600 text-white text-xs gap-1 animate-pulse">
              <Tag className="w-3 h-3" />
              -{product.discount_percent}%
            </Badge>
          )}
          
          {/* New product badge - valid for 7 days */}
          {isNewValid && (
            <Badge className="bg-green-500 hover:bg-green-600 text-white text-xs">
              ✨ Nuovo
            </Badge>
          )}
        </div>
      </div>

      <CardContent className="flex-1 flex flex-col p-4 gap-2">
        {/* Brand */}
        {product.brand && (
          <p className="text-xs text-muted-foreground uppercase tracking-wide">
            {product.brand}
          </p>
        )}

        {/* Name */}
        <h3 className="font-medium text-sm line-clamp-2 flex-grow">
          {product.name}
        </h3>

        {/* Attributes */}
        {displayAttributes.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {displayAttributes.map(([key, value]) => (
              <Badge key={key} variant="outline" className="text-xs font-normal">
                {value}
              </Badge>
            ))}
          </div>
        )}

        {/* SKU */}
        <p className="text-xs text-muted-foreground">
          Cod: {product.sku}
        </p>

        {/* Price and CTA */}
        <div className="flex items-end justify-between mt-auto pt-2 border-t">
          <div>
            {product.price_ex_vat ? (
              <>
                <div className="flex items-baseline gap-2">
                  <p className="text-lg font-bold">
                    {formatPrice(product.price_ex_vat)}
                    <span className="text-xs font-normal text-muted-foreground ml-1">+ IVA</span>
                  </p>
                  {/* Show crossed out regular price if promo */}
                  {showPromo && product.regular_price_ex_vat && (
                    <p className="text-sm text-muted-foreground line-through">
                      {formatPrice(product.regular_price_ex_vat)}
                    </p>
                  )}
                </div>
                {specs?.qty_per_unit && specs.qty_per_unit > 1 && (
                  <p className="text-xs text-primary font-medium">
                    {formatPrice(product.price_ex_vat / specs.qty_per_unit)}/pz
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Min. {minQty} {sellingUnit}
                  {multipleQty > 1 && ` · Multipli di ${multipleQty}`}
                </p>
                {/* Promo end date */}
                {showPromo && product.promo_end_date && (
                  <p className="text-xs text-red-500 font-medium">
                    Promo fino al {format(new Date(product.promo_end_date), "dd/MM/yyyy", { locale: it })}
                  </p>
                )}
              </>
            ) : product.recommended_sale_price ? (
              <>
                <p className="text-lg font-bold">
                  {formatPrice(product.recommended_sale_price / 1.22)}
                  <span className="text-xs font-normal text-muted-foreground ml-1">+ IVA</span>
                </p>
                {specs?.qty_per_unit && specs.qty_per_unit > 1 && (
                  <p className="text-xs text-primary font-medium">
                    {formatPrice((product.recommended_sale_price / 1.22) / specs.qty_per_unit)}/pz
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Min. {minQty} {sellingUnit}
                  {multipleQty > 1 && ` · Multipli di ${multipleQty}`}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Prezzo su richiesta</p>
            )}
          </div>
          
          {isContractOnly ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="outline" disabled>
                  <Lock className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Riservato ai clienti con contratto attivo</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <Button
              size="sm"
              disabled={!isInStock || isObsolete || isDiscontinued}
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart?.(product);
              }}
            >
              <ShoppingCart className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
