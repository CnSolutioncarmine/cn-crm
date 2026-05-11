import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Search, Package, AlertTriangle, Minus } from "lucide-react";
import { useVanWarehouse, useVanInventory, useVanQuickConsumption } from "@/hooks/useVanInventory";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface Props {
  onBack?: () => void;
}

export function TecnicoVanInventory({ onBack }: Props) {
  const { data: warehouse, isLoading: whLoading } = useVanWarehouse();
  const { data: inventory = [], isLoading } = useVanInventory();
  const consumption = useVanQuickConsumption();
  const [search, setSearch] = useState("");
  const [consumeItem, setConsumeItem] = useState<any>(null);
  const [consumeQty, setConsumeQty] = useState(1);

  const filtered = inventory.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.consumable?.name?.toLowerCase().includes(q) ||
      item.consumable?.sku?.toLowerCase().includes(q)
    );
  });

  const lowStockCount = inventory.filter(
    (i) => i.quantity <= (i.consumable?.min_quantity ?? i.min_quantity ?? 0) && (i.consumable?.min_quantity ?? i.min_quantity ?? 0) > 0
  ).length;

  if (whLoading || isLoading) {
    return (
      <div className="p-4 space-y-3">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (!warehouse) {
    return (
      <div className="p-4 text-center py-20 text-muted-foreground">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack} className="mb-4"><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}
        <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
        <p className="font-medium">Nessun furgone associato</p>
        <p className="text-sm mt-1">Chiedi all'amministratore di assegnarti un magazzino furgone.</p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Inventario Furgone</h2>
          <p className="text-sm text-muted-foreground">{warehouse.name}</p>
        </div>
        {lowStockCount > 0 && (
          <Badge variant="destructive" className="gap-1">
            <AlertTriangle className="h-3 w-3" />{lowStockCount} sotto scorta
          </Badge>
        )}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Cerca per nome o SKU..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-8 text-sm">Nessun articolo trovato</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => {
            const minQ = item.consumable?.min_quantity ?? item.min_quantity ?? 0;
            const maxQ = item.max_quantity ?? Math.max(minQ * 3, 10);
            const pct = maxQ > 0 ? Math.min((item.quantity / maxQ) * 100, 100) : 100;
            const isLow = minQ > 0 && item.quantity <= minQ;

            return (
              <Card key={item.id} className={isLow ? "border-destructive/50" : ""}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{item.consumable?.name}</p>
                      <p className="text-xs text-muted-foreground">{item.consumable?.sku}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-lg font-bold ${isLow ? "text-destructive" : ""}`}>
                        {item.quantity}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => { setConsumeItem(item); setConsumeQty(1); }}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <Progress value={pct} className={`h-1.5 ${isLow ? "[&>div]:bg-destructive" : ""}`} />
                  {isLow && (
                    <p className="text-[10px] text-destructive mt-1 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />Sotto scorta minima ({minQ})
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!consumeItem} onOpenChange={() => setConsumeItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Scarico rapido</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm">{consumeItem?.consumable?.name} — Disponibili: <strong>{consumeItem?.quantity}</strong></p>
            <div>
              <Label>Quantità da scaricare</Label>
              <Input type="number" min={1} max={consumeItem?.quantity || 1} value={consumeQty} onChange={(e) => setConsumeQty(Number(e.target.value))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConsumeItem(null)}>Annulla</Button>
            <Button
              disabled={consumeQty < 1 || consumeQty > (consumeItem?.quantity || 0) || consumption.isPending}
              onClick={() => {
                consumption.mutate(
                  { consumableId: consumeItem.consumable_id, quantity: consumeQty },
                  { onSuccess: () => setConsumeItem(null) }
                );
              }}
            >
              Scarica
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
