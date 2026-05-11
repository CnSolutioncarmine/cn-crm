import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, Plus, Sparkles, Loader2 } from "lucide-react";
import {
  AISalesTraining,
  CreateSalesTrainingInput,
  TRAINING_TYPES,
  SalesTrainingType,
  ProductSuggestion,
  SAMPLE_PHRASES,
} from "@/hooks/useAISalesTraining";
import { ProductSuggestionBuilder } from "./ProductSuggestionBuilder";
import { SalesPhrasesLibrary } from "./SalesPhrasesLibrary";

interface SalesTrainingFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  training?: AISalesTraining | null;
  onSubmit: (data: CreateSalesTrainingInput) => void;
  isLoading?: boolean;
}

export function SalesTrainingFormDialog({
  open,
  onOpenChange,
  training,
  onSubmit,
  isLoading,
}: SalesTrainingFormDialogProps) {
  const [activeTab, setActiveTab] = useState("base");
  const [formData, setFormData] = useState<CreateSalesTrainingInput>({
    name: "",
    description: "",
    training_type: "upsell",
    trigger_keywords: [],
    trigger_context: "",
    response_template: "",
    products_to_suggest: [],
    applies_to_categories: [],
    applies_to_brands: [],
    applies_to_client_tiers: [],
    min_cart_value: 0,
    priority: 0,
    is_active: true,
  });

  const [keywordInput, setKeywordInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [brandInput, setBrandInput] = useState("");
  const [tierInput, setTierInput] = useState("");

  useEffect(() => {
    if (training) {
      setFormData({
        name: training.name,
        description: training.description || "",
        training_type: training.training_type,
        trigger_keywords: training.trigger_keywords || [],
        trigger_context: training.trigger_context || "",
        response_template: training.response_template,
        products_to_suggest: training.products_to_suggest || [],
        applies_to_categories: training.applies_to_categories || [],
        applies_to_brands: training.applies_to_brands || [],
        applies_to_client_tiers: training.applies_to_client_tiers || [],
        min_cart_value: training.min_cart_value || 0,
        priority: training.priority || 0,
        is_active: training.is_active,
      });
    } else {
      setFormData({
        name: "",
        description: "",
        training_type: "upsell",
        trigger_keywords: [],
        trigger_context: "",
        response_template: "",
        products_to_suggest: [],
        applies_to_categories: [],
        applies_to_brands: [],
        applies_to_client_tiers: [],
        min_cart_value: 0,
        priority: 0,
        is_active: true,
      });
    }
  }, [training, open]);

  const addToArray = (field: keyof CreateSalesTrainingInput, value: string, setInput: (v: string) => void) => {
    if (!value.trim()) return;
    const current = formData[field] as string[];
    if (!current.includes(value.trim())) {
      setFormData({ ...formData, [field]: [...current, value.trim()] });
    }
    setInput("");
  };

  const removeFromArray = (field: keyof CreateSalesTrainingInput, value: string) => {
    const current = formData[field] as string[];
    setFormData({ ...formData, [field]: current.filter(v => v !== value) });
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.response_template) return;
    onSubmit(formData);
  };

  const handleSelectPhrase = (phrase: string) => {
    setFormData({ ...formData, response_template: phrase });
    setActiveTab("base");
  };

  const typeInfo = TRAINING_TYPES.find(t => t.value === formData.training_type);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {typeInfo?.icon} {training ? "Modifica" : "Nuova"} Strategia di Vendita
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="base">Base</TabsTrigger>
            <TabsTrigger value="conditions">Condizioni</TabsTrigger>
            <TabsTrigger value="products">Prodotti</TabsTrigger>
            <TabsTrigger value="phrases">Frasi</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 mt-4">
            <div className="pr-4">
              <TabsContent value="base" className="space-y-4 mt-0">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome Strategia *</Label>
                    <Input
                      placeholder="Es: Upsell Toner XL"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tipo *</Label>
                    <Select
                      value={formData.training_type}
                      onValueChange={(v) => setFormData({ ...formData, training_type: v as SalesTrainingType })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TRAINING_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.icon} {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Descrizione</Label>
                  <Textarea
                    placeholder="Descrivi quando e come applicare questa strategia..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Parole Chiave Trigger</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Aggiungi parola chiave..."
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray('trigger_keywords', keywordInput, setKeywordInput))}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => addToArray('trigger_keywords', keywordInput, setKeywordInput)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.trigger_keywords && formData.trigger_keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {formData.trigger_keywords.map((kw) => (
                        <Badge key={kw} variant="secondary" className="gap-1">
                          {kw}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() => removeFromArray('trigger_keywords', kw)}
                          />
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Template Risposta AI *</Label>
                  <Textarea
                    placeholder="Scrivi il template della risposta che l'AI userà..."
                    value={formData.response_template}
                    onChange={(e) => setFormData({ ...formData, response_template: e.target.value })}
                    rows={4}
                  />
                  <p className="text-xs text-muted-foreground">
                    Usa variabili come {"{prodotto}"}, {"{prezzo}"}, {"{sconto}"}, {"{quantità}"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Priorità</Label>
                    <Input
                      type="number"
                      min={0}
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Valore Minimo Carrello (€)</Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      value={formData.min_cart_value}
                      onChange={(e) => setFormData({ ...formData, min_cart_value: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="conditions" className="space-y-4 mt-0">
                <div className="space-y-2">
                  <Label>Applica a Categorie</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Nome categoria..."
                      value={categoryInput}
                      onChange={(e) => setCategoryInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray('applies_to_categories', categoryInput, setCategoryInput))}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => addToArray('applies_to_categories', categoryInput, setCategoryInput)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.applies_to_categories && formData.applies_to_categories.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {formData.applies_to_categories.map((cat) => (
                        <Badge key={cat} variant="outline" className="gap-1">
                          {cat}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() => removeFromArray('applies_to_categories', cat)}
                          />
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Applica a Marche</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Nome marca..."
                      value={brandInput}
                      onChange={(e) => setBrandInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray('applies_to_brands', brandInput, setBrandInput))}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => addToArray('applies_to_brands', brandInput, setBrandInput)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.applies_to_brands && formData.applies_to_brands.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {formData.applies_to_brands.map((brand) => (
                        <Badge key={brand} variant="outline" className="gap-1">
                          {brand}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() => removeFromArray('applies_to_brands', brand)}
                          />
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Applica a Tier Cliente</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Es: gold, silver, premium..."
                      value={tierInput}
                      onChange={(e) => setTierInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addToArray('applies_to_client_tiers', tierInput, setTierInput))}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => addToArray('applies_to_client_tiers', tierInput, setTierInput)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {formData.applies_to_client_tiers && formData.applies_to_client_tiers.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {formData.applies_to_client_tiers.map((tier) => (
                        <Badge key={tier} variant="outline" className="gap-1">
                          {tier}
                          <X
                            className="h-3 w-3 cursor-pointer"
                            onClick={() => removeFromArray('applies_to_client_tiers', tier)}
                          />
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Contesto di Applicazione</Label>
                  <Textarea
                    placeholder="Descrivi in quali situazioni applicare questa strategia..."
                    value={formData.trigger_context || ""}
                    onChange={(e) => setFormData({ ...formData, trigger_context: e.target.value })}
                    rows={3}
                  />
                </div>
              </TabsContent>

              <TabsContent value="products" className="mt-0">
                <ProductSuggestionBuilder
                  value={formData.products_to_suggest || []}
                  onChange={(products) => setFormData({ ...formData, products_to_suggest: products })}
                />
              </TabsContent>

              <TabsContent value="phrases" className="mt-0">
                <SalesPhrasesLibrary onSelectPhrase={handleSelectPhrase} />
              </TabsContent>
            </div>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || !formData.name || !formData.response_template}>
            {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {training ? "Salva Modifiche" : "Crea Strategia"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
