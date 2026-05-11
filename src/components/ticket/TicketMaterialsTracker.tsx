import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Package, Plus, Trash2, Loader2 } from "lucide-react";
import { useTicketMaterials, useAddTicketMaterial, useDeleteTicketMaterial, TicketMaterial } from "@/hooks/useTicketContext";
import { toast } from "sonner";

interface TicketMaterialsTrackerProps {
  ticketId: string;
  companyId: string;
  readOnly?: boolean;
}

export function TicketMaterialsTracker({ ticketId, companyId, readOnly = false }: TicketMaterialsTrackerProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    material_name: '',
    material_code: '',
    quantity: 1,
    unit_cost: 0,
    from_stock: false,
    notes: ''
  });

  const { data: materials = [], isLoading } = useTicketMaterials(ticketId);
  const addMaterial = useAddTicketMaterial();
  const deleteMaterial = useDeleteTicketMaterial();

  const totalCost = materials.reduce((sum, m) => sum + (m.total_cost || 0), 0);

  const handleSubmit = async () => {
    if (!formData.material_name.trim()) {
      toast.error("Inserisci il nome del materiale");
      return;
    }

    try {
      await addMaterial.mutateAsync({
        ticket_id: ticketId,
        company_id: companyId,
        material_name: formData.material_name,
        material_code: formData.material_code || null,
        quantity: formData.quantity,
        unit_cost: formData.unit_cost,
        from_stock: formData.from_stock,
        notes: formData.notes || null
      });
      setIsDialogOpen(false);
      setFormData({
        material_name: '',
        material_code: '',
        quantity: 1,
        unit_cost: 0,
        from_stock: false,
        notes: ''
      });
      toast.success("Materiale aggiunto");
    } catch (error) {
      toast.error("Errore nell'aggiunta del materiale");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMaterial.mutateAsync(id);
      toast.success("Materiale rimosso");
    } catch (error) {
      toast.error("Errore nella rimozione");
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Package className="h-5 w-5" />
            Materiali Utilizzati
          </CardTitle>
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">
              Totale: €{totalCost.toFixed(2)}
            </span>
            {!readOnly && (
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    Aggiungi
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Aggiungi Materiale</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Nome materiale *</Label>
                        <Input
                          value={formData.material_name}
                          onChange={(e) => setFormData({ ...formData, material_name: e.target.value })}
                          placeholder="es. Toner TK-1170"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Codice</Label>
                        <Input
                          value={formData.material_code}
                          onChange={(e) => setFormData({ ...formData, material_code: e.target.value })}
                          placeholder="es. TK1170"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Quantità</Label>
                        <Input
                          type="number"
                          min={1}
                          value={formData.quantity}
                          onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Costo unitario (€)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min={0}
                          value={formData.unit_cost}
                          onChange={(e) => setFormData({ ...formData, unit_cost: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={formData.from_stock}
                        onCheckedChange={(checked) => setFormData({ ...formData, from_stock: checked })}
                      />
                      <Label>Prelevato da magazzino</Label>
                    </div>
                    <div className="space-y-2">
                      <Label>Note</Label>
                      <Input
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Note aggiuntive..."
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                        Annulla
                      </Button>
                      <Button onClick={handleSubmit} disabled={addMaterial.isPending}>
                        {addMaterial.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        Aggiungi
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : materials.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nessun materiale registrato
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Materiale</TableHead>
                <TableHead className="text-center">Qtà</TableHead>
                <TableHead className="text-right">Costo Unit.</TableHead>
                <TableHead className="text-right">Totale</TableHead>
                {!readOnly && <TableHead className="w-10"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {materials.map((material) => (
                <TableRow key={material.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{material.material_name}</p>
                      {material.material_code && (
                        <p className="text-xs text-muted-foreground">{material.material_code}</p>
                      )}
                      {material.from_stock && (
                        <span className="text-xs text-blue-600">Da magazzino</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">{material.quantity}</TableCell>
                  <TableCell className="text-right">€{material.unit_cost.toFixed(2)}</TableCell>
                  <TableCell className="text-right font-medium">€{material.total_cost.toFixed(2)}</TableCell>
                  {!readOnly && (
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => handleDelete(material.id)}
                        disabled={deleteMaterial.isPending}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
