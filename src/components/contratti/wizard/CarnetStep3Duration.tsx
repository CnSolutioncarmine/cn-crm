import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar, AlertTriangle } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";
import type { ContractStatus } from "@/hooks/useContracts";
import { ContractGroupSection } from "./ContractGroupSection";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

export function CarnetStep3Duration({ formData, updateFormData }: Props) {
  const hasValidity = (formData.carnet_validity_months ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Calendar className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Durata e Validità</h2>
      </div>

      {/* Data inizio e stato */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start_date">Data Inizio *</Label>
          <Input
            id="start_date"
            type="date"
            value={formData.start_date instanceof Date
              ? formData.start_date.toISOString().split("T")[0]
              : ""}
            onChange={e => updateFormData({ start_date: new Date(e.target.value) })}
          />
        </div>
        <div className="space-y-2">
          <Label>Stato Iniziale</Label>
          <Select
            value={formData.status}
            onValueChange={v => updateFormData({ status: v as ContractStatus })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bozza">Bozza</SelectItem>
              <SelectItem value="attivo">Attivo</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Validità */}
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
          <Label htmlFor="has_validity" className="cursor-pointer">
            Scadenza / Validità temporale
          </Label>
          <Switch
            id="has_validity"
            checked={hasValidity}
            onCheckedChange={checked => {
              updateFormData({
                carnet_validity_months: checked ? 12 : null,
                duration_months: checked ? 12 : 12,
              });
            }}
          />
        </div>

        {hasValidity && (
          <div className="max-w-xs space-y-2">
            <Label htmlFor="validity_months">Validità (mesi)</Label>
            <Input
              id="validity_months"
              type="number"
              min="1"
              value={formData.carnet_validity_months ?? 12}
              onChange={e => {
                const v = parseInt(e.target.value) || 12;
                updateFormData({ carnet_validity_months: v, duration_months: v });
              }}
            />
            <p className="text-xs text-muted-foreground">
              Il carnet scadrà dopo questo periodo, anche se ci sono ore residue.
            </p>
          </div>
        )}
      </div>

      {/* Soglia alert */}
      <div className="space-y-2">
        <Label htmlFor="alert_threshold" className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Soglia Alert Ore Residue
        </Label>
        <div className="max-w-xs">
          <Input
            id="alert_threshold"
            type="number"
            min="0"
            step="0.5"
            value={formData.carnet_alert_threshold ?? 1}
            onChange={e => updateFormData({ carnet_alert_threshold: parseFloat(e.target.value) || 1 })}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Verrà mostrato un avviso quando le ore residue scenderanno sotto questa soglia.
        </p>
      </div>

      {/* === BUNDLE / GRUPPO CONTRATTO === */}
      <ContractGroupSection formData={formData} updateFormData={updateFormData} />
    </div>
  );
}
