import { useState } from "react";
import { Plus, Package, Trash2, Search, Box } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  useTicketMaterials,
  useAddTicketMaterial,
  useRemoveTicketMaterial,
  useConsumables,
} from "@/hooks/useTicketMaterials";

interface TecnicoMaterialsProps {
  ticketId: string;
  isActive: boolean;
}

export function TecnicoMaterials({ ticketId, isActive }: TecnicoMaterialsProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [manualMode, setManualMode] = useState(false);
  const [formData, setFormData] = useState({
    material_name: "",
    material_code: "",
    quantity: 1,
    unit_cost: 0,
    notes: "",
  });

  const { data: materials = [], isLoading } = useTicketMaterials(ticketId);
  const { data: consumables = [] } = useConsumables();
  const addMaterial = useAddTicketMaterial();
  const removeMaterial = useRemoveTicketMaterial();

  const filteredConsumables = consumables.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddFromStock = (consumable: typeof consumables[0]) => {
    addMaterial.mutate(
      {
        ticket_id: ticketId,
        material_name: consumable.name,
        material_code: consumable.sku,
        quantity: 1,
        unit_cost: consumable.sale_price || consumable.purchase_cost || 0,
        from_stock: true,
      },
      {
        onSuccess: () => {
          setIsDialogOpen(false);
          setSearchTerm("");
        },
      }
    );
  };

  const handleAddManual = () => {
    if (!formData.material_name.trim()) return;

    addMaterial.mutate(
      {
        ticket_id: ticketId,
        material_name: formData.material_name,
        material_code: formData.material_code || undefined,
        quantity: formData.quantity,
        unit_cost: formData.unit_cost,
        from_stock: false,
        notes: formData.notes || undefined,
      },
      {
        onSuccess: () => {
          setIsDialogOpen(false);
          setManualMode(false);
          setFormData({
            material_name: "",
            material_code: "",
            quantity: 1,
            unit_cost: 0,
            notes: "",
          });
        },
      }
    );
  };

  const handleRemove = (id: string) => {
    removeMaterial.mutate({ id, ticketId });
  };

  const totalCost = materials.reduce((sum, m) => sum + (m.total_cost || 0), 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Package className="h-4 w-4" />
            Materiali Utilizzati
          </CardTitle>
          {isActive && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  Aggiungi
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Aggiungi Materiale</DialogTitle>
                </DialogHeader>

                {!manualMode ? (
                  <div className="space-y-4">
                    {/* Search from stock */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Cerca nel magazzino..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>

                    {/* Stock items */}
                    <ScrollArea className="h-[200px]">
                      {filteredConsumables.length > 0 ? (
                        <div className="space-y-2">
                          {filteredConsumables.map((consumable) => (
                            <button
                              key={consumable.id}
                              onClick={() => handleAddFromStock(consumable)}
                              className="w-full text-left p-3 rounded-lg border hover:bg-muted transition-colors"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium text-sm">{consumable.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {consumable.sku}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <Badge variant="secondary" className="text-xs">
                                    {consumable.quantity} disp.
                                  </Badge>
                                  {consumable.sale_price && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                      €{consumable.sale_price.toFixed(2)}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-muted-foreground">
                          <Box className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">Nessun articolo trovato</p>
                        </div>
                      )}
                    </ScrollArea>

                    {/* Manual entry button */}
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setManualMode(true)}
                    >
                      Inserimento manuale
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Nome materiale *</Label>
                      <Input
                        placeholder="Es: Toner nero"
                        value={formData.material_name}
                        onChange={(e) =>
                          setFormData({ ...formData, material_name: e.target.value })
                        }
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Codice articolo</Label>
                      <Input
                        placeholder="Es: TN-1234"
                        value={formData.material_code}
                        onChange={(e) =>
                          setFormData({ ...formData, material_code: e.target.value })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Quantità</Label>
                        <Input
                          type="number"
                          min={1}
                          value={formData.quantity}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              quantity: parseInt(e.target.value) || 1,
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Costo unitario (€)</Label>
                        <Input
                          type="number"
                          min={0}
                          step={0.01}
                          value={formData.unit_cost}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              unit_cost: parseFloat(e.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Note</Label>
                      <Input
                        placeholder="Note opzionali"
                        value={formData.notes}
                        onChange={(e) =>
                          setFormData({ ...formData, notes: e.target.value })
                        }
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={() => setManualMode(false)}
                      >
                        Indietro
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={handleAddManual}
                        disabled={!formData.material_name.trim() || addMaterial.isPending}
                      >
                        Aggiungi
                      </Button>
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-4 text-muted-foreground">
            Caricamento...
          </div>
        ) : materials.length > 0 ? (
          <div className="space-y-3">
            {materials.map((material) => (
              <div
                key={material.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm truncate">
                      {material.material_name}
                    </p>
                    {material.from_stock && (
                      <Badge variant="secondary" className="text-xs">
                        Magazzino
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                    {material.material_code && <span>{material.material_code}</span>}
                    <span>×{material.quantity || 1}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-sm font-medium">
                    €{(material.total_cost || 0).toFixed(2)}
                  </p>
                  {isActive && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive"
                      onClick={() => handleRemove(material.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}

            {/* Total */}
            <div className="flex items-center justify-between pt-3 border-t">
              <p className="font-medium">Totale materiali</p>
              <p className="font-bold text-lg">€{totalCost.toFixed(2)}</p>
            </div>
          </div>
        ) : (
          <div className="text-center py-6 text-muted-foreground">
            <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nessun materiale registrato</p>
            {isActive && (
              <p className="text-xs mt-1">Aggiungi i materiali utilizzati</p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
