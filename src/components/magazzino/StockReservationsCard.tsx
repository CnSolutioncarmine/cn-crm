import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { Lock, X, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  useStockReservations, useCancelStockReservation, StockReservation 
} from "@/hooks/useWarehouseAdvanced";

interface StockReservationsCardProps {
  warehouseId?: string;
}

const REFERENCE_LABELS: Record<string, string> = {
  ticket: 'Ticket',
  order: 'Ordine',
  transfer: 'Trasferimento',
  production: 'Produzione',
};

export function StockReservationsCard({ warehouseId }: StockReservationsCardProps) {
  const { data: reservations = [], isLoading } = useStockReservations(warehouseId);
  const cancelReservation = useCancelStockReservation();

  const handleCancel = (id: string) => {
    if (confirm('Annullare questa prenotazione?')) {
      cancelReservation.mutate(id);
    }
  };

  if (isLoading) {
    return <div className="animate-pulse h-48 bg-muted rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          Prenotazioni Stock
          {reservations.length > 0 && (
            <Badge variant="secondary" className="ml-2">
              {reservations.length} attive
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {reservations.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nessuna prenotazione attiva
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Articolo</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead className="text-right">Quantità</TableHead>
                <TableHead>Riferimento</TableHead>
                <TableHead>Prenotato il</TableHead>
                <TableHead>Scade</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservations.map((reservation) => (
                <TableRow key={reservation.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{reservation.consumable?.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {reservation.consumable?.sku}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{reservation.warehouse?.name}</TableCell>
                  <TableCell className="text-right font-medium">
                    {reservation.quantity}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {REFERENCE_LABELS[reservation.reference_type] || reservation.reference_type}
                      </Badge>
                      <Button variant="ghost" size="icon" className="h-6 w-6">
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    {format(new Date(reservation.reserved_at), 'dd/MM/yyyy HH:mm', { locale: it })}
                  </TableCell>
                  <TableCell>
                    {reservation.expires_at ? (
                      <span className="text-muted-foreground">
                        {format(new Date(reservation.expires_at), 'dd/MM/yyyy', { locale: it })}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => handleCancel(reservation.id)}
                      disabled={cancelReservation.isPending}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
