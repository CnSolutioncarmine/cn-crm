import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Trash2, Edit, Printer, Monitor, Server, Package, FileCode } from "lucide-react";
import type { ProductCategory } from "@/hooks/useRentalQuoteItems";

const categoryConfig: Record<ProductCategory, { label: string; icon: React.ElementType; color: string }> = {
  stampante: { label: "Stampante", icon: Printer, color: "bg-blue-500/10 text-blue-500" },
  computer: { label: "Computer", icon: Monitor, color: "bg-purple-500/10 text-purple-500" },
  server_networking: { label: "Server/Network", icon: Server, color: "bg-orange-500/10 text-orange-500" },
  cancelleria: { label: "Cancelleria", icon: Package, color: "bg-green-500/10 text-green-500" },
  software: { label: "Software", icon: FileCode, color: "bg-pink-500/10 text-pink-500" },
};

interface QuoteItemsListProps {
  items: any[];
  mode: "rental" | "sale";
  onEdit?: (item: any) => void;
  onDelete?: (id: string) => void;
  readOnly?: boolean;
}

export default function QuoteItemsList({ items, mode, onEdit, onDelete, readOnly }: QuoteItemsListProps) {
  if (items.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground border rounded-lg border-dashed">
        Nessun prodotto aggiunto. Clicca su "Aggiungi Prodotto" per iniziare.
      </div>
    );
  }

  const getTotalMonthly = () => items.reduce((acc, item) => acc + (Number(item.monthly_fee) * item.quantity), 0);
  const getTotalPrice = () => items.reduce((acc, item) => acc + Number(item.final_price || item.list_price * item.quantity), 0);

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Prodotto</TableHead>
            <TableHead>Categoria</TableHead>
            <TableHead className="text-center">Qtà</TableHead>
            {mode === "rental" ? (
              <TableHead className="text-right">Canone/mese + IVA</TableHead>
            ) : (
              <>
                <TableHead className="text-right">Prezzo + IVA</TableHead>
                <TableHead className="text-right">Sconto</TableHead>
                <TableHead className="text-right">Totale</TableHead>
              </>
            )}
            {!readOnly && <TableHead className="text-right">Azioni</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const cat = categoryConfig[item.product_category as ProductCategory] || categoryConfig.stampante;
            const Icon = cat.icon;
            return (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cat.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-medium">{item.brand ? `${item.brand} ` : ""}{item.model}</p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1">{item.description}</p>
                      )}
                      {/* Dettagli specifici per categoria */}
                      {item.product_category === "computer" && item.cpu && (
                        <p className="text-xs text-muted-foreground">{item.cpu} | {item.ram} | {item.storage}</p>
                      )}
                      {item.product_category === "software" && item.license_type && (
                        <p className="text-xs text-muted-foreground">Licenza {item.license_type} | {item.users_included} utenti</p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={cat.color}>
                    {cat.label}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">{item.quantity}</TableCell>
                {mode === "rental" ? (
                  <TableCell className="text-right font-medium">
                    € {(Number(item.monthly_fee) * item.quantity).toFixed(2)} + IVA
                  </TableCell>
                ) : (
                  <>
                    <TableCell className="text-right">€ {Number(item.list_price).toFixed(2)} + IVA</TableCell>
                    <TableCell className="text-right">
                      {Number(item.discount_percentage) > 0 ? `${item.discount_percentage}%` : "-"}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      € {Number(item.final_price).toFixed(2)} + IVA
                    </TableCell>
                  </>
                )}
                {!readOnly && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {onEdit && (
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEdit(item)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                      )}
                      {onDelete && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-destructive" 
                          onClick={() => onDelete(item.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Totale */}
      <div className="flex justify-end">
        <div className="bg-muted/50 rounded-lg px-6 py-3">
          {mode === "rental" ? (
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Canone Mensile Totale</p>
              <p className="text-2xl font-bold">€ {getTotalMonthly().toFixed(2)} + IVA /mese</p>
            </div>
          ) : (
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Totale Preventivo</p>
              <p className="text-2xl font-bold">€ {getTotalPrice().toFixed(2)} + IVA</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
