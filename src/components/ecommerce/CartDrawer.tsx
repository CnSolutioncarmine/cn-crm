import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { ShoppingCart, Trash2, Minus, Plus, Package, Star, Weight } from "lucide-react";
import { useEcommerceCart, CartItem } from "@/hooks/useEcommerceCart";
import { useNavigate } from "react-router-dom";
import { useEcommerceSettings } from "@/hooks/useEcommerceSettings";
import { calculateEstimatedPoints, formatPoints } from "@/hooks/useLoyalty";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const formatPrice = (price: number) => {
  return new Intl.NumberFormat("it-IT", {
    style: "currency",
    currency: "EUR",
  }).format(price);
};

interface CartItemRowProps {
  item: CartItem;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

function CartItemRow({ item, onUpdateQuantity, onRemove }: CartItemRowProps) {
  const { product, quantity } = item;
  const minQty = product.technical_specs?.min_qty || 1;
  const multipleQty = product.technical_specs?.multiple_qty || 1;
  const step = multipleQty > 1 ? multipleQty : 1;
  const priceExVat = product.price_ex_vat || 0;
  const lineTotal = priceExVat * quantity;

  return (
    <div className="flex gap-3 py-3">
      {/* Image */}
      <div className="w-16 h-16 bg-muted rounded-md flex items-center justify-center overflow-hidden shrink-0">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-contain p-1"
          />
        ) : (
          <Package className="w-6 h-6 text-muted-foreground/30" />
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-medium line-clamp-2">{product.name}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">
          {formatPrice(priceExVat)} + IVA cad.
        </p>

        {/* Quantity controls */}
        <div className="flex items-center gap-2 mt-2">
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={() => onUpdateQuantity(product.id, quantity - step)}
            disabled={quantity <= minQty}
          >
            <Minus className="w-3 h-3" />
          </Button>
          <span className="text-sm w-8 text-center">{quantity}</span>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={() => onUpdateQuantity(product.id, quantity + step)}
          >
            <Plus className="w-3 h-3" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 ml-auto text-destructive hover:text-destructive"
            onClick={() => onRemove(product.id)}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Line total */}
      <div className="text-right shrink-0">
        <p className="text-sm font-medium">{formatPrice(lineTotal)}</p>
        <p className="text-xs text-muted-foreground">+ IVA</p>
      </div>
    </div>
  );
}

export function CartDrawer() {
  const navigate = useNavigate();
  const { items, totals, updateQuantity, removeFromCart, clearCart, isEmpty } =
    useEcommerceCart();
  const { data: settings } = useEcommerceSettings();
  const [floorDelivery, setFloorDelivery] = useState(false);

  // Calculate estimated loyalty points based on imponibile (subtotal ex VAT)
  const loyaltyEnabled = settings?.loyalty_enabled ?? false;
  const pointsPerEuro = settings?.points_per_euro ?? 1;
  // Points are calculated on imponibile (subtotal without VAT)
  const estimatedPoints = loyaltyEnabled 
    ? calculateEstimatedPoints(totals.subtotal, pointsPerEuro) 
    : 0;

  // Fetch floor delivery tiers based on weight
  const { data: floorDeliveryCost } = useQuery({
    queryKey: ["floor-delivery-cost", totals.totalWeight],
    queryFn: async () => {
      if (totals.totalWeight <= 0) return null;
      const { data } = await supabase
        .from("ecommerce_shipping_cost_tiers")
        .select("sell_price, label")
        .eq("tier_type", "floor_delivery")
        .eq("is_active", true)
        .lte("min_value", totals.totalWeight)
        .order("sort_order");
      if (!data || data.length === 0) return null;
      // Find tier where weight is within range
      const tier = data[data.length - 1]; // last matching tier (highest min_value <= weight)
      return { sellPrice: tier.sell_price, label: tier.label };
    },
    enabled: totals.totalWeight > 0,
  });

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="relative">
          <ShoppingCart className="w-5 h-5" />
          {totals.itemCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
              {totals.itemCount}
            </Badge>
          )}
        </Button>
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-lg flex flex-col">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Carrello ({totals.itemCount} articoli)
          </SheetTitle>
        </SheetHeader>

        {isEmpty ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <ShoppingCart className="w-16 h-16 text-muted-foreground/30 mb-4" />
            <h3 className="font-medium">Il tuo carrello è vuoto</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Aggiungi prodotti per iniziare
            </p>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="divide-y">
                {items.map((item) => (
                  <CartItemRow
                    key={item.product.id}
                    item={item}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeFromCart}
                  />
                ))}
              </div>
            </ScrollArea>

            <div className="pt-4 space-y-4">
              <Separator />

              {/* Totals */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Imponibile</span>
                  <span>{formatPrice(totals.subtotal)}</span>
                </div>
                {totals.totalWeight > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Weight className="w-3 h-3" /> Peso totale
                    </span>
                    <span>{totals.totalWeight.toFixed(2)} kg</span>
                  </div>
                )}
                {floorDeliveryCost && (
                  <div className="flex items-center justify-between text-sm">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={floorDelivery}
                        onCheckedChange={(checked) => setFloorDelivery(!!checked)}
                      />
                      <span className="text-muted-foreground">Consegna al piano</span>
                    </label>
                    <span className={floorDelivery ? '' : 'text-muted-foreground'}>
                      +{formatPrice(floorDeliveryCost.sellPrice)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    IVA ({totals.vatRate}%)
                  </span>
                  <span>{formatPrice(totals.vatAmount)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium text-lg">
                  <span>Totale</span>
                  <span>{formatPrice(totals.total)}</span>
                </div>
              </div>

              {/* Loyalty points preview */}
              {loyaltyEnabled && estimatedPoints > 0 && (
                <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg border border-primary/20">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-primary fill-primary" />
                    <span className="text-sm font-medium text-primary">
                      Guadagnerai
                    </span>
                  </div>
                  <span className="font-bold text-primary">
                    +{formatPoints(estimatedPoints)} punti
                  </span>
                </div>
              )}

              <SheetFooter className="flex-col gap-2 sm:flex-col">
                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => navigate("/checkout")}
                >
                  Procedi al Checkout
                </Button>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={clearCart}
                >
                  Svuota carrello
                </Button>
              </SheetFooter>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
