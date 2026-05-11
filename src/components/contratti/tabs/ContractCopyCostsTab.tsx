import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Contract, useUpdateContract } from "@/hooks/useContracts";
import { useCopyCounterGroups } from "@/hooks/useCopyCounterGroups";
import { toast } from "sonner";
import { Save, Copy, Info } from "lucide-react";

interface ContractCopyCostsTabProps {
  contract: Contract;
}

export function ContractCopyCostsTab({ contract }: ContractCopyCostsTabProps) {
  const updateContract = useUpdateContract();
  const { groups: counterGroups } = useCopyCounterGroups(contract.id);

  const [formData, setFormData] = useState({
    copies_billing_frequency_mono: contract.copies_billing_frequency_mono || "semestrale",
    copies_billing_frequency_color: contract.copies_billing_frequency_color || "semestrale",
    excess_copies_billing_frequency: contract.excess_copies_billing_frequency || "semestrale",
    copy_cost_start_date: (contract as any).copy_cost_start_date || contract.start_date,
    copy_cost_end_date: (contract as any).copy_cost_end_date || contract.end_date,
    copy_billing_prop_days: (contract as any).copy_billing_prop_days || 0,
    copy_rollover: (contract as any).copy_rollover || false,
    included_copies_bw: contract.included_copies_bw || 0,
    included_copies_color: contract.included_copies_color || 0,
    extra_copy_cost_bw: contract.extra_copy_cost_bw || 0,
    extra_copy_cost_color: contract.extra_copy_cost_color || 0,
    threshold_type: (contract as any).threshold_type || "relative",
    absolute_threshold_mono: (contract as any).absolute_threshold_mono || 0,
    absolute_threshold_color: (contract as any).absolute_threshold_color || 0,
  });

  useEffect(() => {
    setFormData({
      copies_billing_frequency_mono: contract.copies_billing_frequency_mono || "semestrale",
      copies_billing_frequency_color: contract.copies_billing_frequency_color || "semestrale",
      excess_copies_billing_frequency: contract.excess_copies_billing_frequency || "semestrale",
      copy_cost_start_date: (contract as any).copy_cost_start_date || contract.start_date,
      copy_cost_end_date: (contract as any).copy_cost_end_date || contract.end_date,
      copy_billing_prop_days: (contract as any).copy_billing_prop_days || 0,
      copy_rollover: (contract as any).copy_rollover || false,
      included_copies_bw: contract.included_copies_bw || 0,
      included_copies_color: contract.included_copies_color || 0,
      extra_copy_cost_bw: contract.extra_copy_cost_bw || 0,
      extra_copy_cost_color: contract.extra_copy_cost_color || 0,
      threshold_type: (contract as any).threshold_type || "relative",
      absolute_threshold_mono: (contract as any).absolute_threshold_mono || 0,
      absolute_threshold_color: (contract as any).absolute_threshold_color || 0,
    });
  }, [contract]);

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        ...formData,
      });
      toast.success("Costi copia salvati con successo");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  const frequencyLabels: Record<string, string> = {
    mensile: "Mensile",
    bimestrale: "Bimestrale",
    trimestrale: "Trimestrale",
    quadrimestrale: "Quadrimestrale",
    semestrale: "Semestrale",
    annuale: "Annuale",
  };

  return (
    <div className="space-y-6">
      {counterGroups.length > 0 && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Questo contratto ha {counterGroups.length} gruppo/i contatori configurati nella tab "Gruppi Contatori". 
            Le fasce prezzo dei gruppi contatori hanno priorità sui costi copia base configurati qui.
          </AlertDescription>
        </Alert>
      )}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Configurazione Costi Copia</h3>
        <Button onClick={handleSave} disabled={updateContract.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Frequenze */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Frequenze Elaborazione / Fatturazione</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Freq. Copie B/N</Label>
                <Select 
                  value={formData.copies_billing_frequency_mono} 
                  onValueChange={(v) => handleChange("copies_billing_frequency_mono", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(frequencyLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Freq. Copie Colore</Label>
                <Select 
                  value={formData.copies_billing_frequency_color} 
                  onValueChange={(v) => handleChange("copies_billing_frequency_color", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(frequencyLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Freq. Conguaglio / Eccedenze</Label>
              <Select 
                value={formData.excess_copies_billing_frequency} 
                onValueChange={(v) => handleChange("excess_copies_billing_frequency", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(frequencyLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Date Validità */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Validità Costi Copia</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Decorrenza Costi Copia</Label>
                <Input 
                  type="date" 
                  value={formData.copy_cost_start_date}
                  onChange={(e) => handleChange("copy_cost_start_date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Scadenza Costi Copia</Label>
                <Input 
                  type="date" 
                  value={formData.copy_cost_end_date}
                  onChange={(e) => handleChange("copy_cost_end_date", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Giorni Proporzionali Fatturazione</Label>
              <Input
                type="number"
                value={formData.copy_billing_prop_days}
                onChange={(e) => handleChange("copy_billing_prop_days", parseInt(e.target.value) || 0)}
              />
              <p className="text-xs text-muted-foreground">
                Giorni per calcolo proporzionale nel primo/ultimo periodo
              </p>
            </div>

            <div className="flex items-center gap-4 pt-2">
              <Switch
                checked={formData.copy_rollover}
                onCheckedChange={(v) => handleChange("copy_rollover", v)}
              />
              <Label>Abilita Rollover Copie</Label>
            </div>
          </CardContent>
        </Card>

        {/* Copie Incluse */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Copy className="h-4 w-4" />
              Copie Incluse nel Canone
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Copie B/N Incluse</Label>
                <Input
                  type="number"
                  value={formData.included_copies_bw}
                  onChange={(e) => handleChange("included_copies_bw", parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Copie Colore Incluse</Label>
                <Input
                  type="number"
                  value={formData.included_copies_color}
                  onChange={(e) => handleChange("included_copies_color", parseInt(e.target.value) || 0)}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Costi Eccedenze */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Costi Copie Eccedenti</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Costo Copia B/N (€)</Label>
                <Input
                  type="number"
                  step="0.0001"
                  value={formData.extra_copy_cost_bw}
                  onChange={(e) => handleChange("extra_copy_cost_bw", parseFloat(e.target.value) || 0)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label>Costo Copia Colore (€)</Label>
                <Input
                  type="number"
                  step="0.0001"
                  value={formData.extra_copy_cost_color}
                  onChange={(e) => handleChange("extra_copy_cost_color", parseFloat(e.target.value) || 0)}
                  className="font-mono"
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Tipo Soglia</Label>
              <Select 
                value={formData.threshold_type} 
                onValueChange={(v) => handleChange("threshold_type", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relative">Per Periodo</SelectItem>
                  <SelectItem value="absolute">Soglia Assoluta</SelectItem>
                  <SelectItem value="none">Nessuna Soglia</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.threshold_type === "absolute" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Soglia Assoluta B/N</Label>
                  <Input
                    type="number"
                    value={formData.absolute_threshold_mono}
                    onChange={(e) => handleChange("absolute_threshold_mono", parseInt(e.target.value) || 0)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Soglia Assoluta Colore</Label>
                  <Input
                    type="number"
                    value={formData.absolute_threshold_color}
                    onChange={(e) => handleChange("absolute_threshold_color", parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>
            )}

            <div className="bg-muted/50 p-4 rounded-lg text-sm">
              <p className="font-medium mb-1">Riepilogo</p>
              <p className="text-muted-foreground">
                {formData.included_copies_bw.toLocaleString()} copie B/N incluse @ € {formData.extra_copy_cost_bw.toFixed(4)} per eccedente
              </p>
              <p className="text-muted-foreground">
                {formData.included_copies_color.toLocaleString()} copie colore incluse @ € {formData.extra_copy_cost_color.toFixed(4)} per eccedente
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
