import { useParams, Link } from "react-router-dom";
import { useProductDetail } from "@/hooks/useProductDetail";
import { useEcommerceAuth } from "@/hooks/useEcommerceAuth";
import { useCustomerHasContract } from "@/hooks/useCustomerHasContract";
import { usePixelInit, useTrackEvent, useTiktokIdentify } from "@/hooks/useTrackingPixels";
import { PriceTiersTable } from "@/components/ecommerce/storefront/PriceTiersTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Package, ShoppingCart, Truck, AlertTriangle, Tag, Minus, Plus, Lock } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

export default function StorefrontProductDetail() {
  const { productId } = useParams<{ productId: string }>();
  const { data, isLoading, error } = useProductDetail(productId);
  const { clientId, profile, isAuthenticated } = useEcommerceAuth();
  const { data: hasActiveContract } = useCustomerHasContract(clientId);
  usePixelInit();
  const { trackEvent } = useTrackEvent();
  const { identify } = useTiktokIdentify();
  const [quantity, setQuantity] = useState(1);

  const product = data?.product;
  const priceTiers = data?.price_tiers || [];

  // Initialize quantity to min_qty on load
  const minQty = product?.technical_specs?.min_qty || 1;
  const multipleQty = product?.technical_specs?.multiple_qty || 1;
  const sellingUnit = product?.technical_specs?.selling_unit || "PZ";

  // Set initial quantity
  useState(() => {
    setQuantity(minQty);
  });

  // Calculate active tier price
  const activeTierPrice = useMemo(() => {
    if (priceTiers.length === 0) return product?.price_ex_vat || 0;
    const activeTier = [...priceTiers].reverse().find(t => quantity >= t.min_quantity);
    return activeTier?.unit_price || priceTiers[0]?.unit_price || product?.price_ex_vat || 0;
  }, [priceTiers, quantity, product?.price_ex_vat]);

  const lineTotal = activeTierPrice * quantity;

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(price);

  const adjustQuantity = (delta: number) => {
    setQuantity(prev => {
      const next = prev + delta * multipleQty;
      return Math.max(minQty, next);
    });
  };

  // TikTok identify - send hashed PII when user is authenticated
  useEffect(() => {
    if (isAuthenticated && profile) {
      identify({
        email: profile.email || undefined,
        phone: profile.phone || undefined,
        externalId: profile.user_id || undefined,
      });
    }
  }, [isAuthenticated, profile, identify]);

  // Track ViewContent when product loads
  useEffect(() => {
    if (product) {
      trackEvent('ViewContent', {
        contentIds: [product.id],
        contentName: product.name,
        contentType: 'product',
        value: product.price_ex_vat || 0,
        currency: 'EUR',
        contents: [{
          content_id: product.id,
          content_type: 'product',
          content_name: product.name,
          content_category: product.product_category || undefined,
          price: product.price_ex_vat || 0,
          num_items: 1,
          brand: product.brand || undefined,
        }],
      });
    }
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="max-w-5xl mx-auto p-6 space-y-6">
          <Skeleton className="h-8 w-32" />
          <div className="grid md:grid-cols-2 gap-8">
            <Skeleton className="aspect-square rounded-lg" />
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-40 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <Package className="w-16 h-16 text-muted-foreground/30 mx-auto" />
          <h2 className="text-lg font-medium">Prodotto non trovato</h2>
          <Link to="/catalogo">
            <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" />Torna al catalogo</Button>
          </Link>
        </div>
      </div>
    );
  }

  const isInStock = product.stock_quantity > 0;
  const isObsolete = product.product_status === 'obsolete';
  const isDiscontinued = product.product_status === 'discontinued';
  const hasNextArrival = !isInStock && product.next_arrival_date;
  const showPromo = product.is_promo && product.discount_percent > 0;
  const isNewValid = product.is_new && product.marked_new_at &&
    (new Date().getTime() - new Date(product.marked_new_at).getTime() < 7 * 24 * 60 * 60 * 1000);
  const isContractOnly = product.requires_contract && !hasActiveContract;
  const attributes = product.technical_specs?.attributes || product.technical_specs?.filters || {};

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
        {/* Back link */}
        <Link to="/catalogo" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Torna al catalogo
        </Link>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Image */}
          <div className="relative aspect-square bg-muted rounded-lg overflow-hidden">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} className="w-full h-full object-contain p-8" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Package className="w-24 h-24 text-muted-foreground/20" />
              </div>
            )}
            <div className="absolute top-3 left-3 flex flex-col gap-1.5">
              {showPromo && (
                <Badge className="bg-red-500 text-white gap-1"><Tag className="w-3 h-3" />-{product.discount_percent}%</Badge>
              )}
              {isNewValid && <Badge className="bg-green-500 text-white">✨ Nuovo</Badge>}
            </div>
            <div className="absolute top-3 right-3">
              {isObsolete ? (
                <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Obsoleto</Badge>
              ) : isDiscontinued ? (
                <Badge variant="destructive"><AlertTriangle className="w-3 h-3 mr-1" />Fuori produzione</Badge>
              ) : isInStock ? (
                <Badge variant="secondary">{product.stock_quantity} disponibili</Badge>
              ) : hasNextArrival ? (
                <Badge variant="outline" className="bg-background"><Truck className="w-3 h-3 mr-1" />Arrivo: {format(new Date(product.next_arrival_date!), "dd/MM", { locale: it })}</Badge>
              ) : (
                <Badge variant="destructive">Esaurito</Badge>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="space-y-5">
            {product.brand && <p className="text-sm text-muted-foreground uppercase tracking-wider">{product.brand}</p>}
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <p className="text-sm text-muted-foreground">Cod: {product.sku}</p>

            {/* Price */}
            <div className="space-y-1">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold">{formatPrice(activeTierPrice)}</span>
                <span className="text-sm text-muted-foreground">+ IVA</span>
                {showPromo && product.regular_price_ex_vat && (
                  <span className="text-lg text-muted-foreground line-through">{formatPrice(product.regular_price_ex_vat)}</span>
                )}
              </div>
              {product.technical_specs?.qty_per_unit && product.technical_specs.qty_per_unit > 1 && (
                <p className="text-sm text-primary font-medium">{formatPrice(activeTierPrice / product.technical_specs.qty_per_unit)}/pz</p>
              )}
              {showPromo && product.promo_end_date && (
                <p className="text-sm text-red-500 font-medium">Promo fino al {format(new Date(product.promo_end_date), "dd/MM/yyyy", { locale: it })}</p>
              )}
            </div>

            {/* Price tiers table */}
            <PriceTiersTable tiers={priceTiers} currentQuantity={quantity} sellingUnit={sellingUnit} />

            {/* Quantity selector */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Quantità</label>
              <div className="flex items-center gap-3">
                <div className="flex items-center border rounded-md">
                  <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => adjustQuantity(-1)} disabled={quantity <= minQty}>
                    <Minus className="w-4 h-4" />
                  </Button>
                  <span className="w-16 text-center font-medium">{quantity}</span>
                  <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => adjustQuantity(1)}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <span className="text-sm text-muted-foreground">{sellingUnit}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Min. {minQty} {sellingUnit}
                {multipleQty > 1 && ` · Multipli di ${multipleQty}`}
              </p>
            </div>

            {/* Contract restriction notice */}
            {isContractOnly && (
              <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm">
                <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                <p className="text-amber-800">
                  Questo prodotto è riservato ai clienti con un contratto di noleggio attivo. 
                  Accedi con un account associato a un contratto per procedere all'acquisto.
                </p>
              </div>
            )}

            {/* Line total + Add to cart */}
            <div className="flex items-center justify-between pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Totale riga</p>
                <p className="text-xl font-bold">{formatPrice(lineTotal)} <span className="text-sm font-normal text-muted-foreground">+ IVA</span></p>
              </div>
              <Button size="lg" disabled={!isInStock || isObsolete || isDiscontinued || isContractOnly}>
                {isContractOnly ? (
                  <>
                    <Lock className="w-5 h-5 mr-2" />
                    Riservato
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-5 h-5 mr-2" />
                    Aggiungi al carrello
                  </>
                )}
              </Button>
            </div>

            {/* Attributes */}
            {Object.keys(attributes).length > 0 && (
              <div className="space-y-2 pt-4 border-t">
                <h4 className="font-medium text-sm">Specifiche tecniche</h4>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(attributes).map(([key, value]) => (
                    <div key={key} className="flex justify-between text-sm p-2 bg-muted/50 rounded">
                      <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                      <span className="font-medium">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Description */}
            {product.description && (
              <div className="space-y-2 pt-4 border-t">
                <h4 className="font-medium text-sm">Descrizione</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-line">{product.description}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
