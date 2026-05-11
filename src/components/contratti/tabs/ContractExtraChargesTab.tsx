import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useContractExtraCharges, CHARGE_TYPES } from "@/hooks/useContractExtraCharges";
import { Save, Car, Phone, MapPin, Settings, Package, Wrench } from "lucide-react";
import { toast } from "sonner";

interface ContractExtraChargesTabProps {
  contractId: string;
}

interface ChargeConfig {
  enabled: boolean;
  rate_type: string;
  rate_value: number;
  distance_mode: string;
  reduced_rate_enabled: boolean;
  reduced_rate_percent: number;
  from_price_list: boolean;
}

export function ContractExtraChargesTab({ contractId }: ContractExtraChargesTabProps) {
  const { charges, isLoading, saveCharge } = useContractExtraCharges(contractId);

  const [configs, setConfigs] = useState<Record<string, ChargeConfig>>({});

  useEffect(() => {
    const newConfigs: Record<string, ChargeConfig> = {};
    CHARGE_TYPES.forEach(type => {
      const existing = charges.find(c => c.charge_type === type.value);
      newConfigs[type.value] = {
        enabled: existing?.enabled ?? false,
        rate_type: existing?.rate_type || "hourly",
        rate_value: existing?.rate_value || 0,
        distance_mode: existing?.distance_mode || "round_trip",
        reduced_rate_enabled: existing?.reduced_rate_enabled ?? false,
        reduced_rate_percent: existing?.reduced_rate_percent || 0,
        from_price_list: existing?.from_price_list ?? false,
      };
    });
    setConfigs(newConfigs);
  }, [charges]);

  const updateConfig = (chargeType: string, field: keyof ChargeConfig, value: any) => {
    setConfigs(prev => ({
      ...prev,
      [chargeType]: { ...prev[chargeType], [field]: value },
    }));
  };

  const handleSave = async (chargeType: string) => {
    try {
      await saveCharge.mutateAsync({
        charge_type: chargeType,
        ...configs[chargeType],
      });
    } catch (error) {
      // Error handled in hook
    }
  };

  const handleSaveAll = async () => {
    try {
      for (const type of CHARGE_TYPES) {
        await saveCharge.mutateAsync({
          charge_type: type.value,
          ...configs[type.value],
        });
      }
      toast.success("Tutti gli addebiti salvati");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  const getIcon = (chargeType: string) => {
    switch (chargeType) {
      case 'travel_time': return <Car className="h-4 w-4" />;
      case 'call_out': return <Phone className="h-4 w-4" />;
      case 'mileage': return <MapPin className="h-4 w-4" />;
      case 'vehicles': return <Car className="h-4 w-4" />;
      case 'equipment': return <Settings className="h-4 w-4" />;
      case 'services': return <Wrench className="h-4 w-4" />;
      case 'parts': return <Package className="h-4 w-4" />;
      case 'consumables': return <Package className="h-4 w-4" />;
      default: return <Settings className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return <div className="p-4">Caricamento...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Configurazione Altri Addebiti</h3>
        <Button onClick={handleSaveAll} disabled={saveCharge.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva Tutto
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {CHARGE_TYPES.map(type => (
          <Card key={type.value} className={configs[type.value]?.enabled ? "" : "opacity-60"}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  {getIcon(type.value)}
                  {type.label}
                </CardTitle>
                <Switch
                  checked={configs[type.value]?.enabled ?? false}
                  onCheckedChange={(v) => updateConfig(type.value, "enabled", v)}
                />
              </div>
            </CardHeader>
            {configs[type.value]?.enabled && (
              <CardContent className="space-y-4">
                {/* Tempo di viaggio */}
                {type.value === 'travel_time' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Modalità</Label>
                      <Select 
                        value={configs[type.value]?.rate_type || "hourly"} 
                        onValueChange={(v) => updateConfig(type.value, "rate_type", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hourly">Tariffa Oraria</SelectItem>
                          <SelectItem value="included">Incluso in MP</SelectItem>
                          <SelectItem value="separate">Separato</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Tariffa (€/h)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={configs[type.value]?.rate_value || 0}
                        onChange={(e) => updateConfig(type.value, "rate_value", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                )}

                {/* Diritto di chiamata */}
                {type.value === 'call_out' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Modalità</Label>
                        <Select 
                          value={configs[type.value]?.rate_type || "log"} 
                          onValueChange={(v) => updateConfig(type.value, "rate_type", v)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="log">A LOG</SelectItem>
                            <SelectItem value="per_activity">Ogni Attività</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Importo (€)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          value={configs[type.value]?.rate_value || 0}
                          onChange={(e) => updateConfig(type.value, "rate_value", parseFloat(e.target.value) || 0)}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <Switch
                        checked={configs[type.value]?.reduced_rate_enabled ?? false}
                        onCheckedChange={(v) => updateConfig(type.value, "reduced_rate_enabled", v)}
                      />
                      <Label>Applica Tariffa Ridotta</Label>
                    </div>
                  </>
                )}

                {/* Rimborso chilometrico */}
                {type.value === 'mileage' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Calcolo Distanza</Label>
                      <Select 
                        value={configs[type.value]?.distance_mode || "round_trip"} 
                        onValueChange={(v) => updateConfig(type.value, "distance_mode", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="one_way">Sola Andata</SelectItem>
                          <SelectItem value="half_round">Metà A/R</SelectItem>
                          <SelectItem value="round_trip">Andata e Ritorno</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Costo (€/km)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={configs[type.value]?.rate_value || 0}
                        onChange={(e) => updateConfig(type.value, "rate_value", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                )}

                {/* Automezzi / Attrezzature */}
                {(type.value === 'vehicles' || type.value === 'equipment') && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Modalità</Label>
                      <Select 
                        value={configs[type.value]?.rate_type || "hourly"} 
                        onValueChange={(v) => updateConfig(type.value, "rate_type", v)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hourly">Tariffa Oraria</SelectItem>
                          <SelectItem value="km">Tariffa km</SelectItem>
                          <SelectItem value="log">A LOG</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Tariffa (€)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={configs[type.value]?.rate_value || 0}
                        onChange={(e) => updateConfig(type.value, "rate_value", parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                )}

                {/* Prestazioni / Ricambi / Consumabili */}
                {(type.value === 'services' || type.value === 'parts' || type.value === 'consumables') && (
                  <div className="flex items-center gap-4">
                    <Switch
                      checked={configs[type.value]?.from_price_list ?? false}
                      onCheckedChange={(v) => updateConfig(type.value, "from_price_list", v)}
                    />
                    <Label>Da Listino</Label>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
