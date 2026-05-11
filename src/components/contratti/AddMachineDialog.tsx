import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useMachines } from "@/hooks/useMachines";
import { useAddContractMachine, CreateContractMachineData, OWNERSHIP_LABELS, type OwnershipType } from "@/hooks/useContractMachines";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";

interface AddMachineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  clientId: string;
  existingMachineIds: string[];
}

export function AddMachineDialog({
  open,
  onOpenChange,
  contractId,
  clientId,
  existingMachineIds,
}: AddMachineDialogProps) {
  const { data: allMachines, isLoading: loadingMachines } = useMachines();
  const addMachine = useAddContractMachine();

  const [formData, setFormData] = useState<Partial<CreateContractMachineData>>({
    machine_id: "",
    start_date: format(new Date(), "yyyy-MM-dd"),
    sla_enabled: true,
    included_copies_bw: 0,
    included_copies_color: 0,
    extra_copy_cost_bw: 0,
    extra_copy_cost_color: 0,
    is_primary: false,
    machine_type: "mif",
    ownership_type: "company",
    location_name: "",
    location_address: "",
    notes: "",
  });

  // Filter machines by client and exclude already added
  const availableMachines = allMachines?.filter(
    (m) => m.client_id === clientId && !existingMachineIds.includes(m.id)
  ) || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.machine_id) return;

    await addMachine.mutateAsync({
      contract_id: contractId,
      machine_id: formData.machine_id,
      start_date: formData.start_date!,
      sla_enabled: formData.sla_enabled,
      included_copies_bw: formData.included_copies_bw,
      included_copies_color: formData.included_copies_color,
      extra_copy_cost_bw: formData.extra_copy_cost_bw,
      extra_copy_cost_color: formData.extra_copy_cost_color,
      is_primary: formData.is_primary,
      machine_type: formData.machine_type,
      ownership_type: formData.ownership_type,
      location_name: formData.location_name,
      location_address: formData.location_address,
      notes: formData.notes,
    });

    onOpenChange(false);
    setFormData({
      machine_id: "",
      start_date: format(new Date(), "yyyy-MM-dd"),
      sla_enabled: true,
      included_copies_bw: 0,
      included_copies_color: 0,
      extra_copy_cost_bw: 0,
      extra_copy_cost_color: 0,
      is_primary: false,
      machine_type: "mif",
      ownership_type: "company",
      location_name: "",
      location_address: "",
      notes: "",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Aggiungi Macchina al Contratto</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Machine Selection */}
          <div className="space-y-2">
            <Label>Macchina *</Label>
            <Select
              value={formData.machine_id}
              onValueChange={(v) => setFormData({ ...formData, machine_id: v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Seleziona macchina..." />
              </SelectTrigger>
              <SelectContent>
                {loadingMachines ? (
                  <div className="p-2 text-center">
                    <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                  </div>
                ) : availableMachines.length === 0 ? (
                  <div className="p-2 text-center text-muted-foreground">
                    Nessuna macchina disponibile
                  </div>
                ) : (
                  availableMachines.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.brand} {m.model} - {m.serial_number}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Start Date */}
            <div className="space-y-2">
              <Label>Data Inizio *</Label>
              <Input
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                required
              />
            </div>

            {/* Machine Type */}
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={formData.machine_type}
                onValueChange={(v) => setFormData({ ...formData, machine_type: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mif">MIF</SelectItem>
                  <SelectItem value="optional">Optional</SelectItem>
                  <SelectItem value="accessory">Accessorio</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Ownership */}
          <div className="space-y-2">
            <Label>Proprietà del Bene</Label>
            <Select
              value={formData.ownership_type}
              onValueChange={(v) => setFormData({ ...formData, ownership_type: v as OwnershipType })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(OWNERSHIP_LABELS) as [OwnershipType, string][]).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* SLA and Primary */}
          <div className="flex gap-6">
            <div className="flex items-center gap-2">
              <Switch
                checked={formData.sla_enabled}
                onCheckedChange={(v) => setFormData({ ...formData, sla_enabled: v })}
              />
              <Label>SLA Attivo</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={formData.is_primary}
                onCheckedChange={(v) => setFormData({ ...formData, is_primary: v })}
              />
              <Label>Macchina Primaria</Label>
            </div>
          </div>

          {/* Copies Configuration */}
          <div className="border rounded-lg p-4 space-y-4">
            <h4 className="font-medium">Configurazione Copie</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Copie B/N Incluse</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.included_copies_bw}
                  onChange={(e) => setFormData({ ...formData, included_copies_bw: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Copie Colore Incluse</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.included_copies_color}
                  onChange={(e) => setFormData({ ...formData, included_copies_color: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Costo Extra B/N (€)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={formData.extra_copy_cost_bw}
                  onChange={(e) => setFormData({ ...formData, extra_copy_cost_bw: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-2">
                <Label>Costo Extra Colore (€)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={formData.extra_copy_cost_color}
                  onChange={(e) => setFormData({ ...formData, extra_copy_cost_color: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>

          {/* Location */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Sede</Label>
              <Input
                value={formData.location_name}
                onChange={(e) => setFormData({ ...formData, location_name: e.target.value })}
                placeholder="Nome sede..."
              />
            </div>
            <div className="space-y-2">
              <Label>Indirizzo</Label>
              <Input
                value={formData.location_address}
                onChange={(e) => setFormData({ ...formData, location_address: e.target.value })}
                placeholder="Indirizzo installazione..."
              />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Note aggiuntive..."
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button type="submit" disabled={!formData.machine_id || addMachine.isPending}>
              {addMachine.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Aggiungi Macchina
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
