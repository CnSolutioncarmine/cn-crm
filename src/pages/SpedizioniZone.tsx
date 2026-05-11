import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Edit, Trash2, MapPin } from "lucide-react";
import {
  useShippingZones,
  useCreateShippingZone,
  useUpdateShippingZone,
  useDeleteShippingZone,
  ShippingZone,
} from "@/hooks/useShippingZones";

const DAYS = [
  { value: "lunedi", label: "Lunedì" },
  { value: "martedi", label: "Martedì" },
  { value: "mercoledi", label: "Mercoledì" },
  { value: "giovedi", label: "Giovedì" },
  { value: "venerdi", label: "Venerdì" },
  { value: "sabato", label: "Sabato" },
];

const COLORS = [
  "#3b82f6", // blue
  "#10b981", // green
  "#f59e0b", // amber
  "#ef4444", // red
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
];

export default function SpedizioniZone() {
  const { data: zones, isLoading } = useShippingZones();
  const createZone = useCreateShippingZone();
  const updateZone = useUpdateShippingZone();
  const deleteZone = useDeleteShippingZone();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<ShippingZone | null>(null);
  const [formData, setFormData] = useState({
    nome: "",
    colore: "#3b82f6",
    giorno: "lunedi",
  });

  const handleEdit = (zone: ShippingZone) => {
    setEditingZone(zone);
    setFormData({
      nome: zone.nome,
      colore: zone.colore,
      giorno: zone.giorno,
    });
    setDialogOpen(true);
  };

  const handleCreate = () => {
    setEditingZone(null);
    setFormData({ nome: "", colore: "#3b82f6", giorno: "lunedi" });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingZone) {
      await updateZone.mutateAsync({ id: editingZone.id, ...formData });
    } else {
      await createZone.mutateAsync(formData);
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: number) => {
    if (confirm("Sei sicuro di voler eliminare questa zona? Le spedizioni associate non verranno eliminate.")) {
      deleteZone.mutate(id);
    }
  };

  const getDayLabel = (value: string) => {
    return DAYS.find(d => d.value === value)?.label || value;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Gestione Zone di Consegna
          </CardTitle>
          <Button onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-2" />
            Nuova Zona
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
          ) : zones?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Nessuna zona configurata. Crea la prima zona per iniziare.
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Colore</TableHead>
                    <TableHead>Nome Zona</TableHead>
                    <TableHead>Giorno Consegna</TableHead>
                    <TableHead className="w-[100px]">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zones?.map((zone) => (
                    <TableRow key={zone.id}>
                      <TableCell>
                        <div
                          className="w-8 h-8 rounded-full border-2"
                          style={{ backgroundColor: zone.colore }}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{zone.nome}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{getDayLabel(zone.giorno)}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(zone)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(zone.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingZone ? "Modifica Zona" : "Nuova Zona"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="nome">Nome Zona *</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Es: Zona Nord, Centro Storico..."
                required
              />
            </div>

            <div>
              <Label htmlFor="giorno">Giorno Consegna *</Label>
              <Select
                value={formData.giorno}
                onValueChange={(val) => setFormData({ ...formData, giorno: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAYS.map((day) => (
                    <SelectItem key={day.value} value={day.value}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Colore</Label>
              <div className="flex gap-2 mt-2 flex-wrap">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`w-8 h-8 rounded-full border-2 transition-transform ${
                      formData.colore === color
                        ? "scale-110 border-foreground"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ backgroundColor: color }}
                    onClick={() => setFormData({ ...formData, colore: color })}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={createZone.isPending || updateZone.isPending}>
                {editingZone ? "Salva" : "Crea"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
