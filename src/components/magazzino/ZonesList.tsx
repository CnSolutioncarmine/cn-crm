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
import { Switch } from "@/components/ui/switch";
import { Plus, Edit2, LayoutGrid, Thermometer } from "lucide-react";
import { 
  useWarehouseZones, useCreateWarehouseZone, useUpdateWarehouseZone, WarehouseZone 
} from "@/hooks/useWarehouseAdvanced";
import { useWarehouses } from "@/hooks/useWarehouses";

interface ZonesListProps {
  warehouseId?: string;
}

const ZONE_TYPES = [
  { value: 'storage', label: 'Stoccaggio' },
  { value: 'picking', label: 'Prelievo' },
  { value: 'receiving', label: 'Ricevimento' },
  { value: 'shipping', label: 'Spedizione' },
  { value: 'quarantine', label: 'Quarantena' },
];

export function ZonesList({ warehouseId }: ZonesListProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<WarehouseZone | null>(null);
  const [formData, setFormData] = useState({
    warehouse_id: warehouseId || '',
    code: '',
    name: '',
    zone_type: 'storage',
    temperature_controlled: false,
    min_temperature: '',
    max_temperature: '',
    capacity: '',
    notes: '',
    is_active: true,
  });

  const { data: zones = [], isLoading } = useWarehouseZones(warehouseId);
  const { data: warehouses = [] } = useWarehouses();
  const createZone = useCreateWarehouseZone();
  const updateZone = useUpdateWarehouseZone();

  const handleOpenDialog = (zone?: WarehouseZone) => {
    if (zone) {
      setEditingZone(zone);
      setFormData({
        warehouse_id: zone.warehouse_id,
        code: zone.code,
        name: zone.name,
        zone_type: zone.zone_type,
        temperature_controlled: zone.temperature_controlled,
        min_temperature: zone.min_temperature?.toString() || '',
        max_temperature: zone.max_temperature?.toString() || '',
        capacity: zone.capacity?.toString() || '',
        notes: zone.notes || '',
        is_active: zone.is_active,
      });
    } else {
      setEditingZone(null);
      setFormData({
        warehouse_id: warehouseId || '',
        code: '',
        name: '',
        zone_type: 'storage',
        temperature_controlled: false,
        min_temperature: '',
        max_temperature: '',
        capacity: '',
        notes: '',
        is_active: true,
      });
    }
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    const data = {
      warehouse_id: formData.warehouse_id,
      code: formData.code,
      name: formData.name,
      zone_type: formData.zone_type,
      temperature_controlled: formData.temperature_controlled,
      min_temperature: formData.min_temperature ? parseFloat(formData.min_temperature) : null,
      max_temperature: formData.max_temperature ? parseFloat(formData.max_temperature) : null,
      capacity: formData.capacity ? parseInt(formData.capacity) : null,
      notes: formData.notes || null,
      is_active: formData.is_active,
    };

    if (editingZone) {
      await updateZone.mutateAsync({ id: editingZone.id, ...data });
    } else {
      await createZone.mutateAsync(data);
    }
    setDialogOpen(false);
  };

  const getZoneTypeBadge = (type: string) => {
    const found = ZONE_TYPES.find(t => t.value === type);
    return found?.label || type;
  };

  if (isLoading) {
    return <div className="animate-pulse h-48 bg-muted rounded-lg" />;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5" />
          Zone Magazzino
        </CardTitle>
        <Button size="sm" onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          Nuova Zona
        </Button>
      </CardHeader>
      <CardContent>
        {zones.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Nessuna zona configurata
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Codice</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Magazzino</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Temperatura</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {zones.map((zone) => (
                <TableRow key={zone.id}>
                  <TableCell className="font-mono">{zone.code}</TableCell>
                  <TableCell className="font-medium">{zone.name}</TableCell>
                  <TableCell>{zone.warehouse?.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{getZoneTypeBadge(zone.zone_type)}</Badge>
                  </TableCell>
                  <TableCell>
                    {zone.temperature_controlled ? (
                      <div className="flex items-center gap-1 text-blue-600">
                        <Thermometer className="h-4 w-4" />
                        {zone.min_temperature}° - {zone.max_temperature}°C
                      </div>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={zone.is_active ? "default" : "secondary"}>
                      {zone.is_active ? "Attiva" : "Inattiva"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenDialog(zone)}
                    >
                      <Edit2 className="h-4 w-4" />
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
            <DialogTitle>
              {editingZone ? "Modifica Zona" : "Nuova Zona"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {!warehouseId && (
              <div>
                <Label>Magazzino</Label>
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

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Codice</Label>
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="A01"
                />
              </div>
              <div>
                <Label>Nome</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Zona A - Toner"
                />
              </div>
            </div>

            <div>
              <Label>Tipo Zona</Label>
              <Select
                value={formData.zone_type}
                onValueChange={(v) => setFormData({ ...formData, zone_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ZONE_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={formData.temperature_controlled}
                onCheckedChange={(v) => setFormData({ ...formData, temperature_controlled: v })}
              />
              <Label>Temperatura controllata</Label>
            </div>

            {formData.temperature_controlled && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Temperatura Min (°C)</Label>
                  <Input
                    type="number"
                    value={formData.min_temperature}
                    onChange={(e) => setFormData({ ...formData, min_temperature: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Temperatura Max (°C)</Label>
                  <Input
                    type="number"
                    value={formData.max_temperature}
                    onChange={(e) => setFormData({ ...formData, max_temperature: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div>
              <Label>Capacità</Label>
              <Input
                type="number"
                value={formData.capacity}
                onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                placeholder="Numero di ubicazioni"
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(v) => setFormData({ ...formData, is_active: v })}
              />
              <Label>Zona attiva</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createZone.isPending || updateZone.isPending}
            >
              {editingZone ? "Salva" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
