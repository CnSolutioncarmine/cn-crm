import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCreateTonerOrder } from "@/hooks/useTonerOrders";
import { FleetDevice } from "@/hooks/useMPSFleetStats";

interface CreateTonerOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  devices: FleetDevice[];
}

const supplyTypes = [
  { value: "toner_black", label: "Toner Nero" },
  { value: "toner_cyan", label: "Toner Ciano" },
  { value: "toner_magenta", label: "Toner Magenta" },
  { value: "toner_yellow", label: "Toner Giallo" },
  { value: "drum_black", label: "Tamburo Nero" },
  { value: "drum_cyan", label: "Tamburo Ciano" },
  { value: "drum_magenta", label: "Tamburo Magenta" },
  { value: "drum_yellow", label: "Tamburo Giallo" },
  { value: "fuser_unit", label: "Fusore" },
  { value: "transfer_belt", label: "Cinghia Transfer" },
  { value: "waste_toner", label: "Vaschetta Recupero" },
  { value: "maintenance_kit", label: "Kit Manutenzione" },
];

const priorities = [
  { value: "low", label: "Bassa" },
  { value: "normal", label: "Normale" },
  { value: "high", label: "Alta" },
  { value: "critical", label: "Critica" },
];

export function CreateTonerOrderDialog({ 
  open, 
  onOpenChange, 
  devices 
}: CreateTonerOrderDialogProps) {
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<FleetDevice | null>(null);
  const [supplyType, setSupplyType] = useState("");
  const [priority, setPriority] = useState("normal");
  const [notes, setNotes] = useState("");

  const createOrder = useCreateTonerOrder();

  const handleSubmit = () => {
    if (!selectedDevice || !supplyType) return;

    createOrder.mutate(
      {
        machine_id: selectedDevice.machine_id || undefined,
        client_id: selectedDevice.client_id || undefined,
        supply_type: supplyType,
        supply_name: supplyTypes.find((s) => s.value === supplyType)?.label,
        priority,
        notes,
        current_level: getTonerLevel(selectedDevice, supplyType),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          resetForm();
        },
      }
    );
  };

  const resetForm = () => {
    setSelectedDevice(null);
    setSupplyType("");
    setPriority("normal");
    setNotes("");
  };

  const getTonerLevel = (device: FleetDevice, type: string): number | null => {
    switch (type) {
      case "toner_black":
        return device.toner_black;
      case "toner_cyan":
        return device.toner_cyan;
      case "toner_magenta":
        return device.toner_magenta;
      case "toner_yellow":
        return device.toner_yellow;
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Nuovo Ordine Consumabile
          </DialogTitle>
          <DialogDescription>
            Crea manualmente un ordine per un consumabile
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Device Selection */}
          <div className="space-y-2">
            <Label>Dispositivo *</Label>
            <Popover open={deviceOpen} onOpenChange={setDeviceOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={deviceOpen}
                  className="w-full justify-between font-normal"
                >
                  {selectedDevice
                    ? `${selectedDevice.product_model || selectedDevice.serial_number} - ${selectedDevice.customer_description || selectedDevice.client_name}`
                    : "Seleziona dispositivo..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[460px] p-0">
                <Command>
                  <CommandInput placeholder="Cerca dispositivo..." />
                  <CommandList>
                    <CommandEmpty>Nessun dispositivo trovato.</CommandEmpty>
                    <CommandGroup>
                      {devices.map((device) => (
                        <CommandItem
                          key={device.id}
                          value={`${device.serial_number} ${device.product_model} ${device.customer_description}`}
                          onSelect={() => {
                            setSelectedDevice(device);
                            setDeviceOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedDevice?.id === device.id ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <div className="flex-1">
                            <div className="font-medium">
                              {device.product_model || device.serial_number}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {device.customer_description || device.client_name} - S/N: {device.serial_number}
                            </div>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Supply Type */}
          <div className="space-y-2">
            <Label>Tipo Consumabile *</Label>
            <Select value={supplyType} onValueChange={setSupplyType}>
              <SelectTrigger>
                <SelectValue placeholder="Seleziona tipo..." />
              </SelectTrigger>
              <SelectContent>
                {supplyTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Current Level (if applicable) */}
          {selectedDevice && supplyType && getTonerLevel(selectedDevice, supplyType) !== null && (
            <div className="p-3 rounded-lg bg-muted">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Livello attuale</span>
                <span className="font-medium">{getTonerLevel(selectedDevice, supplyType)}%</span>
              </div>
              <div className="mt-2 h-2 bg-background rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all",
                    (getTonerLevel(selectedDevice, supplyType) ?? 0) < 10
                      ? "bg-destructive"
                      : (getTonerLevel(selectedDevice, supplyType) ?? 0) < 20
                      ? "bg-amber-500"
                      : "bg-primary"
                  )}
                  style={{ width: `${getTonerLevel(selectedDevice, supplyType)}%` }}
                />
              </div>
            </div>
          )}

          {/* Priority */}
          <div className="space-y-2">
            <Label>Priorità</Label>
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {priorities.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label>Note</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note aggiuntive..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedDevice || !supplyType || createOrder.isPending}
          >
            {createOrder.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Crea Ordine
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
