import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Clock, Euro, Save } from "lucide-react";
import {
  useCarnetPresets,
  useCreateCarnetPreset,
  useUpdateCarnetPreset,
  useDeleteCarnetPreset,
} from "@/hooks/useCarnetPresets";

export function CarnetPresetsManager() {
  const { data: presets = [], isLoading } = useCarnetPresets();
  const createPreset = useCreateCarnetPreset();
  const updatePreset = useUpdateCarnetPreset();
  const deletePreset = useDeleteCarnetPreset();

  const [newHours, setNewHours] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValues, setEditValues] = useState<{ hours: string; price: string }>({ hours: "", price: "" });

  const handleAdd = () => {
    const hours = parseFloat(newHours);
    const price = parseFloat(newPrice);
    if (!hours || !price) return;
    createPreset.mutate({ hours, price, sort_order: presets.length }, {
      onSuccess: () => { setNewHours(""); setNewPrice(""); },
    });
  };

  const startEdit = (preset: { id: string; hours: number; price: number }) => {
    setEditingId(preset.id);
    setEditValues({ hours: String(preset.hours), price: String(preset.price) });
  };

  const saveEdit = (id: string) => {
    const hours = parseFloat(editValues.hours);
    const price = parseFloat(editValues.price);
    if (!hours || !price) return;
    updatePreset.mutate({ id, hours, price }, {
      onSuccess: () => setEditingId(null),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          Prezzi Carnet Ore
        </CardTitle>
        <CardDescription>
          Configura i preset dei carnet ore con i relativi prezzi (IVA esclusa). Questi verranno mostrati nel wizard di creazione contratto.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ore</TableHead>
              <TableHead>Prezzo (€ + IVA)</TableHead>
              <TableHead>Tariffa Oraria</TableHead>
              <TableHead className="w-24">Azioni</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {presets.map((preset) => (
              <TableRow key={preset.id}>
                <TableCell>
                  {editingId === preset.id ? (
                    <Input
                      type="number"
                      value={editValues.hours}
                      onChange={(e) => setEditValues(v => ({ ...v, hours: e.target.value }))}
                      className="w-24"
                    />
                  ) : (
                    <span className="font-medium">{preset.hours}h</span>
                  )}
                </TableCell>
                <TableCell>
                  {editingId === preset.id ? (
                    <Input
                      type="number"
                      value={editValues.price}
                      onChange={(e) => setEditValues(v => ({ ...v, price: e.target.value }))}
                      className="w-32"
                    />
                  ) : (
                    <span>€ {Number(preset.price).toLocaleString("it-IT", { minimumFractionDigits: 2 })}</span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {editingId === preset.id
                    ? `€ ${(parseFloat(editValues.price) / parseFloat(editValues.hours) || 0).toFixed(2)}/h`
                    : `€ ${(Number(preset.price) / Number(preset.hours)).toFixed(2)}/h`}
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {editingId === preset.id ? (
                      <Button size="icon" variant="ghost" onClick={() => saveEdit(preset.id)}>
                        <Save className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button size="icon" variant="ghost" onClick={() => startEdit(preset)}>
                        <Euro className="h-4 w-4" />
                      </Button>
                    )}
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deletePreset.mutate(preset.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}

            {/* Add new row */}
            <TableRow>
              <TableCell>
                <Input
                  type="number"
                  placeholder="Ore"
                  value={newHours}
                  onChange={(e) => setNewHours(e.target.value)}
                  className="w-24"
                />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  placeholder="Prezzo"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-32"
                />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {newHours && newPrice
                  ? `€ ${(parseFloat(newPrice) / parseFloat(newHours)).toFixed(2)}/h`
                  : "-"}
              </TableCell>
              <TableCell>
                <Button size="icon" variant="ghost" onClick={handleAdd} disabled={!newHours || !newPrice}>
                  <Plus className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>

        {presets.length === 0 && !isLoading && (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun preset configurato. Aggiungi il primo preset sopra.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
