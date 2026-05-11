import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Package, Plus, X, Search, Percent } from "lucide-react";
import { ProductSuggestion } from "@/hooks/useAISalesTraining";

interface ProductSuggestionBuilderProps {
  value: ProductSuggestion[];
  onChange: (suggestions: ProductSuggestion[]) => void;
}

export function ProductSuggestionBuilder({ value, onChange }: ProductSuggestionBuilderProps) {
  const [addMode, setAddMode] = useState<'sku' | 'category' | 'brand' | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [discountPercent, setDiscountPercent] = useState<number>(0);

  const handleAdd = () => {
    if (!inputValue.trim() || !addMode) return;

    const newSuggestion: ProductSuggestion = {
      [addMode]: inputValue.trim(),
      discount_percent: discountPercent > 0 ? discountPercent : undefined,
    };

    onChange([...value, newSuggestion]);
    setInputValue("");
    setDiscountPercent(0);
    setAddMode(null);
  };

  const handleRemove = (index: number) => {
    const updated = value.filter((_, i) => i !== index);
    onChange(updated);
  };

  const getSuggestionLabel = (suggestion: ProductSuggestion): string => {
    if (suggestion.sku) return `SKU: ${suggestion.sku}`;
    if (suggestion.category) return `Categoria: ${suggestion.category}`;
    if (suggestion.brand) return `Marca: ${suggestion.brand}`;
    if (suggestion.name) return suggestion.name;
    return "Prodotto";
  };

  const getSuggestionType = (suggestion: ProductSuggestion): 'sku' | 'category' | 'brand' => {
    if (suggestion.sku) return 'sku';
    if (suggestion.category) return 'category';
    return 'brand';
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Package className="h-4 w-4" />
          Prodotti da Suggerire
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current suggestions */}
        {value.length > 0 && (
          <ScrollArea className="max-h-[150px]">
            <div className="space-y-2">
              {value.map((suggestion, idx) => (
                <div 
                  key={idx}
                  className="flex items-center gap-2 p-2 rounded-lg bg-muted/50"
                >
                  <Badge variant="outline" className="capitalize">
                    {getSuggestionType(suggestion)}
                  </Badge>
                  <span className="flex-1 text-sm font-medium">
                    {getSuggestionLabel(suggestion)}
                  </span>
                  {suggestion.discount_percent && (
                    <Badge variant="secondary" className="text-xs">
                      <Percent className="h-3 w-3 mr-1" />
                      -{suggestion.discount_percent}%
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => handleRemove(idx)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}

        {/* Add mode selection */}
        {!addMode ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddMode('sku')}
            >
              <Plus className="h-4 w-4 mr-1" />
              Per SKU
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddMode('category')}
            >
              <Plus className="h-4 w-4 mr-1" />
              Per Categoria
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddMode('brand')}
            >
              <Plus className="h-4 w-4 mr-1" />
              Per Marca
            </Button>
          </div>
        ) : (
          <div className="space-y-3 p-3 rounded-lg border">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium capitalize">
                Aggiungi per {addMode === 'sku' ? 'SKU' : addMode === 'category' ? 'Categoria' : 'Marca'}
              </Label>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setAddMode(null)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
            
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder={
                    addMode === 'sku' ? "Inserisci SKU prodotto" :
                    addMode === 'category' ? "Nome categoria" :
                    "Nome marca"
                  }
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                />
              </div>
              <div className="w-24">
                <Input
                  type="number"
                  placeholder="Sconto %"
                  min={0}
                  max={100}
                  value={discountPercent || ""}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                />
              </div>
            </div>
            
            <Button onClick={handleAdd} size="sm" className="w-full">
              <Plus className="h-4 w-4 mr-1" />
              Aggiungi
            </Button>
          </div>
        )}

        {value.length === 0 && !addMode && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun prodotto configurato. Aggiungi prodotti specifici, categorie o marche da suggerire.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
