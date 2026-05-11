import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, Loader2, Sparkles, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useIsMobile } from "@/hooks/use-mobile";

interface TierRow {
  id?: string;
  min_quantity: number;
  unit_price: number;
  discount_percent: number;
}

interface ProductPriceTiersEditorProps {
  productId: string;
  purchasePrice: number;
  minQty?: number;
  multipleQty?: number;
  sellingUnit?: string;
}

export function ProductPriceTiersEditor({ 
  productId, 
  purchasePrice, 
  minQty = 1, 
  multipleQty, 
  sellingUnit 
}: ProductPriceTiersEditorProps) {
  const { currentCompany } = useCompanyContext();
  const [tiers, setTiers] = useState<TierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [priceListId, setPriceListId] = useState<string | null>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!productId || !currentCompany?.id) return;
    loadTiers();
  }, [productId, currentCompany?.id]);

  const loadTiers = async () => {
    setLoading(true);
    try {
      const { data: priceList } = await supabase
        .from('price_lists')
        .select('id')
        .eq('company_id', currentCompany!.id)
        .eq('is_active', true)
        .eq('applies_to_ecommerce', true)
        .eq('is_default', true)
        .limit(1)
        .single();

      if (!priceList) {
        toast.error("Nessun listino e-commerce predefinito trovato");
        setLoading(false);
        return;
      }
      setPriceListId(priceList.id);

      const { data: items } = await supabase
        .from('price_list_items')
        .select('id, min_quantity, unit_price, discount_percent')
        .eq('price_list_id', priceList.id)
        .eq('product_id', productId)
        .order('min_quantity', { ascending: true });

      setTiers((items || []).map(i => ({
        id: i.id,
        min_quantity: i.min_quantity || 1,
        unit_price: i.unit_price,
        discount_percent: i.discount_percent || 0,
      })));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Round quantity to nearest valid multiple
  const roundToMultiple = (qty: number): number => {
    if (!multipleQty || multipleQty <= 1) return Math.max(qty, minQty);
    const rounded = Math.ceil(qty / multipleQty) * multipleQty;
    return Math.max(rounded, minQty);
  };

  const addTier = () => {
    const lastQty = tiers.length > 0 ? tiers[tiers.length - 1].min_quantity : (minQty || 1);
    const increment = multipleQty && multipleQty > 1 ? multipleQty * 5 : 10;
    const newQty = roundToMultiple(lastQty + increment);
    const lastPrice = tiers.length > 0 ? tiers[tiers.length - 1].unit_price : purchasePrice * 1.25;
    setTiers(prev => [...prev, {
      min_quantity: newQty,
      unit_price: Math.round(lastPrice * 0.95 * 100) / 100,
      discount_percent: 0,
    }]);
  };

  const removeTier = (index: number) => {
    setTiers(prev => prev.filter((_, i) => i !== index));
  };

  const updateTier = (index: number, field: keyof TierRow, value: number) => {
    setTiers(prev => prev.map((t, i) => {
      if (i !== index) return t;
      let newValue = value;
      // Auto-round quantities to valid multiples
      if (field === 'min_quantity' && multipleQty && multipleQty > 1) {
        newValue = roundToMultiple(value);
      }
      return { ...t, [field]: newValue };
    }));
  };

  const validate = (): boolean => {
    for (let i = 1; i < tiers.length; i++) {
      if (tiers[i].min_quantity <= tiers[i - 1].min_quantity) {
        toast.error("Le quantità minime devono essere crescenti");
        return false;
      }
    }
    if (tiers.some(t => t.unit_price <= 0)) {
      toast.error("I prezzi devono essere maggiori di zero");
      return false;
    }
    if (multipleQty && multipleQty > 1) {
      const invalid = tiers.find(t => t.min_quantity % multipleQty !== 0);
      if (invalid) {
        toast.error(`Le quantità devono essere multipli di ${multipleQty}`);
        return false;
      }
    }
    return true;
  };

  const saveTiers = async () => {
    if (!priceListId || !validate()) return;
    setSaving(true);
    try {
      await supabase
        .from('price_list_items')
        .delete()
        .eq('price_list_id', priceListId)
        .eq('product_id', productId);

      if (tiers.length > 0) {
        const { error } = await supabase
          .from('price_list_items')
          .insert(tiers.map(t => ({
            price_list_id: priceListId,
            product_id: productId,
            min_quantity: t.min_quantity,
            unit_price: t.unit_price,
            discount_percent: t.discount_percent,
          })));
        if (error) throw error;
      }

      toast.success("Scaglioni salvati con successo");
      await loadTiers();
    } catch (e: any) {
      toast.error("Errore nel salvataggio: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const generateWithAI = async () => {
    if (!currentCompany?.id) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-tiered-pricing', {
        body: {
          company_id: currentCompany.id,
          product_id: productId,
          preview_only: true,
          num_tiers: 4,
          min_margin: 10,
          min_qty: minQty,
          multiple_qty: multipleQty,
          selling_unit: sellingUnit,
        }
      });

      if (error) throw error;

      const suggestion = data?.suggestions?.[0];
      if (!suggestion?.tiers?.length) {
        toast.error("Nessuno scaglione generato dall'AI");
        return;
      }

      setTiers(suggestion.tiers.map((t: any) => ({
        min_quantity: t.min_quantity,
        unit_price: t.unit_price,
        discount_percent: t.discount_percent || 0,
      })));

      toast.success(`${suggestion.tiers.length} scaglioni generati (${data.method}). Rivedi e salva.`);
    } catch (e: any) {
      console.error(e);
      toast.error("Errore generazione AI: " + (e.message || 'Errore sconosciuto'));
    } finally {
      setGenerating(false);
    }
  };

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(price);

  if (loading) {
    return <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Caricamento scaglioni...</div>;
  }

  const constraintsInfo = (minQty > 1 || (multipleQty && multipleQty > 1) || sellingUnit);

  return (
    <div className="space-y-4">
      {/* Constraints info */}
      {constraintsInfo && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
          <Info className="w-3.5 h-3.5 shrink-0" />
          {minQty > 1 && <Badge variant="outline" className="text-xs">Min. ordine: {minQty}</Badge>}
          {multipleQty && multipleQty > 1 && <Badge variant="outline" className="text-xs">Multipli di: {multipleQty}</Badge>}
          {sellingUnit && <Badge variant="outline" className="text-xs">Unità: {sellingUnit}</Badge>}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="font-medium">Scaglioni Prezzo</h4>
          <p className="text-xs text-muted-foreground">Configura fasce di prezzo per quantità diverse</p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={generateWithAI} disabled={generating || !purchasePrice}>
            {generating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1" />}
            <span className="hidden sm:inline">Genera con AI</span>
            <span className="sm:hidden">AI</span>
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addTier}>
            <Plus className="w-4 h-4 mr-1" />
            <span className="hidden sm:inline">Aggiungi fascia</span>
            <span className="sm:hidden">Fascia</span>
          </Button>
        </div>
      </div>

      {tiers.length === 0 ? (
        <div className="text-sm text-muted-foreground p-4 bg-muted/50 rounded-lg text-center">
          Nessuno scaglione configurato. Il prodotto usa il prezzo standard del listino.
        </div>
      ) : isMobile ? (
        /* Mobile: Card layout */
        <div className="space-y-3">
          {tiers.map((tier, i) => {
            const netPrice = tier.unit_price * (1 - (tier.discount_percent || 0) / 100);
            return (
              <Card key={i} className="relative">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-2 right-2 h-8 w-8"
                  onClick={() => removeTier(i)}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">Fascia {i + 1}</Badge>
                    <span className="text-sm font-medium text-primary ml-auto mr-8">
                      Netto: {formatPrice(netPrice)}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Qty min.</Label>
                      <Input
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={tier.min_quantity}
                        onChange={(e) => updateTier(i, 'min_quantity', parseInt(e.target.value) || 1)}
                        onBlur={() => {
                          if (multipleQty && multipleQty > 1) {
                            updateTier(i, 'min_quantity', roundToMultiple(tier.min_quantity));
                          }
                        }}
                        className="h-10 text-center"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Prezzo (€)</Label>
                      <Input
                        inputMode="decimal"
                        value={tier.unit_price}
                        onChange={(e) => {
                          const val = e.target.value.replace(',', '.');
                          const num = parseFloat(val);
                          if (!isNaN(num)) updateTier(i, 'unit_price', num);
                        }}
                        className="h-10 text-center"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Sconto %</Label>
                      <Input
                        inputMode="decimal"
                        value={tier.discount_percent}
                        onChange={(e) => {
                          const val = e.target.value.replace(',', '.');
                          const num = parseFloat(val);
                          if (!isNaN(num)) updateTier(i, 'discount_percent', num);
                        }}
                        className="h-10 text-center"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Desktop: Table layout */
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[120px]">Qty min.</TableHead>
              <TableHead>Prezzo unitario (€)</TableHead>
              <TableHead className="w-[120px]">Sconto %</TableHead>
              <TableHead className="w-[80px]">Netto</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tiers.map((tier, i) => {
              const netPrice = tier.unit_price * (1 - (tier.discount_percent || 0) / 100);
              return (
                <TableRow key={i}>
                  <TableCell>
                    <Input
                      type="number"
                      min="1"
                      step={multipleQty || 1}
                      value={tier.min_quantity}
                      onChange={(e) => updateTier(i, 'min_quantity', parseInt(e.target.value) || 1)}
                      onBlur={() => {
                        if (multipleQty && multipleQty > 1) {
                          updateTier(i, 'min_quantity', roundToMultiple(tier.min_quantity));
                        }
                      }}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tier.unit_price}
                      onChange={(e) => updateTier(i, 'unit_price', parseFloat(e.target.value) || 0)}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={tier.discount_percent}
                      onChange={(e) => updateTier(i, 'discount_percent', parseFloat(e.target.value) || 0)}
                      className="h-8"
                    />
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {formatPrice(netPrice)}
                  </TableCell>
                  <TableCell>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeTier(i)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Button type="button" onClick={saveTiers} disabled={saving} className="w-full">
        {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        Salva Scaglioni
      </Button>
    </div>
  );
}
