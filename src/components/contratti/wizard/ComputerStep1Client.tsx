import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Building2, Check, ChevronsUpDown, Plus, Monitor, Shield, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContractFormData } from "./ContractWizard";
import { QuickCreateClientDialog } from "./QuickCreateClientDialog";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  clients: Array<{ id: string; company_name: string }>;
  onClientsRefresh?: () => void;
}

export function ComputerStep1Client({ formData, updateFormData, clients, onClientsRefresh }: Props) {
  const [clientOpen, setClientOpen] = useState(false);
  const [showCreateClient, setShowCreateClient] = useState(false);

  const selectedClient = clients.find(c => c.id === formData.client_id);

  const handleClientCreated = (clientId: string) => {
    updateFormData({ client_id: clientId, machine_id: "", machine_ids: [] });
    onClientsRefresh?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        {(formData.contract_type as string) === "assistenza_firewall" 
          ? <Shield className="h-5 w-5 text-primary" />
          : <Monitor className="h-5 w-5 text-primary" />
        }
        <h2 className="text-lg font-semibold">Seleziona Cliente</h2>
      </div>

      <Alert className="border-primary/20 bg-primary/5">
        <Info className="h-4 w-4 text-primary" />
        <AlertDescription className="text-sm">
          {(formData.contract_type as string) === "assistenza_firewall"
            ? <>Il contratto Assistenza Firewall è associato al <strong>Cliente</strong>. Nel prossimo step potrai selezionare i firewall da associare.</>
            : <>Il contratto Noleggio Computer è associato al <strong>Cliente</strong>. Nel prossimo step potrai selezionare i dispositivi da associare.</>
          }
        </AlertDescription>
      </Alert>

      <div className="max-w-md space-y-2">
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
                    <Button variant="outline" size="sm" onClick={() => { setClientOpen(false); setShowCreateClient(true); }}>
                      <Plus className="h-4 w-4 mr-1" /> Crea nuovo cliente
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
                      <Check className={cn("mr-2 h-4 w-4", formData.client_id === client.id ? "opacity-100" : "opacity-0")} />
                      {client.company_name}
                    </CommandItem>
                  ))}
                </CommandGroup>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => { setClientOpen(false); setShowCreateClient(true); }} className="text-primary">
                    <Plus className="mr-2 h-4 w-4" /> Crea nuovo cliente
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {formData.client_id && (
        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <p className="text-sm text-muted-foreground">
            ✓ Cliente selezionato: <strong>{selectedClient?.company_name}</strong>
          </p>
        </div>
      )}

      <QuickCreateClientDialog open={showCreateClient} onOpenChange={setShowCreateClient} onClientCreated={handleClientCreated} />
    </div>
  );
}
