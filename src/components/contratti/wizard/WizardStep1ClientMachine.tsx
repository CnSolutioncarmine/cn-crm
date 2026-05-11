import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Building2, Printer, Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContractFormData } from "./ContractWizard";
import { QuickCreateClientDialog } from "./QuickCreateClientDialog";
import { QuickCreateMachineDialog } from "./QuickCreateMachineDialog";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  clients: Array<{ id: string; company_name: string }>;
  machines: Array<{ id: string; brand: string; model: string; serial_number: string }>;
  onClientsRefresh?: () => void;
  onMachinesRefresh?: () => void;
}

export function WizardStep1ClientMachine({ 
  formData, 
  updateFormData, 
  clients, 
  machines,
  onClientsRefresh,
  onMachinesRefresh,
}: Props) {
  const [clientOpen, setClientOpen] = useState(false);
  const [machineOpen, setMachineOpen] = useState(false);
  const [showCreateClient, setShowCreateClient] = useState(false);
  const [showCreateMachine, setShowCreateMachine] = useState(false);

  const selectedClient = clients.find(c => c.id === formData.client_id);
  const selectedMachines = machines.filter(m => formData.machine_ids.includes(m.id));

  const handleClientCreated = (clientId: string) => {
    updateFormData({ client_id: clientId, machine_id: "", machine_ids: [] });
    onClientsRefresh?.();
  };

  const handleMachineCreated = (machineId: string) => {
    const newIds = [...formData.machine_ids, machineId];
    updateFormData({ machine_ids: newIds, machine_id: newIds[0] || "" });
    onMachinesRefresh?.();
  };

  const toggleMachine = (machineId: string) => {
    const isSelected = formData.machine_ids.includes(machineId);
    const newIds = isSelected
      ? formData.machine_ids.filter(id => id !== machineId)
      : [...formData.machine_ids, machineId];
    updateFormData({ machine_ids: newIds, machine_id: newIds[0] || "" });
  };

  const removeMachine = (machineId: string) => {
    const newIds = formData.machine_ids.filter(id => id !== machineId);
    updateFormData({ machine_ids: newIds, machine_id: newIds[0] || "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Building2 className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Seleziona Cliente e Macchine</h2>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Cliente con Combobox */}
        <div className="space-y-2">
          <Label htmlFor="client">Cliente *</Label>
          <Popover open={clientOpen} onOpenChange={setClientOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={clientOpen}
                className="w-full justify-between font-normal"
              >
                {selectedClient ? selectedClient.company_name : "Seleziona cliente..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
              <Command>
                <CommandInput placeholder="Cerca cliente..." />
                <CommandList>
                  <CommandEmpty>
                    <div className="py-2 text-center">
                      <p className="text-sm text-muted-foreground mb-2">Nessun cliente trovato.</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setClientOpen(false);
                          setShowCreateClient(true);
                        }}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Crea nuovo cliente
                      </Button>
                    </div>
                  </CommandEmpty>
                  <CommandGroup>
                    {clients.map((client) => (
                      <CommandItem
                        key={client.id}
                        value={client.company_name}
                        onSelect={() => {
                          updateFormData({ client_id: client.id, machine_id: "", machine_ids: [] });
                          setClientOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            formData.client_id === client.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {client.company_name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandItem
                      onSelect={() => {
                        setClientOpen(false);
                        setShowCreateClient(true);
                      }}
                      className="text-primary"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Crea nuovo cliente
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <p className="text-xs text-muted-foreground">
            Digita per cercare o crea un nuovo cliente
          </p>
        </div>

        {/* Macchine con Multi-select */}
        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <Printer className="h-4 w-4" />
            Macchine (opzionale)
            {formData.machine_ids.length > 0 && (
              <Badge variant="secondary" className="text-xs">{formData.machine_ids.length}</Badge>
            )}
          </Label>
          <Popover open={machineOpen} onOpenChange={setMachineOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={machineOpen}
                className="w-full justify-between font-normal"
                disabled={!formData.client_id}
              >
                {formData.machine_ids.length > 0
                  ? `${formData.machine_ids.length} macchina/e selezionata/e`
                  : formData.client_id
                  ? "Seleziona macchine..."
                  : "Seleziona prima un cliente"}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
              <Command>
                <CommandInput placeholder="Cerca macchina..." />
                <CommandList>
                  <CommandEmpty>
                    <div className="py-2 text-center">
                      <p className="text-sm text-muted-foreground mb-2">Nessuna macchina trovata.</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMachineOpen(false);
                          setShowCreateMachine(true);
                        }}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        Crea nuova macchina
                      </Button>
                    </div>
                  </CommandEmpty>
                  <CommandGroup>
                    {machines.map((machine) => (
                      <CommandItem
                        key={machine.id}
                        value={`${machine.brand} ${machine.model} ${machine.serial_number}`}
                        onSelect={() => toggleMachine(machine.id)}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            formData.machine_ids.includes(machine.id) ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {machine.brand} {machine.model} - {machine.serial_number}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  <CommandSeparator />
                  <CommandGroup>
                    <CommandItem
                      onSelect={() => {
                        setMachineOpen(false);
                        setShowCreateMachine(true);
                      }}
                      className="text-primary"
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Crea nuova macchina
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <p className="text-xs text-muted-foreground">
            {machines.length === 0 && formData.client_id
              ? "Nessuna macchina associata, creane una nuova"
              : "Puoi selezionare più macchine per lo stesso contratto"}
          </p>
        </div>
      </div>

      {/* Selected machines chips */}
      {selectedMachines.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedMachines.map((machine, index) => (
            <Badge
              key={machine.id}
              variant={index === 0 ? "default" : "secondary"}
              className="flex items-center gap-1 py-1 px-2"
            >
              <Printer className="h-3 w-3" />
              {machine.brand} {machine.model} - {machine.serial_number}
              {index === 0 && <span className="text-[10px] opacity-70 ml-1">(primaria)</span>}
              <button
                type="button"
                onClick={() => removeMachine(machine.id)}
                className="ml-1 hover:bg-background/20 rounded-full p-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Info box */}
      {formData.client_id && (
        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <p className="text-sm text-muted-foreground">
            ✓ Cliente selezionato: <strong>{selectedClient?.company_name}</strong>
          </p>
          {selectedMachines.length > 0 && (
            <p className="text-sm text-muted-foreground mt-1">
              ✓ {selectedMachines.length} macchina/e selezionata/e
            </p>
          )}
        </div>
      )}

      {/* Dialog per creare nuovo cliente */}
      <QuickCreateClientDialog
        open={showCreateClient}
        onOpenChange={setShowCreateClient}
        onClientCreated={handleClientCreated}
      />

      {/* Dialog per creare nuova macchina */}
      {selectedClient && (
        <QuickCreateMachineDialog
          open={showCreateMachine}
          onOpenChange={setShowCreateMachine}
          onMachineCreated={handleMachineCreated}
          clientId={formData.client_id}
          clientName={selectedClient.company_name}
        />
      )}
    </div>
  );
}
