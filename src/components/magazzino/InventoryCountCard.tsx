import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { 
  ClipboardList, Plus, Play, CheckCircle, AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  useInventoryCounts, useCreateInventoryCount, InventoryCount 
} from "@/hooks/useWarehouseAdvanced";
import { useWarehouses } from "@/hooks/useWarehouses";

interface InventoryCountCardProps {
  warehouseId?: string;
  onSelectCount?: (count: InventoryCount) => void;
}

const COUNT_TYPES = [
  { value: 'full', label: 'Inventario Completo' },
  { value: 'cycle', label: 'Inventario Ciclico' },
  { value: 'spot', label: 'Conteggio Spot' },
];

const STATUS_LABELS: Record<string, { label: string; variant: any }> = {
  draft: { label: 'Bozza', variant: 'outline' },
  in_progress: { label: 'In Corso', variant: 'default' },
  completed: { label: 'Completato', variant: 'secondary' },
  cancelled: { label: 'Annullato', variant: 'destructive' },
};

export function InventoryCountCard({ warehouseId, onSelectCount }: InventoryCountCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    warehouse_id: warehouseId || '',
    count_type: 'full',
    scheduled_date: '',
    notes: '',
  });

  const { data: counts = [], isLoading } = useInventoryCounts(warehouseId);
  const { data: warehouses = [] } = useWarehouses();
  const createCount = useCreateInventoryCount();

  const handleOpenDialog = () => {
    setFormData({
      warehouse_id: warehouseId || '',
      count_type: 'full',
      scheduled_date: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    await createCount.mutateAsync({
      warehouse_id: formData.warehouse_id,
      count_type: formData.count_type,
      scheduled_date: formData.scheduled_date || undefined,
      notes: formData.notes || undefined,
    });
    setDialogOpen(false);
  };

  const getProgress = (count: InventoryCount) => {
    if (count.total_items === 0) return 0;
    return Math.round((count.counted_items / count.total_items) * 100);
  };

  if (isLoading) {
    return <div className="animate-pulse h-48 bg-muted rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5" />
          Inventari Fisici
        </CardTitle>
        <Button size="sm" onClick={handleOpenDialog}>
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Inventario
        </Button>
      </CardHeader>
      <CardContent>
        {counts.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nessun inventario programmato
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Magazzino</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Progresso</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {counts.map((count) => (
                <TableRow key={count.id}>
                  <TableCell className="font-medium">
                    {count.warehouse?.name}
                    {count.zone && (
                      <span className="text-muted-foreground text-sm ml-2">
                        ({count.zone.code})
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {COUNT_TYPES.find(t => t.value === count.count_type)?.label}
                  </TableCell>
                  <TableCell>
                    {count.scheduled_date && 
                      format(new Date(count.scheduled_date), 'dd/MM/yyyy', { locale: it })}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Progress value={getProgress(count)} className="w-16" />
                      <span className="text-sm text-muted-foreground">
                        {count.counted_items}/{count.total_items}
                      </span>
                      {count.variance_items > 0 && (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_LABELS[count.status]?.variant || 'outline'}>
                      {STATUS_LABELS[count.status]?.label || count.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectCount?.(count)}
                    >
                      {count.status === 'draft' ? (
                        <>
                          <Play className="h-4 w-4 mr-1" />
                          Avvia
                        </>
                      ) : count.status === 'in_progress' ? (
                        <>
                          <ClipboardList className="h-4 w-4 mr-1" />
                          Continua
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Visualizza
                        </>
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuovo Inventario</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {!warehouseId && (
              <div>
                <Label>Magazzino *</Label>
                <Select
                  value={formData.warehouse_id}
                  onValueChange={(v) => setFormData({ ...formData, warehouse_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona magazzino" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Tipo Inventario</Label>
              <Select
                value={formData.count_type}
                onValueChange={(v) => setFormData({ ...formData, count_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COUNT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Data Prevista</Label>
              <Input
                type="date"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
              />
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
              disabled={createCount.isPending || !formData.warehouse_id}
            >
              Crea Inventario
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
