import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { PriceTier } from "@/hooks/useProductDetail";

interface PriceTiersTableProps {
  tiers: PriceTier[];
  currentQuantity: number;
  sellingUnit?: string;
}

export function PriceTiersTable({ tiers, currentQuantity, sellingUnit = "PZ" }: PriceTiersTableProps) {
  if (tiers.length <= 1) return null;

  const formatPrice = (price: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(price);

  // Find active tier for current quantity
  const activeTierIndex = tiers.reduce((best, tier, i) => {
    return currentQuantity >= tier.min_quantity ? i : best;
  }, 0);

  return (
    <div className="space-y-2">
      <h4 className="font-medium text-sm">Prezzi per quantità</h4>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[120px]">Quantità min.</TableHead>
            <TableHead>Prezzo unitario + IVA</TableHead>
            <TableHead className="text-right">Risparmio</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tiers.map((tier, i) => {
            const isActive = i === activeTierIndex;
            return (
              <TableRow
                key={tier.min_quantity}
                className={isActive ? "bg-primary/5 font-medium" : ""}
              >
                <TableCell>
                  <div className="flex items-center gap-2">
                    {tier.min_quantity} {sellingUnit}
                    {isActive && (
                      <Badge variant="default" className="text-[10px] px-1.5 py-0">
                        Attivo
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {formatPrice(tier.unit_price)}
                  <span className="text-xs text-muted-foreground ml-1">+ IVA</span>
                </TableCell>
                <TableCell className="text-right">
                  {tier.savings_percent > 0 ? (
                    <span className="text-green-600 font-medium">-{tier.savings_percent}%</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
