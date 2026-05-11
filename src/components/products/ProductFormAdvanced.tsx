import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Upload, Link, X, Plus, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_CATEGORY_LABELS, getCategoryOptions } from "@/lib/productCategoryLabels";
import { CascadingCategorySelect } from "./CascadingCategorySelect";
import { ProductPriceTiersEditor } from "./ProductPriceTiersEditor";
import { useIsMobile } from "@/hooks/use-mobile";

interface TechnicalSpecs {
  category_name?: string;
  group_name?: string;
  subgroup_name?: string;
  attributes?: Record<string, string>;
  filters?: Record<string, string>;
  min_qty?: number;
  qty_per_unit?: number;
  selling_unit?: string;
}

interface ProductFormData {
  name: string;
  description: string;
  sku: string;
  product_category: string;
  brand: string;
  model: string;
  image_url: string;
  purchase_price: number;
  recommended_sale_price: number;
  stock_quantity: number;
  is_active: boolean;
  is_manual: boolean;
  notes: string;
  technical_specs: TechnicalSpecs;
}

interface ProductFormAdvancedProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: any;
  onSubmit: (data: ProductFormData) => void;
  isLoading?: boolean;
}

const FILTER_ATTRIBUTES = [
  { key: "colore", label: "Colore" },
  { key: "formato", label: "Formato" },
  { key: "grammatura", label: "Grammatura" },
  { key: "materiale", label: "Materiale" },
  { key: "punta", label: "Punta" },
  { key: "capacita", label: "Capacità" },
  { key: "fogli", label: "Fogli" },
  { key: "dimensione", label: "Dimensione" },
];

const defaultFormData: ProductFormData = {
  name: "",
  description: "",
  sku: "",
  product_category: "cancelleria",
  brand: "",
  model: "",
  image_url: "",
  purchase_price: 0,
  recommended_sale_price: 0,
  stock_quantity: 0,
  is_active: true,
  is_manual: true,
  notes: "",
  technical_specs: {
    category_name: "",
    group_name: "",
    subgroup_name: "",
    attributes: {},
    filters: {},
  },
};

export function ProductFormAdvanced({
  open,
  onOpenChange,
  product,
  onSubmit,
  isLoading = false,
}: ProductFormAdvancedProps) {
  const [formData, setFormData] = useState<ProductFormData>(defaultFormData);
  const [uploading, setUploading] = useState(false);
  const [imageMode, setImageMode] = useState<"upload" | "url">("url");
  const isMobile = useIsMobile();
  const [newAttributeKey, setNewAttributeKey] = useState("");
  const [newAttributeValue, setNewAttributeValue] = useState("");

  useEffect(() => {
    if (product) {
      const techSpecs = typeof product.technical_specs === "string" 
        ? JSON.parse(product.technical_specs || "{}") 
        : product.technical_specs || {};
      
      setFormData({
        name: product.name || "",
        description: product.description || "",
        sku: product.sku || "",
        product_category: product.product_category || "cancelleria",
        brand: product.brand || "",
        model: product.model || "",
        image_url: product.image_url || "",
        purchase_price: product.purchase_price || 0,
        recommended_sale_price: product.recommended_sale_price || 0,
        stock_quantity: product.stock_quantity || 0,
        is_active: product.is_active ?? true,
        is_manual: product.is_manual ?? true,
        notes: product.notes || "",
        technical_specs: {
          category_name: techSpecs.category_name || "",
          group_name: techSpecs.group_name || "",
          subgroup_name: techSpecs.subgroup_name || "",
          attributes: techSpecs.attributes || {},
          filters: techSpecs.filters || {},
          min_qty: techSpecs.min_qty,
          qty_per_unit: techSpecs.qty_per_unit,
          selling_unit: techSpecs.selling_unit,
        },
      });
    } else {
      setFormData(defaultFormData);
    }
  }, [product, open]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Seleziona un file immagine valido");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("L'immagine deve essere inferiore a 5MB");
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `products/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      setFormData(prev => ({ ...prev, image_url: publicUrl }));
      toast.success("Immagine caricata!");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Errore nel caricamento dell'immagine");
    } finally {
      setUploading(false);
    }
  };

  const updateTechnicalSpecs = (key: keyof TechnicalSpecs, value: any) => {
    setFormData(prev => ({
      ...prev,
      technical_specs: {
        ...prev.technical_specs,
        [key]: value,
      },
    }));
  };

  const updateFilter = (key: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      technical_specs: {
        ...prev.technical_specs,
        filters: {
          ...prev.technical_specs.filters,
          [key]: value,
        },
      },
    }));
  };

  const removeFilter = (key: string) => {
    setFormData(prev => {
      const newFilters = { ...prev.technical_specs.filters };
      delete newFilters[key];
      return {
        ...prev,
        technical_specs: {
          ...prev.technical_specs,
          filters: newFilters,
        },
      };
    });
  };

  const addCustomAttribute = () => {
    if (!newAttributeKey.trim() || !newAttributeValue.trim()) return;
    
    setFormData(prev => ({
      ...prev,
      technical_specs: {
        ...prev.technical_specs,
        attributes: {
          ...prev.technical_specs.attributes,
          [newAttributeKey.trim()]: newAttributeValue.trim(),
        },
      },
    }));
    setNewAttributeKey("");
    setNewAttributeValue("");
  };

  const removeAttribute = (key: string) => {
    setFormData(prev => {
      const newAttrs = { ...prev.technical_specs.attributes };
      delete newAttrs[key];
      return {
        ...prev,
        technical_specs: {
          ...prev.technical_specs,
          attributes: newAttrs,
        },
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Il nome prodotto è obbligatorio");
      return;
    }
    onSubmit(formData);
  };

  const categoryOptions = getCategoryOptions();

  const formContent = (
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <Tabs defaultValue="base" className="flex-1 overflow-hidden flex flex-col">
            <div className="overflow-x-auto -mx-1 px-1">
              <TabsList className="inline-flex w-auto min-w-full sm:grid sm:grid-cols-5 sm:w-full">
                <TabsTrigger value="base" className="text-xs sm:text-sm">Base</TabsTrigger>
                <TabsTrigger value="category" className="text-xs sm:text-sm">Categoria</TabsTrigger>
                <TabsTrigger value="attributes" className="text-xs sm:text-sm">Attributi</TabsTrigger>
                <TabsTrigger value="pricing" className="text-xs sm:text-sm">Prezzi</TabsTrigger>
                <TabsTrigger value="tiers" disabled={!product} className="text-xs sm:text-sm">Scaglioni</TabsTrigger>
              </TabsList>
            </div>

            <ScrollArea className="flex-1 mt-4">
              <div className="pr-4">
                {/* Tab Base */}
                <TabsContent value="base" className="space-y-4 mt-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Nome Prodotto *</Label>
                      <Input
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="Es: Penna a sfera blu"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>SKU / Codice</Label>
                      <Input
                        value={formData.sku}
                        onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value }))}
                        placeholder="Es: PEN-BLU-001"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Marca</Label>
                      <Input
                        value={formData.brand}
                        onChange={(e) => setFormData(prev => ({ ...prev, brand: e.target.value }))}
                        placeholder="Es: Pilot"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Modello</Label>
                      <Input
                        value={formData.model}
                        onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                        placeholder="Es: G-2 07"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Descrizione</Label>
                    <Textarea
                      value={formData.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Descrizione del prodotto..."
                      rows={3}
                    />
                  </div>

                  {/* Image Section */}
                  <div className="space-y-2">
                    <Label>Immagine</Label>
                    <div className="flex gap-2 mb-2">
                      <Button
                        type="button"
                        variant={imageMode === "url" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setImageMode("url")}
                      >
                        <Link className="w-4 h-4 mr-1" />
                        URL
                      </Button>
                      <Button
                        type="button"
                        variant={imageMode === "upload" ? "default" : "outline"}
                        size="sm"
                        onClick={() => setImageMode("upload")}
                      >
                        <Upload className="w-4 h-4 mr-1" />
                        Upload
                      </Button>
                    </div>

                    {imageMode === "url" ? (
                      <Input
                        value={formData.image_url}
                        onChange={(e) => setFormData(prev => ({ ...prev, image_url: e.target.value }))}
                        placeholder="https://esempio.com/immagine.jpg"
                      />
                    ) : (
                      <div className="flex items-center gap-2">
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={uploading}
                          className="flex-1"
                        />
                        {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                      </div>
                    )}

                    {formData.image_url && (
                      <div className="mt-2 relative inline-block">
                        <img
                          src={formData.image_url}
                          alt="Preview"
                          className="max-w-48 max-h-32 object-contain rounded border"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute -top-2 -right-2 h-6 w-6"
                          onClick={() => setFormData(prev => ({ ...prev, image_url: "" }))}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={formData.is_active}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, is_active: checked }))}
                      />
                      <Label>Prodotto attivo</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={(formData as any).requires_contract || false}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, requires_contract: checked } as any))}
                      />
                      <Label>Richiede contratto</Label>
                    </div>
                  </div>
                </TabsContent>

                {/* Tab Categoria */}
                <TabsContent value="category" className="space-y-4 mt-0">
                  <div className="space-y-2">
                    <Label>Categoria *</Label>
                    <CascadingCategorySelect
                      value={formData.product_category}
                      onChange={(v) => setFormData(prev => ({ ...prev, product_category: v }))}
                      technicalSpecs={{
                        category_name: formData.technical_specs.category_name || "",
                        group_name: formData.technical_specs.group_name || "",
                        subgroup_name: formData.technical_specs.subgroup_name || "",
                      }}
                      onTechnicalSpecsChange={(specs) => {
                        setFormData(prev => ({
                          ...prev,
                          technical_specs: {
                            ...prev.technical_specs,
                            ...specs,
                          },
                        }));
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      Seleziona macro-gruppo, sotto-categoria e livelli di navigazione
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t">
                    <div className="space-y-2">
                      <Label>Quantità Minima Ordine</Label>
                      <Input
                        type="number"
                        min="1"
                        value={formData.technical_specs.min_qty || ""}
                        onChange={(e) => updateTechnicalSpecs("min_qty", parseInt(e.target.value) || undefined)}
                        placeholder="1"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Pezzi per Confezione</Label>
                      <Input
                        type="number"
                        min="1"
                        value={formData.technical_specs.qty_per_unit || ""}
                        onChange={(e) => updateTechnicalSpecs("qty_per_unit", parseInt(e.target.value) || undefined)}
                        placeholder="1"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Unità di Vendita</Label>
                      <Select
                        value={formData.technical_specs.selling_unit || ""}
                        onValueChange={(v) => updateTechnicalSpecs("selling_unit", v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Seleziona" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PZ">Pezzo (PZ)</SelectItem>
                          <SelectItem value="CONF">Confezione (CONF)</SelectItem>
                          <SelectItem value="SCATOLA">Scatola</SelectItem>
                          <SelectItem value="RISMA">Risma</SelectItem>
                          <SelectItem value="ROTOLO">Rotolo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </TabsContent>

                {/* Tab Attributi */}
                <TabsContent value="attributes" className="space-y-4 mt-0">
                  <div className="space-y-4">
                    <h4 className="font-medium">Attributi Filtrabili</h4>
                    <p className="text-sm text-muted-foreground">
                      Questi attributi appariranno come filtri nel catalogo del sito
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {FILTER_ATTRIBUTES.map(attr => (
                        <div key={attr.key} className="space-y-2">
                          <Label>{attr.label}</Label>
                          <div className="flex gap-2">
                            <Input
                              value={formData.technical_specs.filters?.[attr.key] || ""}
                              onChange={(e) => updateFilter(attr.key, e.target.value)}
                              placeholder={`Es: ${attr.key === "colore" ? "Blu" : attr.key === "formato" ? "A4" : "..."}`}
                              className="flex-1"
                            />
                            {formData.technical_specs.filters?.[attr.key] && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeFilter(attr.key)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 pt-4 border-t">
                    <h4 className="font-medium">Attributi Aggiuntivi</h4>
                    <p className="text-sm text-muted-foreground">
                      Caratteristiche tecniche che appariranno nella scheda prodotto
                    </p>

                    {Object.entries(formData.technical_specs.attributes || {}).map(([key, value]) => (
                      <div key={key} className="flex items-center gap-2">
                        <Badge variant="outline">{key}</Badge>
                        <span className="flex-1">{value}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeAttribute(key)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}

                    <div className="flex gap-2">
                      <Input
                        value={newAttributeKey}
                        onChange={(e) => setNewAttributeKey(e.target.value)}
                        placeholder="Nome attributo"
                        className="flex-1"
                      />
                      <Input
                        value={newAttributeValue}
                        onChange={(e) => setNewAttributeValue(e.target.value)}
                        placeholder="Valore"
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={addCustomAttribute}
                        disabled={!newAttributeKey.trim() || !newAttributeValue.trim()}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* Tab Prezzi */}
                <TabsContent value="pricing" className="space-y-4 mt-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Prezzo di Acquisto (€ + IVA)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.purchase_price}
                        onChange={(e) => setFormData(prev => ({ ...prev, purchase_price: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Prezzo di Vendita (€ + IVA)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={formData.recommended_sale_price}
                        onChange={(e) => setFormData(prev => ({ ...prev, recommended_sale_price: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Quantità in Stock</Label>
                    <Input
                      type="number"
                      min="0"
                      value={formData.stock_quantity}
                      onChange={(e) => setFormData(prev => ({ ...prev, stock_quantity: parseInt(e.target.value) || 0 }))}
                    />
                  </div>

                  {formData.purchase_price > 0 && formData.recommended_sale_price > 0 && (
                    <div className="p-4 bg-muted rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Margine</span>
                        <span className="font-medium">
                          € {(formData.recommended_sale_price - formData.purchase_price).toFixed(2)} 
                          {" "}
                          <span className="text-muted-foreground">
                            ({((formData.recommended_sale_price - formData.purchase_price) / formData.purchase_price * 100).toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Note Interne</Label>
                    <Textarea
                      value={formData.notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Note visibili solo nel CRM..."
                      rows={3}
                    />
                  </div>
                </TabsContent>

                {/* Tab Scaglioni */}
                <TabsContent value="tiers" className="mt-0">
                  {product ? (
                    <ProductPriceTiersEditor
                      productId={product.id}
                      purchasePrice={formData.purchase_price}
                      minQty={formData.technical_specs.min_qty}
                      multipleQty={(formData.technical_specs as any).multiple_qty}
                      sellingUnit={formData.technical_specs.selling_unit}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground p-4">Salva il prodotto prima di configurare gli scaglioni.</p>
                  )}
                </TabsContent>
              </div>
            </ScrollArea>
          </Tabs>

          <div className="mt-4 pt-4 border-t flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {product ? "Salva Modifiche" : "Crea Prodotto"}
            </Button>
          </div>
        </form>
  );

  const title = product ? "Modifica Prodotto" : "Nuovo Prodotto Manuale";

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92vh] flex flex-col px-4 pb-4">
          <DrawerHeader className="px-0">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto">
            {formContent}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {formContent}
      </DialogContent>
    </Dialog>
  );
}
