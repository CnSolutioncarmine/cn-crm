import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Package,
  Image as ImageIcon,
  Search,
  Loader2,
  Edit,
  BarChart3,
  List,
  History,
  TrendingDown,
  RefreshCw,
  Info,
  Film,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { Product, TechnicalSpecs } from "@/hooks/useProducts";
import { ProductAvailabilityBadge } from "@/components/products/ProductAvailabilityBadge";
import { ProductOriginBadge } from "@/components/products/ProductOriginBadge";
import { ProductAttributes } from "@/components/products/ProductAttributes";
import { ProductPriceHistory } from "@/components/products/ProductPriceHistory";
import { ProductCompetitorPrices } from "@/components/products/ProductCompetitorPrices";
import { ProductSuggestedPrice } from "@/components/products/ProductSuggestedPrice";
import { ProductPriceChangeHistory } from "@/components/products/ProductPriceChangeHistory";
import { ProductImageGallery } from "@/components/products/ProductImageGallery";
import { ProductDocuments } from "@/components/products/ProductDocuments";
import { ProductVideo } from "@/components/products/ProductVideo";
import { useCompetitorPrices } from "@/hooks/useCompetitorPrices";
import { useCalculatedSalePrice } from "@/hooks/useCalculatedSalePrice";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchingImage, setSearchingImage] = useState(false);
  const [priceHistoryKey, setPriceHistoryKey] = useState(0);
  const [refreshingPrice, setRefreshingPrice] = useState(false);

  // Calculated sale price from price list rules
  const { data: calculatedPrice, isLoading: priceCalculating, refetch: refetchPrice } = useCalculatedSalePrice(product);

  // Competitor prices hook
  const {
    competitorPrices,
    pricingConfig,
    weeklyData,
    loading: pricesLoading,
    searching: pricesSearching,
    searchPrices,
    updatePricingConfig,
    applySuggestedPrice,
  } = useCompetitorPrices(
    id,
    product ? {
      sku: product.sku || undefined,
      ean: product.ean || undefined,
      brand: product.brand || undefined,
      model: product.model || undefined,
      name: product.name,
      purchasePrice: Number(product.purchase_price) || 0,
    } : undefined
  );

  // Force refresh pricing from ecommerce-catalog edge function
  const refreshEcommercePrice = async () => {
    if (!product) return;
    setRefreshingPrice(true);
    
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const response = await fetch(
        `${supabaseUrl}/functions/v1/ecommerce-catalog?company_id=${product.company_id}&search=${product.sku}&limit=1&refresh=true`
      );
      
      if (!response.ok) throw new Error("Errore API");
      
      const data = await response.json();
      
      if (data.products?.[0]) {
        const apiProduct = data.products[0];
        toast.success(
          `Prezzo ricalcolato: €${apiProduct.price_ex_vat.toFixed(2)} + IVA` +
          (apiProduct.has_custom_price ? " (regola listino applicata)" : " (markup default)")
        );
        // Refetch calculated price hook
        refetchPrice();
      } else {
        toast.warning("Prodotto non trovato nell'API e-commerce");
      }
    } catch (err) {
      console.error("Price refresh error:", err);
      toast.error("Errore nell'aggiornamento del prezzo");
    } finally {
      setRefreshingPrice(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProduct();
    }
  }, [id]);

  // Auto-sync: aggiorna recommended_sale_price nel DB quando il prezzo calcolato differisce
  // Skip per prodotti manuali (SKU che inizia con RISMA) - mantengono il prezzo impostato manualmente
  useEffect(() => {
    if (!product || !calculatedPrice || priceCalculating) return;
    // Prodotti manuali: non sovrascrivere il prezzo
    if (product.sku && product.sku.toUpperCase().startsWith('RISMA')) return;
    const storedPrice = Number(product.recommended_sale_price) || 0;
    const calcPrice = calculatedPrice.priceExVat;
    // Se la differenza è > 1 centesimo, aggiorna il DB silenziosamente
    if (Math.abs(calcPrice - storedPrice) >= 0.01) {
      console.log(`[price-sync] Aggiornamento prezzo ${product.sku}: ${storedPrice} → ${calcPrice} (${calculatedPrice.ruleType}:${calculatedPrice.ruleValue})`);
      supabase
        .from("products")
        .update({ recommended_sale_price: calcPrice })
        .eq("id", product.id)
        .then(({ error }) => {
          if (!error) {
            // Aggiorna lo state locale per evitare loop
            setProduct(prev => prev ? { ...prev, recommended_sale_price: calcPrice } : prev);
          }
        });
    }
  }, [calculatedPrice, priceCalculating, product?.id]);

  const fetchProduct = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      toast.error("Errore nel caricamento del prodotto");
      navigate("/prodotti");
      return;
    }

    setProduct(data as Product);
    setLoading(false);
  };

  const searchImage = async () => {
    if (!product) return;
    setSearchingImage(true);

    try {
      const specs = parseTechnicalSpecs() as TechnicalSpecs & { ean?: string };
      
      const { data, error } = await supabase.functions.invoke("search-product-image", {
        body: {
          productId: product.id,
          brand: product.brand,
          model: product.model,
          sku: product.sku,
          ean: product.ean || specs?.ean,
          name: product.name,
          category: product.product_category,
        },
      });

      if (error) throw error;

      if (data?.success && data?.imageUrl) {
        setProduct((prev) => prev ? { ...prev, image_url: data.imageUrl } : null);
        toast.success(`Immagine trovata (score: ${data.score || 'N/A'})!`);
      } else {
        toast.error(data?.error || "Nessuna immagine trovata");
      }
    } catch (err) {
      console.error("Image search error:", err);
      toast.error("Errore nella ricerca dell'immagine");
    } finally {
      setSearchingImage(false);
    }
  };

  const parseTechnicalSpecs = (): TechnicalSpecs | null => {
    if (!product?.technical_specs) return null;
    try {
      return typeof product.technical_specs === "string"
        ? JSON.parse(product.technical_specs)
        : product.technical_specs;
    } catch {
      return null;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80 lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (!product) return null;

  const specs = parseTechnicalSpecs();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/prodotti")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{product.name}</h1>
            <div className="flex items-center gap-2 mt-1 text-muted-foreground">
              {product.sku && <span>SKU: {product.sku}</span>}
              {product.ean && <span>• EAN: {product.ean}</span>}
            </div>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate(`/prodotti`, { state: { editProductId: product.id } })}>
          <Edit className="h-4 w-4 mr-2" />
          Modifica
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product Image Gallery */}
        <Card>
          <CardContent className="p-4">
            <ProductImageGallery
              mainImage={product.image_url}
              images={(product as unknown as { image_urls?: string[] }).image_urls}
              productName={product.name}
            />
            {!product.image_url && (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-3"
                onClick={searchImage}
                disabled={searchingImage}
              >
                {searchingImage ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Search className="h-4 w-4 mr-2" />
                )}
                Cerca immagine
              </Button>
            )}
            {product.image_url && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full mt-2"
                onClick={searchImage}
                disabled={searchingImage}
              >
                {searchingImage ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Search className="h-4 w-4 mr-2" />
                )}
                Cerca nuova immagine
              </Button>
            )}
            
            {/* Documents Section */}
            <div className="mt-4">
              <ProductDocuments
                datasheetUrl={product.datasheet_url}
                safetyDatasheetUrl={(product as unknown as { safety_datasheet_url?: string }).safety_datasheet_url}
                manualUrl={(product as unknown as { manual_url?: string }).manual_url}
              />
            </div>
            
            {/* Video Section */}
            <div className="mt-4">
              <ProductVideo
                videoUrl={(product as unknown as { video_url?: string }).video_url}
                productName={product.name}
              />
            </div>
          </CardContent>
        </Card>

        {/* Product Info */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Informazioni Prodotto
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                {/* New Product Badge - valid for 7 days */}
                {product.is_new && product.marked_new_at && (
                  new Date().getTime() - new Date(product.marked_new_at).getTime() < 7 * 24 * 60 * 60 * 1000
                ) && (
                  <Badge className="bg-green-500 hover:bg-green-600 text-white gap-1">
                    ✨ Nuovo
                  </Badge>
                )}
                
                {/* Promo Badge */}
                {product.is_promo && product.promo_end_date && (
                  <Badge className="bg-red-500 hover:bg-red-600 text-white gap-1">
                    🏷️ In Promo
                    {product.promo_end_date && (
                      <span className="text-xs opacity-80">
                        (fino al {format(new Date(product.promo_end_date), "dd/MM", { locale: it })})
                      </span>
                    )}
                  </Badge>
                )}
                
                <ProductAvailabilityBadge
                  stockQuantity={product.stock_quantity}
                  isManual={product.is_manual}
                  productStatus={product.product_status}
                  nextArrivalDate={product.next_arrival_date}
                />
                <ProductOriginBadge isManual={product.is_manual} />
                {!product.is_manual && product.ftp_last_sync && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <RefreshCw className="h-3 w-3" />
                    Sync: {format(new Date(product.ftp_last_sync), "dd MMM yyyy HH:mm", { locale: it })}
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Marca</p>
                <p className="font-medium">{product.brand || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Modello</p>
                <p className="font-medium">{product.model || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Categoria</p>
                <p className="font-medium">{specs?.category_name || product.product_category}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Gruppo</p>
                <p className="font-medium">{specs?.group_name || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Sottogruppo</p>
                <p className="font-medium">{specs?.subgroup_name || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Giacenza</p>
                <p className="font-medium">{product.stock_quantity} pz</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Prezzo Acquisto + IVA</p>
                <p className="font-medium">
                  € {Number(product.purchase_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                </p>
                {specs?.qty_per_unit && specs.qty_per_unit > 1 && (
                  <p className="text-xs text-muted-foreground">
                    € {(Number(product.purchase_price) / specs.qty_per_unit).toLocaleString("it-IT", { minimumFractionDigits: 2 })}/pz
                  </p>
                )}
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <p className="text-sm text-muted-foreground">Prezzo Vendita + IVA</p>
                  {calculatedPrice && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="h-3 w-3 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>
                            Markup {calculatedPrice.markupPercent}% 
                            {calculatedPrice.ruleType !== 'default' && (
                              <span className="text-muted-foreground">
                                {' '}({calculatedPrice.ruleType}: {calculatedPrice.ruleValue === '__ALL__' ? 'Tutte' : calculatedPrice.ruleValue})
                              </span>
                            )}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-primary">
                    {priceCalculating ? (
                      <Loader2 className="h-4 w-4 animate-spin inline" />
                    ) : calculatedPrice ? (
                      <>€ {calculatedPrice.priceExVat.toLocaleString("it-IT", { minimumFractionDigits: 2 })} <span className="text-xs text-muted-foreground">+ IVA</span></>
                    ) : (
                      <>€ {Number(product.recommended_sale_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}</>
                    )}
                  </p>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={refreshEcommercePrice}
                          disabled={refreshingPrice}
                        >
                          {refreshingPrice ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Ricalcola prezzo e-commerce (pulisce cache)</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                {/* Unit price when qty_per_unit > 1 */}
                {specs?.qty_per_unit && specs.qty_per_unit > 1 && calculatedPrice && (
                  <p className="text-sm text-primary font-medium">
                    € {(calculatedPrice.priceExVat / specs.qty_per_unit).toLocaleString("it-IT", { minimumFractionDigits: 2 })}/pz
                  </p>
                )}
              </div>

              {/* Status, Promo & Arrival Section */}
              <div className="col-span-2 md:col-span-3 border-t pt-4 mt-2">
                <p className="text-sm font-medium text-muted-foreground mb-3">Stato e Disponibilità</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Stato Prodotto</p>
                    <p className="font-medium">
                      {product.product_status === 'obsolete' ? (
                        <span className="text-destructive">⚠️ Obsoleto</span>
                      ) : product.product_status === 'discontinued' ? (
                        <span className="text-destructive">⚠️ Fuori produzione</span>
                      ) : product.product_status === 'on_order' ? (
                        <span className="text-warning">🚚 In ordinazione</span>
                      ) : (
                        <span className="text-success">✓ Disponibile</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Prossimo Arrivo</p>
                    <p className="font-medium">
                      {product.next_arrival_date ? (
                        <span className="text-blue-600">
                          🚚 {format(new Date(product.next_arrival_date), "dd MMM yyyy", { locale: it })}
                        </span>
                      ) : (
                        "-"
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">In Promozione</p>
                    <p className="font-medium">
                      {product.is_promo ? (
                        <span className="text-red-600">
                          🏷️ Sì
                          {product.promo_end_date && (
                            <span className="text-xs text-muted-foreground ml-1">
                              (fino al {format(new Date(product.promo_end_date), "dd/MM/yyyy", { locale: it })})
                            </span>
                          )}
                        </span>
                      ) : (
                        "No"
                      )}
                    </p>
                  </div>
                  {product.is_promo && product.promo_purchase_price && (
                    <div>
                      <p className="text-xs text-muted-foreground">Prezzo Acquisto Promo + IVA</p>
                      <p className="font-medium text-red-600">
                        € {Number(product.promo_purchase_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                        {product.regular_purchase_price && (
                          <span className="text-muted-foreground line-through ml-2 text-sm">
                            € {Number(product.regular_purchase_price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-muted-foreground">Profilo Fornitore</p>
                    <p className="font-medium">
                      {(product as any).supplier_profile === 'DIRECT' ? (
                        <span className="text-blue-600">📦 Direct (Drop Ship)</span>
                      ) : (product as any).supplier_profile === 'SELLOUT' ? (
                        <span className="text-orange-600">🏷️ Sellout</span>
                      ) : (product as any).supplier_profile === 'OBSOLETE' ? (
                        <span className="text-destructive">⚠️ Obsoleto</span>
                      ) : (product as any).supplier_profile === 'ONORDER' ? (
                        <span className="text-yellow-600">🚚 Su Ordinazione</span>
                      ) : (product as any).supplier_profile === 'STOCK' ? (
                        <span className="text-success">✓ Stock</span>
                      ) : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Trasporto Dedicato</p>
                    <p className="font-medium">
                      {(product as any).dedicated_transport ? (
                        <span className="text-orange-600">🚛 Sì</span>
                      ) : (
                        <span>No</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {/* Selling Unit Section - 4 distinct fields */}
              <div className="col-span-2 md:col-span-3 border-t pt-4 mt-2">
                <p className="text-sm font-medium text-muted-foreground mb-3">Informazioni Unità di Vendita</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Unità Vendita</p>
                    <p className="font-medium">{specs?.selling_unit || "PZ"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Pz per Unità</p>
                    <p className="font-medium">{specs?.qty_per_unit || 1}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Qta Minima</p>
                    <p className="font-medium">{specs?.min_qty || 1}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Multipli</p>
                    <p className="font-medium">{specs?.multiple_qty || 1}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Descriptions Section */}
            {(product.short_description || product.detailed_description || product.description) && (
              <div className="mt-4 pt-4 border-t space-y-4">
                {/* Short Description */}
                {product.short_description && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Descrizione Breve</p>
                    <p className="text-sm bg-muted/30 rounded-md p-3">{product.short_description}</p>
                  </div>
                )}
                
                {/* Detailed Description */}
                {(product.detailed_description || product.description) && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Descrizione Dettagliata</p>
                    <p className="text-sm whitespace-pre-line">
                      {product.detailed_description || product.description}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="attributes" className="w-full">
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-max sm:w-auto inline-flex">
            <TabsTrigger value="attributes" className="gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3">
              <List className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden xs:inline">Attributi</span>
              <span className="xs:hidden">Attr.</span>
            </TabsTrigger>
            <TabsTrigger value="purchase-history" className="gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3">
              <History className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Storico Acquisti</span>
              <span className="sm:hidden">Acquisti</span>
            </TabsTrigger>
            <TabsTrigger value="sale-history" className="gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3">
              <BarChart3 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Storico Vendite</span>
              <span className="sm:hidden">Vendite</span>
            </TabsTrigger>
            <TabsTrigger value="competitor-prices" className="gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3">
              <TrendingDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Prezzi Concorrenti</span>
              <span className="sm:hidden">Concorr.</span>
            </TabsTrigger>
            <TabsTrigger value="media" className="gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3">
              <Film className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Media</span>
              <span className="sm:hidden">Media</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="attributes">
          <ProductAttributes 
            specs={specs} 
            productEan={product.ean} 
            productId={product.id}
            onEanFound={() => fetchProduct()}
          />
        </TabsContent>

        <TabsContent value="purchase-history">
          <ProductPriceHistory productId={product.id} type="purchase" />
        </TabsContent>

        <TabsContent value="sale-history">
          <ProductPriceHistory productId={product.id} type="sale" />
        </TabsContent>

        <TabsContent value="competitor-prices">
          <div className="space-y-4 sm:space-y-6">
            <ProductSuggestedPrice
              purchasePrice={Number(product.purchase_price) || 0}
              currentSalePrice={Number(product.recommended_sale_price) || 0}
              pricingConfig={pricingConfig}
              loading={pricesLoading}
              searching={pricesSearching}
              onSearch={searchPrices}
              onUpdateConfig={updatePricingConfig}
              onApplySuggested={async () => {
                await applySuggestedPrice();
                setPriceHistoryKey(prev => prev + 1);
                fetchProduct(); // Refresh product data
              }}
            />
            <ProductPriceChangeHistory productId={product.id} refreshKey={priceHistoryKey} />
            <ProductCompetitorPrices
              prices={competitorPrices}
              weeklyData={weeklyData}
              loading={pricesLoading}
              searching={pricesSearching}
              onSearch={searchPrices}
            />
          </div>
        </TabsContent>

        <TabsContent value="media">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Full Gallery */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ImageIcon className="h-4 w-4" />
                  Galleria Immagini
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ProductImageGallery
                  mainImage={product.image_url}
                  images={(product as unknown as { image_urls?: string[] }).image_urls}
                  productName={product.name}
                />
              </CardContent>
            </Card>
            
            {/* Documents and Video */}
            <div className="space-y-4">
              <ProductDocuments
                datasheetUrl={product.datasheet_url}
                safetyDatasheetUrl={(product as unknown as { safety_datasheet_url?: string }).safety_datasheet_url}
                manualUrl={(product as unknown as { manual_url?: string }).manual_url}
              />
              <ProductVideo
                videoUrl={(product as unknown as { video_url?: string }).video_url}
                productName={product.name}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
