import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, Building2, MapPin, Trash2, Edit, Star } from "lucide-react";
import { AddressAutocompleteField } from "@/components/ui/AddressAutocompleteField";
import type { WizardLocation } from "./types";

interface Step4Props {
  locations: WizardLocation[];
  onChange: (locations: WizardLocation[]) => void;
}

const locationTypeOptions = [
  { value: "legale", label: "Sede Legale" },
  { value: "operativa", label: "Sede Operativa" },
  { value: "magazzino", label: "Magazzino" },
  { value: "punto_vendita", label: "Punto Vendita" },
  { value: "altra", label: "Altra" },
];

const emptyLocation: WizardLocation = {
  location_name: "",
  is_primary: false,
  is_billing_address: false,
  is_shipping_address: false,
};

export const ClientWizardStep4 = ({ locations, onChange }: Step4Props) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [currentLocation, setCurrentLocation] = useState<WizardLocation>(emptyLocation);

  const handleAdd = () => {
    setEditingIndex(null);
    setCurrentLocation({ ...emptyLocation, is_primary: locations.length === 0 });
    setIsDialogOpen(true);
  };

  const handleEdit = (index: number) => {
    setEditingIndex(index);
    setCurrentLocation({ ...locations[index] });
    setIsDialogOpen(true);
  };

  const handleDelete = (index: number) => {
    const updated = locations.filter((_, i) => i !== index);
    // Se eliminata la principale, rendi principale la prima
    if (locations[index].is_primary && updated.length > 0) {
      updated[0].is_primary = true;
    }
    onChange(updated);
  };

  const handleSave = () => {
    let updated = [...locations];
    
    // Se questa è principale, rimuovi il flag dalle altre
    if (currentLocation.is_primary) {
      updated = updated.map(l => ({ ...l, is_primary: false }));
    }
    
    if (editingIndex !== null) {
      updated[editingIndex] = currentLocation;
    } else {
      updated.push(currentLocation);
    }
    
    onChange(updated);
    setIsDialogOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold mb-1">Sedi</h3>
          <p className="text-sm text-muted-foreground">
            Aggiungi le sedi dell'azienda (opzionale)
          </p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-2" />
          Aggiungi Sede
        </Button>
      </div>

      {locations.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Building2 className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground mb-4">
              Nessuna sede aggiunta. Puoi aggiungerne dopo la creazione del cliente.
            </p>
            <Button variant="outline" onClick={handleAdd}>
              <Plus className="w-4 h-4 mr-2" />
              Aggiungi la prima sede
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {locations.map((loc, index) => (
            <Card key={index} className={loc.is_primary ? "border-primary/50 bg-primary/5" : ""}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${loc.is_primary ? "bg-primary/20" : "bg-muted"}`}>
                      <Building2 className={`w-4 h-4 ${loc.is_primary ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                    <div>
                      <p className="font-medium text-sm flex items-center gap-1">
                        {loc.location_name || "Sede"}
                        {loc.is_primary && <Star className="w-3 h-3 text-amber-500 fill-amber-500" />}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {locationTypeOptions.find(o => o.value === loc.location_type)?.label || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(index)}>
                      <Edit className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDelete(index)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
                {loc.address && (
                  <div className="flex items-start gap-1.5 mt-2 text-xs text-muted-foreground">
                    <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                    <span>{[loc.address, loc.postal_code, loc.city, loc.province].filter(Boolean).join(", ")}</span>
                  </div>
                )}
                <div className="flex gap-1 mt-2">
                  {loc.is_billing_address && <Badge variant="outline" className="text-[10px]">Fatturazione</Badge>}
                  {loc.is_shipping_address && <Badge variant="outline" className="text-[10px]">Spedizione</Badge>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Form */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingIndex !== null ? "Modifica Sede" : "Nuova Sede"}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nome Sede</Label>
                <Input
                  value={currentLocation.location_name}
                  onChange={(e) => setCurrentLocation(prev => ({ ...prev, location_name: e.target.value }))}
                  placeholder="Sede Milano"
                />
              </div>
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select 
                  value={currentLocation.location_type || ""} 
                  onValueChange={(v) => setCurrentLocation(prev => ({ ...prev, location_type: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona..." />
                  </SelectTrigger>
                  <SelectContent>
                    {locationTypeOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <AddressAutocompleteField
              value={{
                address: currentLocation.address || "",
                postal_code: currentLocation.postal_code || "",
                city: currentLocation.city || "",
                province: currentLocation.province || "",
              }}
              onChange={(values) => {
                setCurrentLocation(prev => ({
                  ...prev,
                  ...(values.address !== undefined && { address: values.address }),
                  ...(values.postal_code !== undefined && { postal_code: values.postal_code }),
                  ...(values.city !== undefined && { city: values.city }),
                  ...(values.province !== undefined && { province: values.province }),
                }));
              }}
              label="Via/Piazza"
            />

            <div className="space-y-2">
              <Label>Telefono</Label>
              <Input
                value={currentLocation.phone || ""}
                onChange={(e) => setCurrentLocation(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="+39 02 1234567"
              />
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <Label>Sede Principale</Label>
                <Switch
                  checked={currentLocation.is_primary}
                  onCheckedChange={(v) => setCurrentLocation(prev => ({ ...prev, is_primary: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Indirizzo Fatturazione</Label>
                <Switch
                  checked={currentLocation.is_billing_address}
                  onCheckedChange={(v) => setCurrentLocation(prev => ({ ...prev, is_billing_address: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Indirizzo Spedizione</Label>
                <Switch
                  checked={currentLocation.is_shipping_address}
                  onCheckedChange={(v) => setCurrentLocation(prev => ({ ...prev, is_shipping_address: v }))}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleSave}>Salva</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
