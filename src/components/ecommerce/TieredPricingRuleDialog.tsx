import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, Minus } from "lucide-react";

interface TieredPricingRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule: any | null;
  companyId: string;
}

export function TieredPricingRuleDialog({ open, onOpenChange, rule, companyId }: TieredPricingRuleDialogProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [minMargin, setMinMargin] = useState(10);
  const [categories, setCategories] = useState('');
  const [brands, setBrands] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [tiers, setTiers] = useState<{ qty: number; discount: number }[]>([
    { qty: 1, discount: 0 },
    { qty: 10, discount: 5 },
    { qty: 25, discount: 10 },
    { qty: 50, discount: 15 },
  ]);

  useEffect(() => {
    if (rule) {
      setName(rule.name || '');
      setDescription(rule.description || '');
      setIsActive(rule.is_active ?? true);
      setMinMargin(rule.min_margin_percent || 10);
      const c = rule.criteria || {};
      setCategories(c.categories?.join(', ') || '');
      setBrands(c.brands?.join(', ') || '');
      setMinPrice(c.min_purchase_price?.toString() || '');
      setMaxPrice(c.max_purchase_price?.toString() || '');
      const t = rule.tiers_template || {};
      const thresholds = t.quantity_thresholds || [1, 10, 25, 50];
      const discounts = t.discount_steps || [0, 5, 10, 15];
      setTiers(thresholds.map((qty: number, i: number) => ({
        qty, discount: discounts[i] || 0
      })));
    } else {
      setName('');
      setDescription('');
      setIsActive(true);
      setMinMargin(10);
      setCategories('');
      setBrands('');
      setMinPrice('');
      setMaxPrice('');
      setTiers([
        { qty: 1, discount: 0 },
        { qty: 10, discount: 5 },
        { qty: 25, discount: 10 },
        { qty: 50, discount: 15 },
      ]);
    }
  }, [rule, open]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const criteria: Record<string, any> = {};
      if (categories.trim()) criteria.categories = categories.split(',').map(s => s.trim()).filter(Boolean);
      if (brands.trim()) criteria.brands = brands.split(',').map(s => s.trim()).filter(Boolean);
      if (minPrice) criteria.min_purchase_price = parseFloat(minPrice);
      if (maxPrice) criteria.max_purchase_price = parseFloat(maxPrice);

      const tiers_template = {
        num_tiers: tiers.length,
        quantity_thresholds: tiers.map(t => t.qty),
        discount_steps: tiers.map(t => t.discount),
      };

      const payload = {
        name,
        description: description || null,
        is_active: isActive,
        min_margin_percent: minMargin,
        criteria,
        tiers_template,
        company_id: companyId,
      };

      if (rule?.id) {
        const { error } = await supabase.from('tiered_pricing_rules').update(payload).eq('id', rule.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('tiered_pricing_rules').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tiered-pricing-rules'] });
      toast({ title: rule ? "Regola aggiornata" : "Regola creata" });
      onOpenChange(false);
    },
    onError: (e) => {
      toast({ title: "Errore", description: String(e), variant: "destructive" });
    }
  });

  const addTier = () => {
    const lastQty = tiers[tiers.length - 1]?.qty || 0;
    const lastDisc = tiers[tiers.length - 1]?.discount || 0;
    setTiers([...tiers, { qty: lastQty * 2 || 100, discount: Math.min(lastDisc + 5, 50) }]);
  };

  const removeTier = (index: number) => {
    if (tiers.length <= 2) return;
    setTiers(tiers.filter((_, i) => i !== index));
  };

  const updateTier = (index: number, field: 'qty' | 'discount', value: number) => {
    setTiers(tiers.map((t, i) => i === index ? { ...t, [field]: value } : t));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{rule ? 'Modifica Regola' : 'Nuova Regola Scaglioni'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Nome regola *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Es. Consumabili alto volume" />
          </div>
          <div>
            <Label>Descrizione</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label>Attiva</Label>
          </div>

          {/* Criteri di selezione */}
          <div className="border rounded-lg p-3 space-y-3">
            <h4 className="font-medium text-sm">Criteri di selezione prodotti</h4>
            <div>
              <Label className="text-xs">Categorie (separate da virgola)</Label>
              <Input value={categories} onChange={e => setCategories(e.target.value)} placeholder="cancelleria, carta" />
            </div>
            <div>
              <Label className="text-xs">Brand (separati da virgola)</Label>
              <Input value={brands} onChange={e => setBrands(e.target.value)} placeholder="BIC, Stabilo" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs">Prezzo acquisto min (€ + IVA)</Label>
                <Input type="number" value={minPrice} onChange={e => setMinPrice(e.target.value)} placeholder="0" />
              </div>
              <div>
                <Label className="text-xs">Prezzo acquisto max (€ + IVA)</Label>
                <Input type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} placeholder="∞" />
              </div>
            </div>
          </div>

          {/* Template fasce */}
          <div className="border rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">Template fasce prezzo</h4>
              <Button variant="outline" size="sm" onClick={addTier}>
                <Plus className="w-3 h-3 mr-1" /> Fascia
              </Button>
            </div>
            <div className="space-y-2">
              {tiers.map((tier, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="flex-1">
                    <Input
                      type="number"
                      value={tier.qty}
                      onChange={e => updateTier(i, 'qty', parseInt(e.target.value) || 0)}
                      placeholder="Qty"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">pz →</span>
                  <div className="flex-1">
                    <Input
                      type="number"
                      value={tier.discount}
                      onChange={e => updateTier(i, 'discount', parseFloat(e.target.value) || 0)}
                      placeholder="%"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">%</span>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeTier(i)} disabled={tiers.length <= 2}>
                    <Minus className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label>Margine minimo garantito (%)</Label>
            <Input type="number" value={minMargin} onChange={e => setMinMargin(parseFloat(e.target.value) || 0)} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!name || saveMutation.isPending}>
              {rule ? 'Salva' : 'Crea Regola'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
