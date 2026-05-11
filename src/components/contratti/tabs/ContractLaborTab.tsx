import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useContractLaborSettings } from "@/hooks/useContractLaborSettings";
import { Save, Wrench, Clock, Percent } from "lucide-react";

interface ContractLaborTabProps {
  contractId: string;
}

export function ContractLaborTab({ contractId }: ContractLaborTabProps) {
  const { settings, isLoading, saveSettings } = useContractLaborSettings(contractId);

  const [formData, setFormData] = useState({
    price_list_type: "default",
    charge_code: "",
    intervention_enabled: true,
    installation_enabled: true,
    hotline_enabled: true,
    remote_assistance_enabled: true,
    labor_charge_mode: "hourly",
    min_billable_minutes: 0,
    rounding_minutes: 1,
    fractional_billing: true,
    lab_non_billable_minutes: 0,
    lab_min_billable_minutes: 0,
    onsite_non_billable_minutes: 0,
    onsite_min_billable_minutes: 0,
    reduced_rate_enabled: false,
    reduced_rate_percent: 0,
    reduced_rate_fixed: 0,
    reduced_rate_after_minutes: 0,
  });

  useEffect(() => {
    if (settings) {
      setFormData({
        price_list_type: settings.price_list_type || "default",
        charge_code: settings.charge_code || "",
        intervention_enabled: settings.intervention_enabled ?? true,
        installation_enabled: settings.installation_enabled ?? true,
        hotline_enabled: settings.hotline_enabled ?? true,
        remote_assistance_enabled: settings.remote_assistance_enabled ?? true,
        labor_charge_mode: settings.labor_charge_mode || "hourly",
        min_billable_minutes: settings.min_billable_minutes || 0,
        rounding_minutes: settings.rounding_minutes || 1,
        fractional_billing: settings.fractional_billing ?? true,
        lab_non_billable_minutes: settings.lab_non_billable_minutes || 0,
        lab_min_billable_minutes: settings.lab_min_billable_minutes || 0,
        onsite_non_billable_minutes: settings.onsite_non_billable_minutes || 0,
        onsite_min_billable_minutes: settings.onsite_min_billable_minutes || 0,
        reduced_rate_enabled: settings.reduced_rate_enabled ?? false,
        reduced_rate_percent: settings.reduced_rate_percent || 0,
        reduced_rate_fixed: settings.reduced_rate_fixed || 0,
        reduced_rate_after_minutes: settings.reduced_rate_after_minutes || 0,
      });
    }
  }, [settings]);

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    saveSettings.mutate(formData);
  };

  if (isLoading) {
    return <div className="p-4">Caricamento...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Configurazione Addebito Manodopera</h3>
        <Button onClick={handleSave} disabled={saveSettings.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tipi Listino */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Wrench className="h-4 w-4" />
              Configurazione Tipi Listino
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Tipo Listino</Label>
              <Select 
                value={formData.price_list_type} 
                onValueChange={(v) => handleChange("price_list_type", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default</SelectItem>
                  <SelectItem value="by_code">Per Codici</SelectItem>
                  <SelectItem value="by_technician">Per Tecnici</SelectItem>
                  <SelectItem value="by_category">Per Categorie</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.price_list_type === "by_code" && (
              <div className="space-y-2">
                <Label>Codice Addebito</Label>
                <Input
                  value={formData.charge_code}
                  onChange={(e) => handleChange("charge_code", e.target.value)}
                  placeholder="Codice listino"
                />
              </div>
            )}

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm font-medium">Tipi Servizio Abilitati</Label>
              
              <div className="flex items-center justify-between">
                <Label className="font-normal">Intervento</Label>
                <Switch
                  checked={formData.intervention_enabled}
                  onCheckedChange={(v) => handleChange("intervention_enabled", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="font-normal">Installazione</Label>
                <Switch
                  checked={formData.installation_enabled}
                  onCheckedChange={(v) => handleChange("installation_enabled", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="font-normal">Hotline</Label>
                <Switch
                  checked={formData.hotline_enabled}
                  onCheckedChange={(v) => handleChange("hotline_enabled", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="font-normal">Teleassistenza</Label>
                <Switch
                  checked={formData.remote_assistance_enabled}
                  onCheckedChange={(v) => handleChange("remote_assistance_enabled", v)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Modalità Addebito */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Modalità Addebito Manodopera
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Modalità</Label>
              <Select 
                value={formData.labor_charge_mode} 
                onValueChange={(v) => handleChange("labor_charge_mode", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Tariffa Oraria</SelectItem>
                  <SelectItem value="log">A LOG</SelectItem>
                  <SelectItem value="daily">Giornata</SelectItem>
                  <SelectItem value="half_day">Mezza Giornata</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Non addebitare se &lt; (min)</Label>
                <Input
                  type="number"
                  value={formData.min_billable_minutes}
                  onChange={(e) => handleChange("min_billable_minutes", parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Arrotondamento (min)</Label>
                <Input
                  type="number"
                  value={formData.rounding_minutes}
                  onChange={(e) => handleChange("rounding_minutes", parseInt(e.target.value) || 1)}
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <Switch
                checked={formData.fractional_billing}
                onCheckedChange={(v) => handleChange("fractional_billing", v)}
              />
              <Label>Fatturazione Frazionata</Label>
            </div>
          </CardContent>
        </Card>

        {/* Configurazione Laboratorio/On-Site */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configurazione Laboratorio / On-Site</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Laboratorio</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Minuti non addebitabili</Label>
                  <Input
                    type="number"
                    value={formData.lab_non_billable_minutes}
                    onChange={(e) => handleChange("lab_non_billable_minutes", parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Minimo addebitabile</Label>
                  <Input
                    type="number"
                    value={formData.lab_min_billable_minutes}
                    onChange={(e) => handleChange("lab_min_billable_minutes", parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label className="text-sm font-medium">On-Site</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Minuti non addebitabili</Label>
                  <Input
                    type="number"
                    value={formData.onsite_non_billable_minutes}
                    onChange={(e) => handleChange("onsite_non_billable_minutes", parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Minimo addebitabile</Label>
                  <Input
                    type="number"
                    value={formData.onsite_min_billable_minutes}
                    onChange={(e) => handleChange("onsite_min_billable_minutes", parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tariffa Ridotta */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Percent className="h-4 w-4" />
              Tariffa Ridotta
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Switch
                checked={formData.reduced_rate_enabled}
                onCheckedChange={(v) => handleChange("reduced_rate_enabled", v)}
              />
              <Label>Abilita Tariffa Ridotta</Label>
            </div>

            {formData.reduced_rate_enabled && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Riduzione (%)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.reduced_rate_percent}
                      onChange={(e) => handleChange("reduced_rate_percent", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Oppure Importo Fisso (€)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.reduced_rate_fixed}
                      onChange={(e) => handleChange("reduced_rate_fixed", parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Applica dopo (minuti)</Label>
                  <Input
                    type="number"
                    value={formData.reduced_rate_after_minutes}
                    onChange={(e) => handleChange("reduced_rate_after_minutes", parseInt(e.target.value) || 0)}
                  />
                  <p className="text-xs text-muted-foreground">
                    La tariffa ridotta si applica dopo i primi X minuti di intervento
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
