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
import { Package, Plus, Euro } from "lucide-react";
import type { ContractFormData } from "./ContractWizard";
import { useContractGroups, useContractsByGroup } from "@/hooks/useContractGroups";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

export function ContractGroupSection({ formData, updateFormData }: Props) {
  const { data: existingGroups = [] } = useContractGroups(formData.client_id || undefined);
  
  const selectedGroupId = formData.contract_group_id && formData.contract_group_id !== "__new__" ? formData.contract_group_id : undefined;
  const { data: groupContracts = [] } = useContractsByGroup(selectedGroupId);
  
  const selectedGroup = existingGroups.find(g => g.id === formData.contract_group_id);
  const usedFeeShare = groupContracts.reduce((sum: number, c: any) => sum + (c.group_fee_share || 0), 0);
  const availableFeeShare = selectedGroup ? selectedGroup.total_monthly_fee - usedFeeShare : 0;

  if (!formData.client_id) return null;

  return (
    <div className="space-y-4 p-4 border border-muted rounded-lg">
      <div className="flex items-center justify-between">
        <Label htmlFor="is_bundle" className="flex items-center gap-2 cursor-pointer">
          <Package className="h-4 w-4" />
          Fa parte di un bundle/gruppo contrattuale
        </Label>
        <Switch
          id="is_bundle"
          checked={formData.is_bundle}
          onCheckedChange={(checked) => updateFormData({ 
            is_bundle: checked,
            contract_group_id: "",
            group_fee_share: 0,
          })}
        />
      </div>
      
      {formData.is_bundle && (
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label>Gruppo Contratto</Label>
            <Select
              value={formData.contract_group_id}
              onValueChange={(value) => updateFormData({ contract_group_id: value, group_fee_share: 0 })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona o crea un gruppo..." />
              </SelectTrigger>
              <SelectContent>
                {existingGroups.map((group) => (
                  <SelectItem key={group.id} value={group.id}>
                    {group.group_name} — € {group.total_monthly_fee.toFixed(2)}/mese
                  </SelectItem>
                ))}
                <SelectItem value="__new__">
                  <span className="flex items-center gap-1">
                    <Plus className="h-3 w-3" />
                    Crea nuovo gruppo
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {formData.contract_group_id === "__new__" && (
            <div className="space-y-3 p-3 border border-dashed border-primary/30 rounded-lg bg-primary/5">
              <p className="text-sm font-medium text-primary">Nuovo Gruppo Contratto</p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Nome Gruppo *</Label>
                  <Input
                    value={formData.new_group_name}
                    onChange={(e) => updateFormData({ new_group_name: e.target.value })}
                    placeholder="Es: Bundle Rossi Srl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Canone Totale (€/mese) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.new_group_total_fee || ""}
                    onChange={(e) => updateFormData({ new_group_total_fee: parseFloat(e.target.value) || 0 })}
                    placeholder="Es: 500.00"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tipo Finanziamento</Label>
                  <Select
                    value={formData.new_group_financing_type}
                    onValueChange={(value) => updateFormData({ new_group_financing_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="diretto">Diretto</SelectItem>
                      <SelectItem value="finanziato">Finanziato</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pratica Banca</Label>
                  <Input
                    value={formData.new_group_bank_practice}
                    onChange={(e) => updateFormData({ new_group_bank_practice: e.target.value })}
                    placeholder="Opzionale"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Importo Banca (€)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.new_group_bank_amount || ""}
                    onChange={(e) => updateFormData({ new_group_bank_amount: parseFloat(e.target.value) || 0 })}
                    placeholder="Opzionale"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Fee share */}
          {formData.contract_group_id && formData.contract_group_id !== "__new__" && selectedGroup && (
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Euro className="h-4 w-4" />
                Quota Canone per questo contratto (€/mese) *
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max={availableFeeShare + (formData.group_fee_share || 0)}
                value={formData.group_fee_share || ""}
                onChange={(e) => updateFormData({ group_fee_share: parseFloat(e.target.value) || 0 })}
                placeholder={`Max disponibile: € ${availableFeeShare.toFixed(2)}`}
              />
              <p className="text-xs text-muted-foreground">
                Canone totale gruppo: € {selectedGroup.total_monthly_fee.toFixed(2)} — 
                Già assegnato: € {usedFeeShare.toFixed(2)} — 
                Disponibile: € {availableFeeShare.toFixed(2)}
              </p>
            </div>
          )}

          {formData.contract_group_id === "__new__" && formData.new_group_total_fee > 0 && (
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Euro className="h-4 w-4" />
                Quota Canone per questo contratto (€/mese) *
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                max={formData.new_group_total_fee}
                value={formData.group_fee_share || ""}
                onChange={(e) => updateFormData({ group_fee_share: parseFloat(e.target.value) || 0 })}
                placeholder={`Max: € ${formData.new_group_total_fee.toFixed(2)}`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
