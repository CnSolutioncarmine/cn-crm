import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, MessageSquare, Clock, Building2, Tag, Calendar, ShieldAlert, Gift } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  clientName: string;
}

export function CarnetStep4Summary({ formData, updateFormData, clientName }: Props) {
  const totalValue = useMemo(() => {
    return (formData.carnet_hours || 0) * (formData.carnet_hourly_rate || 0);
  }, [formData.carnet_hours, formData.carnet_hourly_rate]);

  const activityTypes = formData.carnet_activity_types || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Settings className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Opzioni e Riepilogo</h2>
      </div>

      {/* Opzioni avanzate */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="pt-4 space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="auto_renewal">Rinnovo Automatico</Label>
              <Switch
                id="auto_renewal"
                checked={formData.auto_renewal}
                onCheckedChange={checked => updateFormData({ auto_renewal: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="allow_negative" className="flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                Consenti Saldo Negativo
              </Label>
              <Switch
                id="allow_negative"
                checked={formData.carnet_allow_negative ?? false}
                onCheckedChange={checked => updateFormData({ carnet_allow_negative: checked })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4 space-y-3">
            <Label>Priorità Scalamento Multi-Carnet</Label>
            <Select
              value={formData.carnet_priority_rule || "fifo_date"}
              onValueChange={v => updateFormData({ carnet_priority_rule: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fifo_date">FIFO per data acquisto</SelectItem>
                <SelectItem value="nearest_expiry">Per scadenza più vicina</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Regola per scegliere da quale carnet scalare le ore se il cliente ne ha più di uno attivo.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Note */}
      <div className="space-y-2">
        <Label htmlFor="notes" className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4" />
          Note
        </Label>
        <Textarea
          id="notes"
          value={formData.notes}
          onChange={e => updateFormData({ notes: e.target.value })}
          placeholder="Note aggiuntive..."
          rows={3}
        />
      </div>

      {/* Riepilogo */}
      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Riepilogo Carnet</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 text-sm">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Cliente:</span>
              <strong>{clientName || "—"}</strong>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Carnet:</span>
              <strong>{formData.carnet_name || `${formData.carnet_hours}h`}</strong>
              <span className="text-muted-foreground">—</span>
              <strong>{formData.carnet_hours}h</strong>
              {formData.carnet_is_gift ? (
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  <Gift className="h-3 w-3 mr-1" />
                  OMAGGIO
                </Badge>
              ) : (
                <>
                  <span className="text-muted-foreground">× €{formData.carnet_hourly_rate}/h =</span>
                  <strong className="text-primary">€{totalValue.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</strong>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Inizio:</span>
              <strong>{formData.start_date instanceof Date ? formData.start_date.toLocaleDateString("it-IT") : "—"}</strong>
              {formData.carnet_validity_months && (
                <>
                  <span className="text-muted-foreground">• Validità:</span>
                  <strong>{formData.carnet_validity_months} mesi</strong>
                </>
              )}
            </div>
            {activityTypes.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Attività:</span>
                {activityTypes.map(t => (
                  <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t">
              <span>Saldo negativo: {formData.carnet_allow_negative ? "✓ Consentito" : "✗ Bloccato"}</span>
              <span>•</span>
              <span>Rinnovo: {formData.auto_renewal ? "✓ Auto" : "✗ Manuale"}</span>
              <span>•</span>
              <span>Alert: &lt;{formData.carnet_alert_threshold ?? 1}h</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
