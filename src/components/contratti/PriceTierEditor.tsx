import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { useCopyPriceTiers, CopyPriceTier } from "@/hooks/useCopyCounterGroups";

interface PriceTier {
  from_copies: number;
  to_copies: number | null;
  price_per_copy: number;
  invoice_description: string;
  position: number;
}

interface PriceTierEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  counterGroupId: string;
}

export function PriceTierEditor({ open, onOpenChange, counterGroupId }: PriceTierEditorProps) {
  const { tiers: existingTiers, saveTiers } = useCopyPriceTiers(counterGroupId);
  const [tiers, setTiers] = useState<PriceTier[]>([]);

  useEffect(() => {
    if (existingTiers.length > 0) {
      setTiers(existingTiers.map(t => ({
        from_copies: t.from_copies,
        to_copies: t.to_copies,
        price_per_copy: t.price_per_copy,
        invoice_description: t.invoice_description || "",
        position: t.position,
      })));
    } else {
      // Default tiers as in MyWay
      setTiers([
        { from_copies: 0, to_copies: 3000, price_per_copy: 0, invoice_description: "Copie incluse", position: 0 },
        { from_copies: 3001, to_copies: null, price_per_copy: 0.012, invoice_description: "Copie eccedenti", position: 1 },
      ]);
    }
  }, [existingTiers]);

  const addTier = () => {
    const lastTier = tiers[tiers.length - 1];
    const newFromCopies = lastTier?.to_copies ? lastTier.to_copies + 1 : 0;
    
    setTiers([
      ...tiers,
      {
        from_copies: newFromCopies,
        to_copies: null,
        price_per_copy: 0,
        invoice_description: "",
        position: tiers.length,
      },
    ]);
  };

  const removeTier = (index: number) => {
    setTiers(tiers.filter((_, i) => i !== index));
  };

  const updateTier = (index: number, field: keyof PriceTier, value: any) => {
    const updated = [...tiers];
    updated[index] = { ...updated[index], [field]: value };
    
    // Auto-update next tier's from_copies
    if (field === 'to_copies' && index < tiers.length - 1) {
      updated[index + 1] = {
        ...updated[index + 1],
        from_copies: value !== null ? value + 1 : updated[index + 1].from_copies,
      };
    }
    
    setTiers(updated);
  };

  const handleSave = async () => {
    const tiersToSave = tiers.map((tier, index) => ({
      counter_group_id: counterGroupId,
      from_copies: tier.from_copies,
      to_copies: tier.to_copies,
      price_per_copy: tier.price_per_copy,
      invoice_description: tier.invoice_description || null,
      position: index,
    }));

    await saveTiers.mutateAsync(tiersToSave);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configurazione Fasce Prezzo</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[120px]">Da Copie</TableHead>
                <TableHead className="w-[120px]">A Copie</TableHead>
                <TableHead className="w-[140px]">Prezzo/Copia (€)</TableHead>
                <TableHead>Descrizione Fattura</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tiers.map((tier, index) => (
                <TableRow key={index}>
                  <TableCell>
                    <Input
                      type="number"
                      value={tier.from_copies}
                      onChange={(e) => updateTier(index, 'from_copies', parseInt(e.target.value) || 0)}
                      className="w-full"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={tier.to_copies ?? ""}
                      placeholder="∞"
                      onChange={(e) => updateTier(index, 'to_copies', e.target.value ? parseInt(e.target.value) : null)}
                      className="w-full"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      step="0.0001"
                      value={tier.price_per_copy}
                      onChange={(e) => updateTier(index, 'price_per_copy', parseFloat(e.target.value) || 0)}
                      className="w-full font-mono"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={tier.invoice_description}
                      onChange={(e) => updateTier(index, 'invoice_description', e.target.value)}
                      placeholder="es. Copie eccedenti B/N"
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeTier(index)}
                      disabled={tiers.length <= 1}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Button variant="outline" onClick={addTier} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Aggiungi Fascia
          </Button>

          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium mb-2">Esempio di calcolo:</h4>
            <div className="text-sm text-muted-foreground space-y-1">
              {tiers.map((tier, index) => (
                <p key={index}>
                  Fascia {index + 1}: Da {tier.from_copies.toLocaleString()} a {tier.to_copies?.toLocaleString() || "∞"} copie = € {tier.price_per_copy.toFixed(4)}/copia
                </p>
              ))}
              <hr className="my-2" />
              <p className="font-medium">
                Se prodotte 15.000 copie:
                {tiers.map((tier, index) => {
                  const fromCopies = tier.from_copies;
                  const toCopies = tier.to_copies || 15000;
                  const copiesInTier = Math.min(Math.max(15000 - fromCopies, 0), toCopies - fromCopies + 1);
                  const cost = copiesInTier * tier.price_per_copy;
                  return copiesInTier > 0 ? (
                    <span key={index} className="block ml-4">
                      Fascia {index + 1}: {copiesInTier.toLocaleString()} × € {tier.price_per_copy.toFixed(4)} = € {cost.toFixed(2)}
                    </span>
                  ) : null;
                })}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSave} disabled={saveTiers.isPending}>
            Salva Fasce
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
