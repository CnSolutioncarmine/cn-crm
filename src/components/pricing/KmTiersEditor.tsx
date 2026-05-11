import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { KmPriceTier } from "@/hooks/useKmPriceTiers";

interface TierData {
  from_km: number;
  to_km: number | null;
  price_per_km: number;
  fixed_price: number | null;
  description: string | null;
}

interface KmTiersEditorProps {
  tiers: KmPriceTier[];
  onChange: (tiers: TierData[]) => void;
}

export function KmTiersEditor({ tiers, onChange }: KmTiersEditorProps) {
  const [localTiers, setLocalTiers] = useState<TierData[]>([]);

  useEffect(() => {
    if (tiers.length > 0) {
      setLocalTiers(tiers.map(t => ({
        from_km: t.from_km,
        to_km: t.to_km,
        price_per_km: t.price_per_km,
        fixed_price: t.fixed_price,
        description: t.description,
      })));
    } else {
      // Default tiers
      setLocalTiers([
        { from_km: 0, to_km: 20, price_per_km: 0, fixed_price: null, description: "Gratis fino a 20 km" },
        { from_km: 21, to_km: 50, price_per_km: 0.50, fixed_price: null, description: null },
        { from_km: 51, to_km: null, price_per_km: 0.40, fixed_price: null, description: null },
      ]);
    }
  }, [tiers]);

  const updateTier = (index: number, field: keyof TierData, value: number | string | null) => {
    const newTiers = [...localTiers];
    newTiers[index] = { ...newTiers[index], [field]: value };
    
    // Auto-update from_km of next tier based on to_km
    if (field === 'to_km' && index < newTiers.length - 1 && value !== null) {
      newTiers[index + 1].from_km = (value as number) + 1;
    }
    
    setLocalTiers(newTiers);
    onChange(newTiers);
  };

  const addTier = () => {
    const lastTier = localTiers[localTiers.length - 1];
    const newFromKm = lastTier?.to_km ? lastTier.to_km + 1 : 0;
    
    const newTiers = [
      ...localTiers.slice(0, -1),
      { ...localTiers[localTiers.length - 1], to_km: newFromKm - 1 },
      { from_km: newFromKm, to_km: null, price_per_km: 0.40, fixed_price: null, description: null },
    ].filter(t => t.from_km <= (t.to_km ?? Infinity));
    
    // Simple add if there's no last tier
    if (localTiers.length === 0) {
      setLocalTiers([{ from_km: 0, to_km: null, price_per_km: 0.50, fixed_price: null, description: null }]);
      onChange([{ from_km: 0, to_km: null, price_per_km: 0.50, fixed_price: null, description: null }]);
      return;
    }
    
    setLocalTiers(newTiers);
    onChange(newTiers);
  };

  const removeTier = (index: number) => {
    if (localTiers.length <= 1) return;
    
    const newTiers = localTiers.filter((_, i) => i !== index);
    
    // Fix the last tier to have no upper limit
    if (newTiers.length > 0) {
      newTiers[newTiers.length - 1].to_km = null;
    }
    
    setLocalTiers(newTiers);
    onChange(newTiers);
  };

  // Calculate example
  const calculateExample = (km: number): string => {
    let total = 0;
    let remaining = km;
    
    for (const tier of localTiers) {
      if (remaining <= 0) break;
      
      const tierEnd = tier.to_km ?? Infinity;
      const tierSize = tierEnd - tier.from_km + 1;
      const kmInTier = Math.min(remaining, tierEnd === Infinity ? remaining : tierSize);
      
      if (km >= tier.from_km) {
        if (tier.fixed_price !== null) {
          total += tier.fixed_price;
        } else {
          const actualKm = Math.min(kmInTier, remaining);
          total += actualKm * tier.price_per_km;
        }
        remaining -= kmInTier;
      }
    }
    
    return `€${total.toFixed(2)}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-base font-medium">Fasce Chilometriche</Label>
        <Button type="button" variant="outline" size="sm" onClick={addTier}>
          <Plus className="h-4 w-4 mr-1" />
          Aggiungi Fascia
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8"></TableHead>
            <TableHead>Da (km)</TableHead>
            <TableHead>A (km)</TableHead>
            <TableHead>€/km</TableHead>
            <TableHead>Fisso (€)</TableHead>
            <TableHead>Descrizione</TableHead>
            <TableHead className="w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {localTiers.map((tier, index) => (
            <TableRow key={index}>
              <TableCell>
                <GripVertical className="h-4 w-4 text-muted-foreground" />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  min={0}
                  value={tier.from_km}
                  onChange={(e) => updateTier(index, 'from_km', parseInt(e.target.value) || 0)}
                  className="w-20"
                  disabled={index > 0} // Auto-calculated from previous tier
                />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  min={tier.from_km}
                  placeholder="∞"
                  value={tier.to_km ?? ''}
                  onChange={(e) => updateTier(index, 'to_km', e.target.value ? parseInt(e.target.value) : null)}
                  className="w-20"
                />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  value={tier.price_per_km}
                  onChange={(e) => updateTier(index, 'price_per_km', parseFloat(e.target.value) || 0)}
                  className="w-24"
                  disabled={tier.fixed_price !== null}
                />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="—"
                  value={tier.fixed_price ?? ''}
                  onChange={(e) => updateTier(index, 'fixed_price', e.target.value ? parseFloat(e.target.value) : null)}
                  className="w-24"
                />
              </TableCell>
              <TableCell>
                <Input
                  placeholder="es. Gratis"
                  value={tier.description ?? ''}
                  onChange={(e) => updateTier(index, 'description', e.target.value || null)}
                  className="w-32"
                />
              </TableCell>
              <TableCell>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeTier(index)}
                  disabled={localTiers.length <= 1}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {/* Example calculations */}
      <div className="bg-muted/50 rounded-lg p-4 space-y-2">
        <Label className="text-sm text-muted-foreground">Esempi di calcolo (solo andata):</Label>
        <div className="grid grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">10 km:</span>
            <span className="ml-2 font-medium">{calculateExample(10)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">30 km:</span>
            <span className="ml-2 font-medium">{calculateExample(30)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">50 km:</span>
            <span className="ml-2 font-medium">{calculateExample(50)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">100 km:</span>
            <span className="ml-2 font-medium">{calculateExample(100)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
