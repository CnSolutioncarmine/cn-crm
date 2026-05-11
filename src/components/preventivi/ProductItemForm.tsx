import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, Printer, Monitor, Server, Package, FileCode, Sparkles, Loader2, Search, FileText, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useProducts, type Product } from "@/hooks/useProducts";
import type { ProductCategory } from "@/hooks/useRentalQuoteItems";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const categoryConfig: Record<ProductCategory, { label: string; icon: React.ElementType }> = {
  stampante: { label: "Stampante", icon: Printer },
  computer: { label: "Computer/Notebook", icon: Monitor },
  server_networking: { label: "Server/Networking", icon: Server },
  cancelleria: { label: "Cancelleria", icon: Package },
  software: { label: "Software/Licenze", icon: FileCode },
};

const brands = ["Konica Minolta", "Xerox", "Ricoh", "Canon", "HP", "Kyocera", "Brother", "Epson", "Sharp", "Toshiba", "Dell", "Lenovo", "ASUS", "Acer", "Microsoft", "Adobe", "Autodesk"];

interface ProductItemFormProps {
  mode: "rental" | "sale";
  item?: any;
  onSave: (data: any) => void;
  onDelete?: () => void;
  onCancel?: () => void;
  showRentalSaleToggle?: boolean;
  contatoreUnico?: boolean;
}

export default function ProductItemForm({ mode, item, onSave, onDelete, onCancel, showRentalSaleToggle, contatoreUnico = true }: ProductItemFormProps) {
  const { data: products = [] } = useProducts();
  const [category, setCategory] = useState<ProductCategory>(item?.product_category || "stampante");
  const [productSearchOpen, setProductSearchOpen] = useState(false);
  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [isGeneratingSku, setIsGeneratingSku] = useState(false);
  
  const [formData, setFormData] = useState({
    brand: item?.brand || "",
    model: item?.model || "",
    description: item?.description || "",
    sku: item?.sku || "",
    quantity: item?.quantity || 1,
    // Stampante
    machine_type: item?.machine_type || "colore",
    machine_condition: item?.machine_condition || "nuovo",
    machine_value: item?.machine_value || 0,
    copy_cost_bw: item?.copy_cost_bw || 0.008,
    copy_cost_color: item?.copy_cost_color || 0.06,
    included_copies_bw: item?.included_copies_bw || 0,
    included_copies_color: item?.included_copies_color || 0,
    soglia_assoluta_mono: item?.soglia_assoluta_mono || null,
    soglia_assoluta_colore: item?.soglia_assoluta_colore || null,
    periodicita_copie: item?.periodicita_copie || "mensile",
    periodicita_canone: item?.periodicita_canone || "mensile",
    // Computer/Server
    cpu: item?.cpu || "",
    ram: item?.ram || "",
    storage: item?.storage || "",
    os: item?.os || "",
    // Software
    license_type: item?.license_type || "",
    license_duration_months: item?.license_duration_months || 12,
    users_included: item?.users_included || 1,
    // Costi
    monthly_fee: item?.monthly_fee || 0,
    list_price: item?.list_price || 0,
    discount_percentage: item?.discount_percentage || 0,
    final_price: item?.final_price || 0,
    warranty_months: item?.warranty_months || 12,
    notes: item?.notes || "",
    attach_brochure: item?.attach_brochure || false,
    attach_datasheet: item?.attach_datasheet || false,
    // New: tipo noleggio/vendita, frequenza fatturazione, nr rate
    tipo: item?.tipo || "noleggio",
    frequenza_fatturazione: item?.frequenza_fatturazione || "M",
    nr_rate: item?.nr_rate || 36,
    // Per-item copie (when contatore non unico)
    eccedenza_bw: item?.eccedenza_bw || 0,
    eccedenza_colore: item?.eccedenza_colore || 0,
    eccedenza_scansioni: item?.eccedenza_scansioni || 0,
    conguaglio_copie_bw: item?.conguaglio_copie_bw || "mensile",
    conguaglio_copie_colore: item?.conguaglio_copie_colore || "mensile",
    conguaglio_eccedenze: item?.conguaglio_eccedenze || "mensile",
    soglia_bw: item?.soglia_bw || 0,
    soglia_colore: item?.soglia_colore || 0,
    omaggi: item?.omaggi || "",
  });

  const isRental = formData.tipo === "noleggio";
  const effectiveMode = showRentalSaleToggle ? (isRental ? "rental" : "sale") : mode;

  const filteredProducts = products.filter(p => p.product_category === category && p.is_active);

  const handleSelectProduct = (product: Product) => {
    setFormData(prev => ({
      ...prev,
      brand: product.brand || "",
      model: product.model || product.name,
      description: product.description || "",
      sku: product.sku || "",
      machine_type: product.machine_type || "colore",
      machine_condition: "nuovo",
      copy_cost_bw: product.recommended_copy_cost_bw || 0.008,
      copy_cost_color: product.recommended_copy_cost_color || 0.06,
      included_copies_bw: product.included_copies_bw || 0,
      included_copies_color: product.included_copies_color || 0,
      cpu: product.cpu || "",
      ram: product.ram || "",
      storage: product.storage || "",
      os: product.os || "",
      license_type: product.license_type || "",
      license_duration_months: product.license_duration_months || 12,
      users_included: product.users_included || 1,
      monthly_fee: product.recommended_rental_fee || 0,
      list_price: product.recommended_sale_price || 0,
      final_price: product.recommended_sale_price || 0,
      notes: product.notes || "",
      attach_brochure: !!product.brochure_url,
      attach_datasheet: !!product.technical_specs,
    }));
    setProductSearchOpen(false);
    toast.success(`Prodotto "${product.name}" caricato`);
  };

  const generateDescription = async () => {
    if (!formData.model) {
      toast.error("Inserisci prima il modello del prodotto");
      return;
    }
    setIsGeneratingDescription(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-product-info", {
        body: { brand: formData.brand, model: formData.model, category, type: "description" }
      });
      if (error) throw error;
      if (data?.content) {
        setFormData(prev => ({ ...prev, description: data.content }));
        toast.success("Descrizione generata");
      }
    } catch (error) {
      console.error(error);
      toast.error("Errore nella generazione della descrizione");
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  const generateSku = async () => {
    if (!formData.model) {
      toast.error("Inserisci prima il modello del prodotto");
      return;
    }
    setIsGeneratingSku(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-product-info", {
        body: { brand: formData.brand, model: formData.model, category, type: "sku" }
      });
      if (error) throw error;
      if (data?.content) {
        setFormData(prev => ({ ...prev, sku: data.content }));
        toast.success("SKU generato");
      }
    } catch (error) {
      console.error(error);
      toast.error("Errore nella generazione dello SKU");
    } finally {
      setIsGeneratingSku(false);
    }
  };

  const updateField = (field: string, value: any) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      // Auto-calcola prezzo finale per vendita
      if ((field === "list_price" || field === "discount_percentage" || field === "quantity") && updated.tipo === "vendita") {
        const listPrice = field === "list_price" ? value : updated.list_price;
        const discount = field === "discount_percentage" ? value : updated.discount_percentage;
        const qty = field === "quantity" ? value : updated.quantity;
        updated.final_price = (listPrice - (listPrice * discount / 100)) * qty;
      }
      return updated;
    });
  };

  const handleSave = () => {
    onSave({
      product_category: category,
      ...formData,
    });
  };

  const CategoryIcon = categoryConfig[category].icon;

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CategoryIcon className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">{item ? "Modifica Prodotto" : "Nuovo Prodotto"}</CardTitle>
          </div>
          {onDelete && (
            <Button variant="ghost" size="icon" className="text-destructive" onClick={onDelete}>
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Selettore prodotto da catalogo */}
        <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
          <Popover open={productSearchOpen} onOpenChange={setProductSearchOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Search className="w-4 h-4" />
                Cerca nel Catalogo
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="start">
              <Command>
                <CommandInput placeholder="Cerca prodotto..." />
                <CommandList>
                  <CommandEmpty>Nessun prodotto trovato</CommandEmpty>
                  <CommandGroup heading={`Prodotti (${filteredProducts.length})`}>
                    {filteredProducts.map((product) => (
                      <CommandItem
                        key={product.id}
                        value={`${product.brand} ${product.model || product.name}`}
                        onSelect={() => handleSelectProduct(product)}
                      >
                        <div className="flex flex-col">
                          <span className="font-medium">{product.brand} {product.model || product.name}</span>
                          {product.sku && <span className="text-xs text-muted-foreground">SKU: {product.sku}</span>}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <span className="text-sm text-muted-foreground">oppure compila manualmente</span>
        </div>

        {/* Toggle Noleggio/Vendita */}
        {showRentalSaleToggle && (
          <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border">
            <Label className="font-semibold text-sm">Tipo:</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={formData.tipo === "noleggio" ? "default" : "outline"}
                size="sm"
                onClick={() => updateField("tipo", "noleggio")}
              >
                Noleggio
              </Button>
              <Button
                type="button"
                variant={formData.tipo === "vendita" ? "default" : "outline"}
                size="sm"
                onClick={() => updateField("tipo", "vendita")}
              >
                Vendita
              </Button>
            </div>
          </div>
        )}

        {/* Categoria */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {Object.entries(categoryConfig).map(([key, config]) => {
            const Icon = config.icon;
            return (
              <Button
                key={key}
                type="button"
                variant={category === key ? "default" : "outline"}
                size="sm"
                className="justify-start gap-2"
                onClick={() => setCategory(key as ProductCategory)}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden md:inline">{config.label}</span>
              </Button>
            );
          })}
        </div>

        {/* Dati base */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="space-y-2">
            <Label>Marca</Label>
            <Select value={formData.brand} onValueChange={(v) => updateField("brand", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona" />
              </SelectTrigger>
              <SelectContent>
                {brands.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Modello *</Label>
            <Input
              value={formData.model}
              onChange={(e) => updateField("model", e.target.value)}
              placeholder="es. ThinkPad T14"
              required
            />
          </div>
          <div className="space-y-2">
            <Label>Quantità</Label>
            <Input
              type="number"
              min={1}
              value={formData.quantity}
              onChange={(e) => updateField("quantity", parseInt(e.target.value) || 1)}
            />
          </div>
          {effectiveMode === "rental" ? (
            <div className="space-y-2">
              <Label>Canone Mensile (€ + IVA)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.monthly_fee}
                onChange={(e) => updateField("monthly_fee", parseFloat(e.target.value) || 0)}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Prezzo Listino (€ + IVA)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.list_price}
                onChange={(e) => updateField("list_price", parseFloat(e.target.value) || 0)}
              />
            </div>
          )}
        </div>

        {/* Frequenza Fatturazione e N° Rate (solo noleggio) */}
        {effectiveMode === "rental" && showRentalSaleToggle && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Frequenza Fatturazione</Label>
              <Select value={formData.frequenza_fatturazione} onValueChange={(v) => updateField("frequenza_fatturazione", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Mensile</SelectItem>
                  <SelectItem value="T">Trimestrale</SelectItem>
                  <SelectItem value="S">Semestrale</SelectItem>
                  <SelectItem value="A">Annuale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>N° Rate</Label>
              <Select value={String(formData.nr_rate)} onValueChange={(v) => updateField("nr_rate", parseInt(v))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[12, 24, 36, 48, 60, 72].map(n => (
                    <SelectItem key={n} value={String(n)}>{n} rate</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs">Totale Noleggio</Label>
              <div className="px-3 py-2 bg-muted/50 rounded-md text-sm font-mono font-semibold">
                €{(formData.monthly_fee * formData.nr_rate * formData.quantity).toFixed(2)}
              </div>
            </div>
          </div>
        )}

        {/* Campi specifici per stampante */}
        {category === "stampante" && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label>Tipologia</Label>
                <Select value={formData.machine_type} onValueChange={(v) => updateField("machine_type", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mono">Monocromatica</SelectItem>
                    <SelectItem value="colore">Colore</SelectItem>
                    <SelectItem value="mfp">Multifunzione</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Condizione</Label>
                <Select value={formData.machine_condition} onValueChange={(v) => updateField("machine_condition", v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nuovo">Nuovo</SelectItem>
                    <SelectItem value="ricondizionato">Ricondizionato</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Per-item copie (solo quando contatore NON unico) */}
            {effectiveMode === "rental" && !contatoreUnico && (
              <>
                <div className="p-3 bg-muted/30 rounded-lg border border-border">
                  <p className="text-sm font-semibold text-foreground mb-3">Copie per questo bene</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs">Copie B/N incluse</Label>
                      <Input
                        type="number"
                        value={formData.included_copies_bw || ""}
                        onChange={(e) => updateField("included_copies_bw", parseInt(e.target.value) || 0)}
                      />
                    </div>
                    {formData.machine_type !== "mono" && (
                      <div className="space-y-2">
                        <Label className="text-xs">Copie Colore incluse</Label>
                        <Input
                          type="number"
                          value={formData.included_copies_color || ""}
                          onChange={(e) => updateField("included_copies_color", parseInt(e.target.value) || 0)}
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label className="text-xs">Costo Copia B/N (€)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={formData.copy_cost_bw}
                        onChange={(e) => updateField("copy_cost_bw", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    {formData.machine_type !== "mono" && (
                      <div className="space-y-2">
                        <Label className="text-xs">Costo Copia Colore (€)</Label>
                        <Input
                          type="number"
                          step="0.001"
                          value={formData.copy_cost_color}
                          onChange={(e) => updateField("copy_cost_color", parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Eccedenza B/N (€)</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={formData.eccedenza_bw || ""}
                        onChange={(e) => updateField("eccedenza_bw", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Eccedenza Colore (€)</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={formData.eccedenza_colore || ""}
                        onChange={(e) => updateField("eccedenza_colore", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Eccedenza Scansioni (€)</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={formData.eccedenza_scansioni || ""}
                        onChange={(e) => updateField("eccedenza_scansioni", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Soglia Assoluta B/N</Label>
                      <Input
                        type="number"
                        value={formData.soglia_bw || ""}
                        onChange={(e) => updateField("soglia_bw", parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Soglia Assoluta Colore</Label>
                      <Input
                        type="number"
                        value={formData.soglia_colore || ""}
                        onChange={(e) => updateField("soglia_colore", parseInt(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Legacy copy fields (mode rental without toggle — old behavior) */}
            {effectiveMode === "rental" && !showRentalSaleToggle && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>Costo Copia B/N (€)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={formData.copy_cost_bw}
                      onChange={(e) => updateField("copy_cost_bw", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  {formData.machine_type !== "mono" && (
                    <div className="space-y-2">
                      <Label>Costo Copia Colore (€)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={formData.copy_cost_color}
                        onChange={(e) => updateField("copy_cost_color", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>Copie Incluse B/N</Label>
                    <Input
                      type="number"
                      value={formData.included_copies_bw || ""}
                      onChange={(e) => updateField("included_copies_bw", parseInt(e.target.value) || 0)}
                    />
                  </div>
                  {formData.machine_type !== "mono" && (
                    <div className="space-y-2">
                      <Label>Copie Incluse Colore</Label>
                      <Input
                        type="number"
                        value={formData.included_copies_color || ""}
                        onChange={(e) => updateField("included_copies_color", parseInt(e.target.value) || 0)}
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Periodicità Copie</Label>
                    <Select value={formData.periodicita_copie} onValueChange={(v) => updateField("periodicita_copie", v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="trimestrale">Trimestrale</SelectItem>
                        <SelectItem value="semestrale">Semestrale</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                        <SelectItem value="biennale">Biennale</SelectItem>
                        <SelectItem value="quinquennale">Quinquennale</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Periodicità Canone</Label>
                    <Select value={formData.periodicita_canone} onValueChange={(v) => updateField("periodicita_canone", v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mensile">Mensile</SelectItem>
                        <SelectItem value="trimestrale">Trimestrale</SelectItem>
                        <SelectItem value="semestrale">Semestrale</SelectItem>
                        <SelectItem value="annuale">Annuale</SelectItem>
                        <SelectItem value="biennale">Biennale</SelectItem>
                        <SelectItem value="quinquennale">Quinquennale</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label>Soglia Assoluta B/N</Label>
                    <Input
                      type="number"
                      value={formData.soglia_assoluta_mono || ""}
                      onChange={(e) => updateField("soglia_assoluta_mono", parseInt(e.target.value) || null)}
                    />
                  </div>
                  {formData.machine_type !== "mono" && (
                    <div className="space-y-2">
                      <Label>Soglia Assoluta Colore</Label>
                      <Input
                        type="number"
                        value={formData.soglia_assoluta_colore || ""}
                        onChange={(e) => updateField("soglia_assoluta_colore", parseInt(e.target.value) || null)}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {/* Campi specifici per computer/server */}
        {(category === "computer" || category === "server_networking") && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>CPU</Label>
              <Input value={formData.cpu} onChange={(e) => updateField("cpu", e.target.value)} placeholder="es. Intel i7-13700" />
            </div>
            <div className="space-y-2">
              <Label>RAM</Label>
              <Input value={formData.ram} onChange={(e) => updateField("ram", e.target.value)} placeholder="es. 16GB DDR5" />
            </div>
            <div className="space-y-2">
              <Label>Storage</Label>
              <Input value={formData.storage} onChange={(e) => updateField("storage", e.target.value)} placeholder="es. 512GB NVMe SSD" />
            </div>
            <div className="space-y-2">
              <Label>Sistema Operativo</Label>
              <Select value={formData.os} onValueChange={(v) => updateField("os", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Windows 11 Pro">Windows 11 Pro</SelectItem>
                  <SelectItem value="Windows 11 Home">Windows 11 Home</SelectItem>
                  <SelectItem value="Windows Server 2022">Windows Server 2022</SelectItem>
                  <SelectItem value="Ubuntu Server">Ubuntu Server</SelectItem>
                  <SelectItem value="macOS">macOS</SelectItem>
                  <SelectItem value="Nessuno">Nessuno</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {/* Campi specifici per software */}
        {category === "software" && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Tipo Licenza</Label>
              <Select value={formData.license_type} onValueChange={(v) => updateField("license_type", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="perpetua">Perpetua</SelectItem>
                  <SelectItem value="subscription">Abbonamento</SelectItem>
                  <SelectItem value="volume">Volume</SelectItem>
                  <SelectItem value="oem">OEM</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Durata (mesi)</Label>
              <Input
                type="number"
                value={formData.license_duration_months}
                onChange={(e) => updateField("license_duration_months", parseInt(e.target.value) || 12)}
              />
            </div>
            <div className="space-y-2">
              <Label>Utenti Inclusi</Label>
              <Input
                type="number"
                min={1}
                value={formData.users_included}
                onChange={(e) => updateField("users_included", parseInt(e.target.value) || 1)}
              />
            </div>
          </div>
        )}

        {/* Sconto e prezzo finale per vendita */}
        {effectiveMode === "sale" && (
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Sconto (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={formData.discount_percentage}
                onChange={(e) => updateField("discount_percentage", parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-2">
              <Label>Garanzia (mesi)</Label>
              <Input
                type="number"
                value={formData.warranty_months}
                onChange={(e) => updateField("warranty_months", parseInt(e.target.value) || 12)}
              />
            </div>
            <div className="space-y-2">
              <Label>Prezzo Finale (€)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.final_price}
                onChange={(e) => updateField("final_price", parseFloat(e.target.value) || 0)}
                className="font-semibold"
              />
            </div>
          </div>
        )}

        {/* SKU */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>SKU / EAN</Label>
              <Button type="button" variant="ghost" size="sm" onClick={generateSku} disabled={isGeneratingSku || !formData.model} className="h-6 text-xs gap-1">
                {isGeneratingSku ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                Genera
              </Button>
            </div>
            <Input value={formData.sku} onChange={(e) => updateField("sku", e.target.value)} placeholder="Codice SKU o EAN" />
          </div>
        </div>

        {/* Descrizione/Note */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Descrizione / Note</Label>
            <Button type="button" variant="ghost" size="sm" onClick={generateDescription} disabled={isGeneratingDescription || !formData.model} className="h-6 text-xs gap-1">
              {isGeneratingDescription ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              Genera Descrizione
            </Button>
          </div>
          <Textarea
            value={formData.description || formData.notes}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Specifiche aggiuntive, configurazione, accessori inclusi..."
            rows={3}
          />
        </div>

        {/* Allegati Preventivo */}
        <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
          <Label className="text-sm font-semibold flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Allegati al Preventivo
          </Label>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.attach_brochure}
                onChange={(e) => updateField("attach_brochure", e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-sm flex items-center gap-1">
                <FileText className="w-3 h-3" />
                Allega Brochure PDF
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.attach_datasheet}
                onChange={(e) => updateField("attach_datasheet", e.target.checked)}
                className="w-4 h-4 rounded border-border"
              />
              <span className="text-sm flex items-center gap-1">
                <FileSpreadsheet className="w-3 h-3" />
                Allega Scheda Tecnica
              </span>
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            I documenti selezionati verranno allegati al preventivo se disponibili nel catalogo prodotti
          </p>
        </div>

        {/* Azioni */}
        <div className="flex justify-end gap-2 pt-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Annulla
            </Button>
          )}
          <Button type="button" onClick={handleSave}>
            {item ? "Aggiorna" : "Aggiungi Prodotto"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
