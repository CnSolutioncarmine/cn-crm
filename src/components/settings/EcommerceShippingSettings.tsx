import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, Plus, Pencil, Trash2, Truck } from "lucide-react";
import { EcommerceSettings, useUpdateEcommerceSettings } from "@/hooks/useEcommerceSettings";
import { 
  useEcommerceShippingMethods, 
  useCreateShippingMethod, 
  useUpdateShippingMethod, 
  useDeleteShippingMethod,
  EcommerceShippingMethod,
  ShippingCarrier 
} from "@/hooks/useEcommerceShipping";
import { EcommerceShippingCostTiers } from "./EcommerceShippingCostTiers";
interface Props {
  settings: EcommerceSettings;
}

const CARRIERS: ShippingCarrier[] = ["GLS", "BRT", "SDA", "Poste", "DHL", "UPS", "FedEx", "Altro"];

export function EcommerceShippingSettings({ settings }: Props) {
  const updateSettings = useUpdateEcommerceSettings();
  const { data: methods = [], isLoading } = useEcommerceShippingMethods();
  const createMethod = useCreateShippingMethod();
  const updateMethod = useUpdateShippingMethod();
  const deleteMethod = useDeleteShippingMethod();
  
  const [freeThreshold, setFreeThreshold] = useState(settings.free_shipping_threshold?.toString() || "100");
  const [defaultCost, setDefaultCost] = useState(settings.default_shipping_cost.toString());
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<EcommerceShippingMethod | null>(null);
  
  // Form state
  const [methodName, setMethodName] = useState("");
  const [methodCarrier, setMethodCarrier] = useState<ShippingCarrier>("GLS");
  const [methodDescription, setMethodDescription] = useState("");
  const [methodBaseCost, setMethodBaseCost] = useState("7.90");
  const [methodCostPerKg, setMethodCostPerKg] = useState("0");
  const [methodFreeAbove, setMethodFreeAbove] = useState("");
  const [methodDaysMin, setMethodDaysMin] = useState("2");
  const [methodDaysMax, setMethodDaysMax] = useState("4");
  const [methodTrackingUrl, setMethodTrackingUrl] = useState("");
  const [methodIsDefault, setMethodIsDefault] = useState(false);
  const [methodIsActive, setMethodIsActive] = useState(true);

  useEffect(() => {
    setFreeThreshold(settings.free_shipping_threshold?.toString() || "100");
    setDefaultCost(settings.default_shipping_cost.toString());
  }, [settings]);

  const handleSaveThresholds = async () => {
    await updateSettings.mutateAsync({
      id: settings.id,
      free_shipping_threshold: parseFloat(freeThreshold) || null,
      default_shipping_cost: parseFloat(defaultCost) || 0,
    });
  };

  const openCreateDialog = () => {
    setEditingMethod(null);
    setMethodName("");
    setMethodCarrier("GLS");
    setMethodDescription("");
    setMethodBaseCost("7.90");
    setMethodCostPerKg("0");
    setMethodFreeAbove("");
    setMethodDaysMin("2");
    setMethodDaysMax("4");
    setMethodTrackingUrl("");
    setMethodIsDefault(false);
    setMethodIsActive(true);
    setIsDialogOpen(true);
  };

  const openEditDialog = (method: EcommerceShippingMethod) => {
    setEditingMethod(method);
    setMethodName(method.name);
    setMethodCarrier(method.carrier);
    setMethodDescription(method.description || "");
    setMethodBaseCost(method.base_cost.toString());
    setMethodCostPerKg(method.cost_per_kg.toString());
    setMethodFreeAbove(method.free_above?.toString() || "");
    setMethodDaysMin(method.delivery_days_min?.toString() || "1");
    setMethodDaysMax(method.delivery_days_max?.toString() || "5");
    setMethodTrackingUrl(method.tracking_url_template || "");
    setMethodIsDefault(method.is_default);
    setMethodIsActive(method.is_active);
    setIsDialogOpen(true);
  };

  const handleSaveMethod = async () => {
    const methodData = {
      name: methodName,
      carrier: methodCarrier,
      description: methodDescription || null,
      base_cost: parseFloat(methodBaseCost) || 0,
      cost_per_kg: parseFloat(methodCostPerKg) || 0,
      free_above: methodFreeAbove ? parseFloat(methodFreeAbove) : null,
      min_weight_kg: 0,
      max_weight_kg: 999,
      delivery_days_min: parseInt(methodDaysMin) || 1,
      delivery_days_max: parseInt(methodDaysMax) || 5,
      tracking_url_template: methodTrackingUrl || null,
      is_default: methodIsDefault,
      is_active: methodIsActive,
      sort_order: editingMethod?.sort_order || methods.length,
    };

    if (editingMethod) {
      await updateMethod.mutateAsync({ id: editingMethod.id, ...methodData });
    } else {
      await createMethod.mutateAsync(methodData);
    }
    setIsDialogOpen(false);
  };

  const handleDeleteMethod = async (id: string) => {
    if (confirm("Eliminare questo metodo di spedizione?")) {
      await deleteMethod.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Global Settings */}
      <div className="p-4 border rounded-lg space-y-4">
        <h3 className="font-medium flex items-center gap-2">
          <Truck className="w-4 h-4" />
          Impostazioni Globali Spedizione
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Soglia Spedizione Gratuita (€)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={freeThreshold}
              onChange={(e) => setFreeThreshold(e.target.value)}
              placeholder="100.00"
            />
            <p className="text-xs text-muted-foreground">
              Ordini sopra questo importo hanno spedizione gratuita
            </p>
          </div>
          <div className="space-y-2">
            <Label>Costo Spedizione Base (€)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={defaultCost}
              onChange={(e) => setDefaultCost(e.target.value)}
              placeholder="7.90"
            />
            <p className="text-xs text-muted-foreground">
              Costo default quando nessun metodo specifico è selezionato
            </p>
          </div>
        </div>
        <div className="flex justify-end">
          <Button size="sm" onClick={handleSaveThresholds} disabled={updateSettings.isPending}>
            {updateSettings.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            Salva
          </Button>
        </div>
      </div>

      {/* Shipping Methods */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium">Metodi di Spedizione</h3>
            <p className="text-sm text-muted-foreground">
              Configura i corrieri e i costi per la spedizione
            </p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="w-4 h-4 mr-2" />
            Nuovo Metodo
          </Button>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : methods.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-lg">
            Nessun metodo di spedizione configurato.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Metodo</TableHead>
                <TableHead>Corriere</TableHead>
                <TableHead>Costo Base</TableHead>
                <TableHead>Gratis da</TableHead>
                <TableHead>Tempi</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead className="w-24">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {methods.map((method) => (
                <TableRow key={method.id}>
                  <TableCell>
                    <div className="font-medium">{method.name}</div>
                    {method.is_default && (
                      <span className="text-xs text-primary">Default</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="px-2 py-1 text-xs rounded-full bg-muted">
                      {method.carrier}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono">€{method.base_cost.toFixed(2)}</TableCell>
                  <TableCell className="font-mono">
                    {method.free_above ? `€${method.free_above.toFixed(2)}` : "-"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {method.delivery_days_min}-{method.delivery_days_max} gg
                  </TableCell>
                  <TableCell>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      method.is_active 
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" 
                        : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                    }`}>
                      {method.is_active ? "Attivo" : "Inattivo"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEditDialog(method)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive" 
                        onClick={() => handleDeleteMethod(method.id)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Shipping Cost Tiers (Desktoo) */}
      <Separator />
      <EcommerceShippingCostTiers />

      {/* Method Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingMethod ? "Modifica Metodo" : "Nuovo Metodo di Spedizione"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input
                  value={methodName}
                  onChange={(e) => setMethodName(e.target.value)}
                  placeholder="GLS Standard"
                />
              </div>
              <div className="space-y-2">
                <Label>Corriere</Label>
                <Select value={methodCarrier} onValueChange={(v) => setMethodCarrier(v as ShippingCarrier)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CARRIERS.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input
                value={methodDescription}
                onChange={(e) => setMethodDescription(e.target.value)}
                placeholder="Consegna in 2-4 giorni lavorativi"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Costo Base (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={methodBaseCost}
                  onChange={(e) => setMethodBaseCost(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Costo per Kg (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={methodCostPerKg}
                  onChange={(e) => setMethodCostPerKg(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Gratuito sopra (€)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={methodFreeAbove}
                onChange={(e) => setMethodFreeAbove(e.target.value)}
                placeholder="Lascia vuoto per usare soglia globale"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Giorni Minimi</Label>
                <Input
                  type="number"
                  min="1"
                  value={methodDaysMin}
                  onChange={(e) => setMethodDaysMin(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Giorni Massimi</Label>
                <Input
                  type="number"
                  min="1"
                  value={methodDaysMax}
                  onChange={(e) => setMethodDaysMax(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>URL Template Tracking</Label>
              <Input
                value={methodTrackingUrl}
                onChange={(e) => setMethodTrackingUrl(e.target.value)}
                placeholder="https://tracking.gls-italy.com/?match={tracking}"
              />
              <p className="text-xs text-muted-foreground">
                Usa {"{tracking}"} come placeholder per il numero di tracking
              </p>
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch checked={methodIsDefault} onCheckedChange={setMethodIsDefault} />
                  <Label className="cursor-pointer">Default</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={methodIsActive} onCheckedChange={setMethodIsActive} />
                  <Label className="cursor-pointer">Attivo</Label>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleSaveMethod} 
              disabled={!methodName || createMethod.isPending || updateMethod.isPending}
            >
              {(createMethod.isPending || updateMethod.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingMethod ? "Aggiorna" : "Crea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
