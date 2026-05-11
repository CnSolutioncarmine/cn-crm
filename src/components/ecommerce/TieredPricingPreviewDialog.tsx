import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Check, AlertTriangle } from "lucide-react";

interface TieredPricingPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: any;
  ruleId: string | null;
  onApply: () => void;
}

export function TieredPricingPreviewDialog({ open, onOpenChange, data, onApply }: TieredPricingPreviewDialogProps) {
  if (!data) return null;

  const suggestions = data.suggestions || [];
  const formatPrice = (p: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(p);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Anteprima Scaglioni
            <Badge variant="outline">{data.total_products} prodotti</Badge>
            <Badge variant="secondary">{data.method === 'ai' ? '🤖 AI' : '⚙️ Meccanico'}</Badge>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[60vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prodotto</TableHead>
                <TableHead>Costo</TableHead>
                <TableHead>Prezzo attuale</TableHead>
                <TableHead>Fasce generate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suggestions.slice(0, 50).map((s: any) => (
                <TableRow key={s.product_id}>
                  <TableCell>
                    <div>
                      <span className="font-medium text-sm">{s.product_name}</span>
                      <span className="block text-xs text-muted-foreground">{s.sku}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{formatPrice(s.purchase_price)}</TableCell>
                  <TableCell className="text-sm">{s.current_price ? formatPrice(s.current_price) : '—'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {(s.tiers || []).map((t: any, i: number) => {
                        const margin = s.purchase_price > 0
                          ? ((t.unit_price - s.purchase_price) / s.purchase_price * 100).toFixed(0)
                          : '—';
                        const isLowMargin = s.purchase_price > 0 && t.unit_price < s.purchase_price * 1.1;
                        return (
                          <Badge key={i} variant={isLowMargin ? "destructive" : "outline"} className="text-[10px]">
                            {t.min_quantity}+ → {formatPrice(t.unit_price)}
                            {isLowMargin && <AlertTriangle className="w-2.5 h-2.5 ml-0.5" />}
                            <span className="ml-1 opacity-70">({margin}%)</span>
                          </Badge>
                        );
                      })}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {suggestions.length > 50 && (
            <p className="text-sm text-muted-foreground text-center py-2">
              ...e altri {suggestions.length - 50} prodotti
            </p>
          )}
        </ScrollArea>

        <div className="flex justify-between items-center pt-2 border-t">
          <p className="text-sm text-muted-foreground">
            {suggestions.length} prodotti • Le fasce con qty=1 non verranno sovrascritte
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Chiudi</Button>
            <Button onClick={onApply}>
              <Check className="w-4 h-4 mr-2" /> Applica tutti
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
