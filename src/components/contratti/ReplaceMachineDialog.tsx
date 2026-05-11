import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useMachines } from "@/hooks/useMachines";
import { useReplaceMachine, ContractMachine } from "@/hooks/useContractMachines";
import { Loader2, ArrowRight } from "lucide-react";
import { format } from "date-fns";

interface ReplaceMachineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contractId: string;
  clientId: string;
  machineToReplace: ContractMachine;
  existingMachineIds: string[];
}

export function ReplaceMachineDialog({
  open,
  onOpenChange,
  contractId,
  clientId,
  machineToReplace,
  existingMachineIds,
}: ReplaceMachineDialogProps) {
  const { data: allMachines, isLoading: loadingMachines } = useMachines();
  const replaceMachine = useReplaceMachine();

  const [replacementReason, setReplacementReason] = useState("");
  const [formData, setFormData] = useState({
    machine_id: "",
    start_date: format(new Date(), "yyyy-MM-dd"),
    sla_enabled: machineToReplace.sla_enabled,
    included_copies_bw: machineToReplace.included_copies_bw,
    included_copies_color: machineToReplace.included_copies_color,
    extra_copy_cost_bw: machineToReplace.extra_copy_cost_bw,
    extra_copy_cost_color: machineToReplace.extra_copy_cost_color,
    machine_type: machineToReplace.machine_type,
    location_name: machineToReplace.location_name || "",
    location_address: machineToReplace.location_address || "",
    notes: "",
  });

  // Filter machines by client and exclude already added (except current one being replaced)
  const availableMachines = allMachines?.filter(
    (m) => m.client_id === clientId && 
           !existingMachineIds.includes(m.id) && 
           m.id !== machineToReplace.machine_id
  ) || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.machine_id || !replacementReason) return;

    await replaceMachine.mutateAsync({
      oldMachineId: machineToReplace.id,
      replacementReason,
      newMachineData: {
        contract_id: contractId,
        machine_id: formData.machine_id,
        start_date: formData.start_date,
        sla_enabled: formData.sla_enabled,
        included_copies_bw: formData.included_copies_bw,
        included_copies_color: formData.included_copies_color,
        extra_copy_cost_bw: formData.extra_copy_cost_bw,
        extra_copy_cost_color: formData.extra_copy_cost_color,
        machine_type: formData.machine_type,
        location_name: formData.location_name,
        location_address: formData.location_address,
        notes: formData.notes,
      },
    });

    onOpenChange(false);
  };

  const oldMachine = machineToReplace.machine;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sostituisci Macchina</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Old Machine Info */}
          <div className="bg-muted/50 rounded-lg p-4 flex items-center gap-4">
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Macchina attuale</p>
              <p className="font-medium">
                {oldMachine?.brand} {oldMachine?.model}
              </p>
              <p className="text-sm text-muted-foreground">{oldMachine?.serial_number}</p>
            </div>
            <ArrowRight className="h-6 w-6 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Nuova macchina</p>
              {formData.machine_id ? (
                <>
                  <p className="font-medium">
                    {availableMachines.find((m) => m.id === formData.machine_id)?.brand}{" "}
                    {availableMachines.find((m) => m.id === formData.machine_id)?.model}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {availableMachines.find((m) => m.id === formData.machine_id)?.serial_number}
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">Seleziona...</p>
              )}
            </div>
          </div>

          {/* Replacement Reason */}
          <div className="space-y-2">
            <Label>Motivo Sostituzione *</Label>
            <Select value={replacementReason} onValueChange={setReplacementReason}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona motivo..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="upgrade">Upgrade modello</SelectItem>
                <SelectItem value="downgrade">Downgrade modello</SelectItem>
                <SelectItem value="guasto">Guasto irreparabile</SelectItem>
                <SelectItem value="obsolescenza">Obsolescenza</SelectItem>
                <SelectItem value="richiesta_cliente">Richiesta cliente</SelectItem>
                <SelectItem value="fine_leasing">Fine leasing</SelectItem>
                <SelectItem value="altro">Altro</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* New Machine Selection */}
          <div className="space-y-2">
            <Label>Nuova Macchina *</Label>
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
              <Label>Data Sostituzione *</Label>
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

          {/* SLA */}
          <div className="flex items-center gap-2">
            <Switch
              checked={formData.sla_enabled}
              onCheckedChange={(v) => setFormData({ ...formData, sla_enabled: v })}
            />
            <Label>SLA Attivo</Label>
          </div>

          {/* Copies Configuration */}
          <div className="border rounded-lg p-4 space-y-4">
            <h4 className="font-medium">Configurazione Copie (ereditate)</h4>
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
              placeholder="Note aggiuntive sulla sostituzione..."
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annulla
            </Button>
            <Button 
              type="submit" 
              disabled={!formData.machine_id || !replacementReason || replaceMachine.isPending}
            >
              {replaceMachine.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Sostituisci Macchina
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
