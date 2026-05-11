import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TechnicalSpecs } from "@/hooks/useProducts";
import { Barcode, Search, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ProductAttributesProps {
  specs: TechnicalSpecs | null;
  productEan?: string | null;
  productId?: string;
  onEanFound?: (ean: string) => void;
}

const FILTER_LABELS: Record<string, string> = {
  colore: "Colore",
  formato: "Formato",
  grammatura: "Grammatura",
  materiale: "Materiale",
  quantita: "Quantità",
  tipo: "Tipo",
  marca: "Marca",
  modello: "Modello",
  capacita: "Capacità",
  compatibilita: "Compatibilità",
};

export function ProductAttributes({ specs, productEan, productId, onEanFound }: ProductAttributesProps) {
  const [searchingEan, setSearchingEan] = useState(false);

  const handleSearchEan = async () => {
    if (!productId) return;
    
    setSearchingEan(true);
    try {
      const { data, error } = await supabase.functions.invoke('ean-lookup', {
        body: { product_ids: [productId], max_products: 1 },
      });

      if (error) throw error;

      if (data?.results?.[0]?.ean) {
        toast.success(`EAN trovato: ${data.results[0].ean}`);
        onEanFound?.(data.results[0].ean);
      } else {
        toast.info('Nessun EAN trovato per questo prodotto');
      }
    } catch (error) {
      console.error('EAN lookup error:', error);
      toast.error('Errore nella ricerca EAN');
    } finally {
      setSearchingEan(false);
    }
  };
  if (!specs) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Nessun attributo disponibile per questo prodotto.
        </CardContent>
      </Card>
    );
  }

  const { attributes, filters, dimensions, ean, ean_box, ean_package } = specs as TechnicalSpecs & {
    dimensions?: { width?: number; depth?: number; height?: number; weight?: number };
    ean?: string;
    ean_box?: string;
    ean_package?: string;
  };

  const hasAttributes = attributes && Object.keys(attributes).length > 0;
  const hasFilters = filters && Object.keys(filters).length > 0;
  const hasDimensions = dimensions && (dimensions.width || dimensions.height || dimensions.depth || dimensions.weight);
  
  // Check for any EAN code - prioritize productEan, then ean from specs, then box/package
  const eanUnitaVendita = productEan || ean || null;
  const hasEanCodes = eanUnitaVendita || ean_box || ean_package;

  // Show search EAN card if no EAN codes and productId is available
  if (!hasAttributes && !hasFilters && !hasDimensions && !hasEanCodes) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground mb-4">Nessun attributo disponibile per questo prodotto.</p>
          {productId && (
            <Button 
              variant="outline" 
              onClick={handleSearchEan}
              disabled={searchingEan}
            >
              {searchingEan ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Search className="h-4 w-4 mr-2" />
              )}
              Cerca EAN online
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Codici a Barre - Always show section, with search button if missing */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-lg">
            <span className="flex items-center gap-2">
              <Barcode className="h-5 w-5" />
              Codici a Barre
            </span>
            {!hasEanCodes && productId && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={handleSearchEan}
                disabled={searchingEan}
              >
                {searchingEan ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {hasEanCodes ? (
            <div className="space-y-3">
              {eanUnitaVendita && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">EAN Unità Vendita</span>
                  <Badge variant="secondary" className="font-mono">{eanUnitaVendita}</Badge>
                </div>
              )}
              {ean_box && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">EAN Scatola</span>
                  <Badge variant="outline" className="font-mono">{ean_box}</Badge>
                </div>
              )}
              {ean_package && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">EAN Imballo</span>
                  <Badge variant="outline" className="font-mono">{ean_package}</Badge>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground mb-3">Nessun codice EAN disponibile</p>
              {productId && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={handleSearchEan}
                  disabled={searchingEan}
                >
                  {searchingEan ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4 mr-2" />
                  )}
                  Cerca EAN online
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filtri principali */}
      {hasFilters && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Caratteristiche</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(filters).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    {FILTER_LABELS[key] || key}
                  </span>
                  <Badge variant="outline">{value}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dimensioni */}
      {hasDimensions && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Dimensioni e Peso</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {dimensions.width && dimensions.width > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground">Larghezza</p>
                  <p className="font-medium">{dimensions.width} mm</p>
                </div>
              )}
              {dimensions.depth && dimensions.depth > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground">Profondità</p>
                  <p className="font-medium">{dimensions.depth} mm</p>
                </div>
              )}
              {dimensions.height && dimensions.height > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground">Altezza</p>
                  <p className="font-medium">{dimensions.height} mm</p>
                </div>
              )}
              {dimensions.weight && dimensions.weight > 0 && (
                <div>
                  <p className="text-sm text-muted-foreground">Peso</p>
                  <p className="font-medium">{dimensions.weight} kg</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Attributi estesi */}
      {hasAttributes && (
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Attributi Tecnici</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Object.entries(attributes).map(([key, value]) => (
                <div key={key} className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">{key}</p>
                  <p className="text-sm font-medium truncate" title={value}>
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
