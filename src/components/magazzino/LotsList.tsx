import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Plus, Package, AlertTriangle, Calendar } from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { 
  useInventoryLots, useExpiringLots, useCreateInventoryLot, InventoryLot 
} from "@/hooks/useWarehouseAdvanced";

interface LotsListProps {
  consumableId?: string;
  showExpiring?: boolean;
}

const LOT_STATUSES = [
  { value: 'available', label: 'Disponibile', variant: 'default' as const },
  { value: 'reserved', label: 'Riservato', variant: 'secondary' as const },
  { value: 'quarantine', label: 'Quarantena', variant: 'destructive' as const },
  { value: 'expired', label: 'Scaduto', variant: 'destructive' as const },
  { value: 'depleted', label: 'Esaurito', variant: 'outline' as const },
];

export function LotsList({ consumableId, showExpiring = false }: LotsListProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    consumable_id: consumableId || '',
    lot_number: '',
    batch_number: '',
    serial_number: '',
    manufacturing_date: '',
    expiry_date: '',
    purchase_price: '',
    quantity_received: '',
    notes: '',
  });

  const { data: allLots = [], isLoading: loadingAll } = useInventoryLots(consumableId);
  const { data: expiringLots = [], isLoading: loadingExpiring } = useExpiringLots(30);
  const createLot = useCreateInventoryLot();

  const lots = showExpiring ? expiringLots : allLots;
  const isLoading = showExpiring ? loadingExpiring : loadingAll;

  const handleOpenDialog = () => {
    setFormData({
      consumable_id: consumableId || '',
      lot_number: '',
      batch_number: '',
      serial_number: '',
      manufacturing_date: '',
      expiry_date: '',
      purchase_price: '',
      quantity_received: '',
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    await createLot.mutateAsync({
      consumable_id: formData.consumable_id,
      lot_number: formData.lot_number,
      batch_number: formData.batch_number || undefined,
      serial_number: formData.serial_number || undefined,
      manufacturing_date: formData.manufacturing_date || undefined,
      expiry_date: formData.expiry_date || undefined,
      purchase_price: formData.purchase_price ? parseFloat(formData.purchase_price) : undefined,
      quantity_received: parseInt(formData.quantity_received) || 0,
      notes: formData.notes || undefined,
    });
    setDialogOpen(false);
  };

  const getStatusBadge = (status: string) => {
    const found = LOT_STATUSES.find(s => s.value === status);
    return (
      <Badge variant={found?.variant || 'outline'}>
        {found?.label || status}
      </Badge>
    );
  };

  const getExpiryInfo = (expiryDate?: string) => {
    if (!expiryDate) return null;
    const days = differenceInDays(new Date(expiryDate), new Date());
    if (days < 0) {
      return <Badge variant="destructive">Scaduto</Badge>;
    } else if (days <= 7) {
      return <Badge variant="destructive">{days}g</Badge>;
    } else if (days <= 30) {
      return <Badge variant="secondary">{days}g</Badge>;
    }
    return <span className="text-muted-foreground">{days}g</span>;
  };

  if (isLoading) {
    return <div className="animate-pulse h-48 bg-muted rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          {showExpiring ? (
            <>
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Lotti in Scadenza
            </>
          ) : (
            <>
              <Package className="h-5 w-5" />
              Gestione Lotti
            </>
          )}
        </CardTitle>
        {!showExpiring && (
          <Button size="sm" onClick={handleOpenDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo Lotto
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {lots.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            {showExpiring ? "Nessun lotto in scadenza" : "Nessun lotto registrato"}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lotto</TableHead>
                <TableHead>Articolo</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Scadenza</TableHead>
                <TableHead className="text-right">Qtà Rimanente</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lots.map((lot) => (
                <TableRow key={lot.id}>
                  <TableCell className="font-mono font-medium">{lot.lot_number}</TableCell>
                  <TableCell>{lot.consumable?.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {lot.batch_number || '-'}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {lot.expiry_date ? (
                        <>
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {format(new Date(lot.expiry_date), 'dd/MM/yyyy', { locale: it })}
                          {getExpiryInfo(lot.expiry_date)}
                        </>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {lot.quantity_remaining}
                    <span className="text-muted-foreground">
                      /{lot.quantity_received}
                    </span>
                  </TableCell>
                  <TableCell>{getStatusBadge(lot.status)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuovo Lotto</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Numero Lotto *</Label>
                <Input
                  value={formData.lot_number}
                  onChange={(e) => setFormData({ ...formData, lot_number: e.target.value })}
                  placeholder="LOT-2025-001"
                />
              </div>
              <div>
                <Label>Batch</Label>
                <Input
                  value={formData.batch_number}
                  onChange={(e) => setFormData({ ...formData, batch_number: e.target.value })}
                  placeholder="B001"
                />
              </div>
            </div>

            <div>
              <Label>Numero Seriale</Label>
              <Input
                value={formData.serial_number}
                onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                placeholder="SN-123456"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Data Produzione</Label>
                <Input
                  type="date"
                  value={formData.manufacturing_date}
                  onChange={(e) => setFormData({ ...formData, manufacturing_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Data Scadenza</Label>
                <Input
                  type="date"
                  value={formData.expiry_date}
                  onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Quantità Ricevuta *</Label>
                <Input
                  type="number"
                  value={formData.quantity_received}
                  onChange={(e) => setFormData({ ...formData, quantity_received: e.target.value })}
                  placeholder="100"
                />
              </div>
              <div>
                <Label>Prezzo Acquisto</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.purchase_price}
                  onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                  placeholder="25.00"
                />
              </div>
            </div>

            <div>
              <Label>Note</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Note aggiuntive..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createLot.isPending || !formData.lot_number || !formData.quantity_received}
            >
              Crea Lotto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
