import { useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Loader2, Warehouse, Users, Weight } from "lucide-react";
import {
  useShippingCostTiers,
  useUpsertShippingCostTier,
  useDeleteShippingCostTier,
  ShippingTierType,
  EcommerceShippingCostTier,
} from "@/hooks/useEcommerceShipping";

const TIER_CONFIG: Record<ShippingTierType, { title: string; subtitle: string; icon: React.ReactNode; unit: string; valueLabel: string; hasSellPrice: boolean }> = {
  warehouse_delivery: {
    title: "Consegna al Magazzino",
    subtitle: "Costo di acquisto spedizione dal fornitore (Desktoo) a noi",
    icon: <Warehouse className="w-4 h-4" />,
    unit: "€",
    valueLabel: "Importo ordine (€)",
    hasSellPrice: false,
  },
  customer_delivery: {
    title: "Consegna al Cliente Finale",
    subtitle: "Costo acquisto e prezzo vendita spedizione al cliente",
    icon: <Users className="w-4 h-4" />,
    unit: "€",
    valueLabel: "Importo ordine (€)",
    hasSellPrice: true,
  },
  floor_delivery: {
    title: "Consegna al Piano",
    subtitle: "Costo acquisto e prezzo vendita supplemento consegna al piano",
    icon: <Weight className="w-4 h-4" />,
    unit: "kg",
    valueLabel: "Peso (kg)",
    hasSellPrice: true,
  },
};

interface TierSectionProps {
  tierType: ShippingTierType;
}

function TierSection({ tierType }: TierSectionProps) {
  const config = TIER_CONFIG[tierType];
  const { data: tiers = [], isLoading } = useShippingCostTiers(tierType);
  const upsertTier = useUpsertShippingCostTier();
  const deleteTier = useDeleteShippingCostTier();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EcommerceShippingCostTier | null>(null);
  const [minValue, setMinValue] = useState("0");
  const [maxValue, setMaxValue] = useState("");
  const [cost, setCost] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [label, setLabel] = useState("");

  const openCreate = () => {
    setEditing(null);
    setMinValue("0");
    setMaxValue("");
    setCost("");
    setSellPrice("");
    setLabel("");
    setIsDialogOpen(true);
  };

  const openEdit = (tier: EcommerceShippingCostTier) => {
    setEditing(tier);
    setMinValue(tier.min_value.toString());
    setMaxValue(tier.max_value?.toString() || "");
    setCost(tier.cost.toString());
    setSellPrice(tier.sell_price?.toString() || "");
    setLabel(tier.label || "");
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    await upsertTier.mutateAsync({
      id: editing?.id,
      tier_type: tierType,
      min_value: parseFloat(minValue) || 0,
      max_value: maxValue ? parseFloat(maxValue) : null,
      cost: parseFloat(cost) || 0,
      sell_price: config.hasSellPrice && sellPrice ? parseFloat(sellPrice) : null,
      label: label || null,
      sort_order: editing?.sort_order ?? tiers.length + 1,
      is_active: true,
    });
    setIsDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Eliminare questa fascia?")) {
      await deleteTier.mutateAsync(id);
    }
  };

  return (
    <div className="p-4 border rounded-lg space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-medium flex items-center gap-2">
            {config.icon}
            {config.title}
          </h4>
          <p className="text-xs text-muted-foreground">{config.subtitle}</p>
        </div>
        <Button size="sm" variant="outline" onClick={openCreate}>
          <Plus className="w-3 h-3 mr-1" />
          Aggiungi
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin" />
        </div>
      ) : tiers.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Nessuna fascia configurata</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fascia</TableHead>
              <TableHead>Da ({config.unit})</TableHead>
              <TableHead>A ({config.unit})</TableHead>
              <TableHead>Costo (€)</TableHead>
              {config.hasSellPrice && <TableHead>Prezzo Vendita (€)</TableHead>}
              <TableHead className="w-20">Azioni</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tiers.map((tier) => (
              <TableRow key={tier.id}>
                <TableCell className="text-sm">{tier.label || "-"}</TableCell>
                <TableCell className="font-mono text-sm">{tier.min_value}</TableCell>
                <TableCell className="font-mono text-sm">{tier.max_value ?? "∞"}</TableCell>
                <TableCell className="font-mono font-medium">€{tier.cost.toFixed(2)}</TableCell>
                {config.hasSellPrice && (
                  <TableCell className="font-mono font-medium text-primary">
                    {tier.sell_price != null ? `€${tier.sell_price.toFixed(2)}` : "-"}
                  </TableCell>
                )}
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(tier)}>
                      <Pencil className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(tier.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifica Fascia" : "Nuova Fascia"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Etichetta</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="es. Ordine < €100" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Da ({config.unit})</Label>
                <Input type="number" step="0.01" min="0" value={minValue} onChange={(e) => setMinValue(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>A ({config.unit})</Label>
                <Input type="number" step="0.01" min="0" value={maxValue} onChange={(e) => setMaxValue(e.target.value)} placeholder="∞" />
              </div>
            </div>
            <div className={config.hasSellPrice ? "grid grid-cols-2 gap-3" : ""}>
              <div className="space-y-1">
                <Label>Costo Acquisto (€ + IVA)</Label>
                <Input type="number" step="0.01" min="0" value={cost} onChange={(e) => setCost(e.target.value)} />
              </div>
              {config.hasSellPrice && (
                <div className="space-y-1">
                  <Label>Prezzo Vendita (€ + IVA)</Label>
                  <Input type="number" step="0.01" min="0" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} />
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleSave} disabled={!cost || upsertTier.isPending}>
              {upsertTier.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salva
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function EcommerceShippingCostTiers() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-medium">Costi Spedizione Fornitore (Desktoo)</h3>
        <p className="text-sm text-muted-foreground">
          Fasce di costo acquisto e vendita spedizioni, aggiornate dal listino Desktoo
        </p>
      </div>
      <TierSection tierType="warehouse_delivery" />
      <TierSection tierType="customer_delivery" />
      <TierSection tierType="floor_delivery" />
    </div>
  );
}
