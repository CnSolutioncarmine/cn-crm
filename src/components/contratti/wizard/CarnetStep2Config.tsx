import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Calculator, Tag, Gift } from "lucide-react";
import { useCarnetPresets } from "@/hooks/useCarnetPresets";
import type { ContractFormData } from "./ContractWizard";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

const FALLBACK_HOUR_PRESETS = [1, 5, 10, 20, 50];

const ACTIVITY_TYPES = [
  { value: "on-site", label: "On-site" },
  { value: "remoto", label: "Remoto" },
  { value: "laboratorio", label: "Laboratorio" },
  { value: "consulenza", label: "Consulenza" },
];

export function CarnetStep2Config({ formData, updateFormData }: Props) {
  const { data: dbPresets = [] } = useCarnetPresets();

  const totalValue = useMemo(() => {
    return (formData.carnet_hours || 0) * (formData.carnet_hourly_rate || 0);
  }, [formData.carnet_hours, formData.carnet_hourly_rate]);

  const activityTypes = formData.carnet_activity_types || [];

  const toggleActivityType = (type: string) => {
    const current = formData.carnet_activity_types || [];
    const updated = current.includes(type)
      ? current.filter(t => t !== type)
      : [...current, type];
    updateFormData({ carnet_activity_types: updated });
  };

  const applyPreset = (hours: number, price?: number) => {
    const updates: Partial<ContractFormData> = {
      carnet_hours: hours,
      carnet_name: `Carnet ${hours} Ore`,
    };
    if (price !== undefined && !formData.carnet_is_gift) {
      updates.carnet_hourly_rate = price / hours;
    }
    updateFormData(updates);
  };

  // Use DB presets if available, otherwise fallback
  const presetButtons = (dbPresets.length > 0
    ? dbPresets.map(p => ({ hours: Number(p.hours), price: Number(p.price) }))
    : FALLBACK_HOUR_PRESETS.map(h => ({ hours: h, price: undefined as number | undefined }))
  ).sort((a, b) => a.hours - b.hours);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Clock className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Configurazione Carnet</h2>
      </div>

      {/* Preset rapidi */}
      <div className="space-y-2">
        <Label>Preset Rapidi</Label>
        <div className="flex flex-wrap gap-2">
          {presetButtons.map(p => (
            <Button
              key={p.hours}
              variant={formData.carnet_hours === p.hours ? "default" : "outline"}
              size="sm"
              onClick={() => applyPreset(p.hours, p.price)}
            >
              {p.hours}h
              {p.price !== undefined && (
                <span className="ml-1 text-xs opacity-70">€{p.price}</span>
              )}
            </Button>
          ))}
        </div>
      </div>

      {/* Nome e Ore */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="carnet_name">Nome Contratto</Label>
          <Input
            id="carnet_name"
            value={formData.carnet_name || ""}
            onChange={e => updateFormData({ carnet_name: e.target.value })}
            placeholder="es. Carnet 10 Ore"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="carnet_hours">Ore Acquistate *</Label>
          <Input
            id="carnet_hours"
            type="number"
            min="0"
            step="0.5"
            value={formData.carnet_hours || ""}
            onChange={e => updateFormData({ carnet_hours: parseFloat(e.target.value) || 0 })}
          />
        </div>
      </div>

      {/* Tariffa e Totale */}
      {!formData.carnet_is_gift && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="carnet_hourly_rate">Tariffa Oraria (€)</Label>
            <Input
              id="carnet_hourly_rate"
              type="number"
              min="0"
              step="0.01"
              value={formData.carnet_hourly_rate || ""}
              onChange={e => updateFormData({ carnet_hourly_rate: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-4 flex items-center gap-3">
              <Calculator className="h-5 w-5 text-primary" />
              <div>
                <div className="text-xs text-muted-foreground">Valore Totale</div>
                <div className="text-xl font-bold text-primary">
                  € {totalValue.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {formData.carnet_is_gift && (
        <Card className="border-green-500/20 bg-green-500/5">
          <CardContent className="pt-4 flex items-center gap-3">
            <Gift className="h-5 w-5 text-green-600" />
            <div>
              <Badge variant="secondary" className="bg-green-100 text-green-800">OMAGGIO</Badge>
              <p className="text-xs text-muted-foreground mt-1">Nessun costo per il cliente</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Toggle Omaggio */}
      <Card className={formData.carnet_is_gift ? "border-green-500/30 bg-green-500/5" : ""}>
        <CardContent className="pt-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="carnet_is_gift" className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-green-600" />
              Carnet Omaggio
            </Label>
            <Switch
              id="carnet_is_gift"
              checked={formData.carnet_is_gift}
              onCheckedChange={checked => {
                updateFormData({ 
                  carnet_is_gift: checked,
                  ...(checked ? { carnet_hourly_rate: 0 } : {}),
                });
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {formData.carnet_is_gift 
              ? "Questo carnet sarà registrato come omaggio (nessun addebito al cliente)"
              : "Il carnet sarà a pagamento secondo la tariffa oraria indicata"}
          </p>
        </CardContent>
      </Card>

      {/* Tipi attività */}
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          <Tag className="h-4 w-4" />
          Tipi di Attività Coperte
        </Label>
        <div className="flex flex-wrap gap-2">
          {ACTIVITY_TYPES.map(at => (
            <Badge
              key={at.value}
              variant={activityTypes.includes(at.value) ? "default" : "outline"}
              className="cursor-pointer select-none"
              onClick={() => toggleActivityType(at.value)}
            >
              {at.label}
            </Badge>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Seleziona i tipi di intervento scalabili dal carnet. Se nessuno selezionato, copre tutti i tipi.
        </p>
      </div>
    </div>
  );
}
