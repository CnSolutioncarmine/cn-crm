import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, MessageSquare, Calculator, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ContractFormData } from "./ContractWizard";
import type { SlaType } from "@/hooks/useContracts";
import { GiftToggleCard } from "./GiftToggleCard";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  durationMonths: number;
  monthlyFee: number;
}

const slaOptions: { value: SlaType; label: string }[] = [
  { value: "8h", label: "8 ore" },
  { value: "24h", label: "24 ore" },
  { value: "48h", label: "48 ore" },
];

export function WizardStep4Options({ formData, updateFormData, durationMonths, monthlyFee }: Props) {
  // Calculate automatic penalty
  const autoCalculatedPenalty = useMemo(() => {
    return monthlyFee * durationMonths;
  }, [monthlyFee, durationMonths]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Settings className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Opzioni e Note</h2>
      </div>

      {/* Toggle Omaggio */}
      <GiftToggleCard
        checked={formData.is_gift}
        onChange={(checked) => updateFormData({ is_gift: checked, ...(checked ? { monthly_fee: 0 } : {}) })}
      />

      {/* Servizi inclusi */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Servizi Inclusi</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <Label htmlFor="toner_included" className="cursor-pointer">Toner Incluso</Label>
              <Switch
                id="toner_included"
                checked={formData.toner_included}
                onCheckedChange={(checked) => updateFormData({ toner_included: checked })}
              />
            </div>
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <Label htmlFor="assistance_included" className="cursor-pointer">Assistenza Inclusa</Label>
              <Switch
                id="assistance_included"
                checked={formData.assistance_included}
                onCheckedChange={(checked) => updateFormData({ assistance_included: checked })}
              />
            </div>
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <Label htmlFor="parts_included" className="cursor-pointer">Ricambi Inclusi</Label>
              <Switch
                id="parts_included"
                checked={formData.parts_included}
                onCheckedChange={(checked) => updateFormData({ parts_included: checked })}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SLA e Fatturazione */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label>SLA Intervento</Label>
          <Select
            value={formData.sla || "none"}
            onValueChange={(value) => updateFormData({ sla: (value === "none" ? "" : value) as SlaType })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Seleziona SLA" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Nessuno</SelectItem>
              {slaOptions.map((sla) => (
                <SelectItem key={sla.value} value={sla.value}>
                  {sla.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="billing_day">Giorno Fatturazione</Label>
          <Input
            id="billing_day"
            type="number"
            min="1"
            max="28"
            value={formData.billing_day}
            onChange={(e) => updateFormData({ billing_day: parseInt(e.target.value) || 1 })}
          />
        </div>
      </div>

      {/* Rinnovo e Indicizzazione */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardContent className="pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto_renewal">Rinnovo Automatico</Label>
              <Switch
                id="auto_renewal"
                checked={formData.auto_renewal}
                onCheckedChange={(checked) => updateFormData({ auto_renewal: checked })}
              />
            </div>
            {formData.auto_renewal && (
              <div className="space-y-2">
                <Label htmlFor="renewal_months">Durata Rinnovo (mesi)</Label>
                <Input
                  id="renewal_months"
                  type="number"
                  min="1"
                  value={formData.renewal_months}
                  onChange={(e) => updateFormData({ renewal_months: parseInt(e.target.value) || 12 })}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="istat_indexed">Indicizzazione ISTAT</Label>
              <Switch
                id="istat_indexed"
                checked={formData.istat_indexed}
                onCheckedChange={(checked) => updateFormData({ istat_indexed: checked })}
              />
            </div>
            {formData.istat_indexed && (
              <div className="space-y-2">
                <Label htmlFor="istat_percentage">Percentuale (%)</Label>
                <Input
                  id="istat_percentage"
                  type="number"
                  min="0"
                  step="0.1"
                  value={formData.istat_percentage}
                  onChange={(e) => updateFormData({ istat_percentage: parseFloat(e.target.value) || 0 })}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Penale Recesso Automatica */}
      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Calculator className="h-4 w-4 text-amber-600" />
            Penale Recesso Anticipato
            <Badge variant="outline" className="text-xs ml-auto">Calcolo Automatico</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="p-3 bg-background/80 rounded-md border">
            <div className="text-xs font-medium text-muted-foreground mb-2">
              Formula di calcolo:
            </div>
            <div className="text-sm font-mono">
              Penale = Canone mensile × Mesi residui
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="text-center p-2 bg-background/80 rounded-md">
              <div className="text-muted-foreground text-xs">Canone + IVA</div>
              <div className="font-medium">€ {monthlyFee.toFixed(2)}</div>
            </div>
            <div className="text-center p-2 bg-background/80 rounded-md">
              <div className="text-muted-foreground text-xs">Durata</div>
              <div className="font-medium">{durationMonths} mesi</div>
            </div>
            <div className="text-center p-2 bg-primary/10 rounded-md border border-primary/20">
              <div className="text-muted-foreground text-xs">Penale Max</div>
              <div className="font-bold text-amber-700 dark:text-amber-400">
                € {autoCalculatedPenalty.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <AlertCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
            <span>
              La penale si calcola automaticamente in base ai mesi residui alla data del recesso.
              Nessuna percentuale o importo aggiuntivo viene applicato.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Note */}
      <div className="space-y-2">
        <Label htmlFor="notes" className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          Note
        </Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={(e) => updateFormData({ notes: e.target.value })}
          placeholder="Inserisci eventuali note aggiuntive..."
          rows={4}
        />
      </div>
    </div>
  );
}
