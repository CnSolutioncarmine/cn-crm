import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Monitor, Shield, Check, ChevronsUpDown, Plus, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContractFormData } from "./ContractWizard";
import { useMachines } from "@/hooks/useMachines";
import { QuickCreateMachineDialog } from "./QuickCreateMachineDialog";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  clients: Array<{ id: string; company_name: string }>;
}

export function ComputerStep2Devices({ formData, updateFormData, clients }: Props) {
  const [open, setOpen] = useState(false);
  const [showCreateMachine, setShowCreateMachine] = useState(false);
  const { data: allMachines = [], refetch } = useMachines();

  const isFirewall = (formData.contract_type as string) === "assistenza_firewall";
  const IconComponent = isFirewall ? Shield : Monitor;
  const deviceLabel = isFirewall ? "Firewall" : "Dispositivo";
  const devicesLabel = isFirewall ? "Firewall" : "Dispositivi";

  // Filter machines by selected client
  const clientMachines = allMachines.filter(m => m.client_id === formData.client_id);
  const selectedMachines = allMachines.filter(m => formData.machine_ids.includes(m.id));
  const selectedClient = clients.find(c => c.id === formData.client_id);

  const toggleMachine = (machineId: string) => {
    const current = formData.machine_ids;
    if (current.includes(machineId)) {
      updateFormData({ machine_ids: current.filter(id => id !== machineId) });
    } else {
      updateFormData({ machine_ids: [...current, machineId] });
    }
  };

  const removeMachine = (machineId: string) => {
    updateFormData({ machine_ids: formData.machine_ids.filter(id => id !== machineId) });
  };

  const handleMachineCreated = (machineId: string) => {
    refetch().then(() => {
      updateFormData({ machine_ids: [...formData.machine_ids, machineId] });
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <IconComponent className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Seleziona {devicesLabel}</h2>
      </div>

      <Alert className="border-primary/20 bg-primary/5">
        <Info className="h-4 w-4 text-primary" />
        <AlertDescription className="text-sm">
          Seleziona i {devicesLabel.toLowerCase()} del cliente <strong>{selectedClient?.company_name}</strong> da associare al contratto.
          Puoi anche creare un nuovo {deviceLabel.toLowerCase()} se non è ancora presente nel sistema.
        </AlertDescription>
      </Alert>

      <div className="max-w-md space-y-2">
        <Label>Aggiungi {deviceLabel}</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between font-normal"
            >
              Seleziona {deviceLabel.toLowerCase()}...
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command>
              <CommandInput placeholder={`Cerca ${deviceLabel.toLowerCase()}...`} />
              <CommandList>
                <CommandEmpty>
                  <div className="py-2 text-center">
                    <p className="text-sm text-muted-foreground mb-2">Nessun {deviceLabel.toLowerCase()} trovato.</p>
                    <Button variant="outline" size="sm" onClick={() => { setOpen(false); setShowCreateMachine(true); }}>
                      <Plus className="h-4 w-4 mr-1" /> Crea nuovo {deviceLabel.toLowerCase()}
                    </Button>
                  </div>
                </CommandEmpty>
                <CommandGroup heading={`${devicesLabel} di ${selectedClient?.company_name || "—"}`}>
                  {clientMachines.map((machine) => {
                    const isSelected = formData.machine_ids.includes(machine.id);
                    return (
                      <CommandItem
                        key={machine.id}
                        value={`${machine.brand} ${machine.model} ${machine.serial_number}`}
                        onSelect={() => { toggleMachine(machine.id); }}
                      >
                        <Check className={cn("mr-2 h-4 w-4", isSelected ? "opacity-100" : "opacity-0")} />
                        <div className="flex flex-col">
                          <span className="font-medium">{machine.brand} {machine.model}</span>
                          <span className="text-xs text-muted-foreground font-mono">S/N: {machine.serial_number}</span>
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          onClick={() => setShowCreateMachine(true)}
        >
          <Plus className="h-4 w-4 mr-1" /> Crea nuovo {deviceLabel.toLowerCase()}
        </Button>
      </div>

      {/* Selected devices */}
      {selectedMachines.length > 0 && (
        <div className="space-y-2">
          <Label>{devicesLabel} selezionati ({selectedMachines.length})</Label>
          <div className="space-y-2">
            {selectedMachines.map((machine, index) => (
              <div
                key={machine.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  <IconComponent className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{machine.brand} {machine.model}</p>
                    <p className="text-xs text-muted-foreground font-mono">S/N: {machine.serial_number}</p>
                  </div>
                  {index === 0 && <Badge variant="secondary" className="text-[10px]">Primario</Badge>}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                  onClick={() => removeMachine(machine.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedMachines.length === 0 && (
        <div className="mt-4 p-4 bg-muted/30 rounded-lg text-center text-sm text-muted-foreground">
          <IconComponent className="h-8 w-8 mx-auto mb-2 opacity-40" />
          <p>Nessun {deviceLabel.toLowerCase()} selezionato.</p>
          <p className="text-xs mt-1">Puoi aggiungere {devicesLabel.toLowerCase()} ora o dopo la creazione del contratto.</p>
        </div>
      )}

      {formData.client_id && (
        <QuickCreateMachineDialog
          open={showCreateMachine}
          onOpenChange={setShowCreateMachine}
          onMachineCreated={handleMachineCreated}
          clientId={formData.client_id}
          clientName={selectedClient?.company_name || ""}
        />
      )}
    </div>
  );
}
