import { useState } from 'react';
import { Link2, Unlink, Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  useVerizonMappings,
  useSaveVerizonMapping,
  useAddVerizonVehicle,
  useDeleteVerizonMapping,
} from '@/hooks/useVerizonConnect';
import { useVehicles } from '@/hooks/useVehicles';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VerizonMappingDialog({ open, onOpenChange }: Props) {
  const { data: mappings, isLoading } = useVerizonMappings();
  const { data: crmVehicles } = useVehicles();
  const saveMapping = useSaveVerizonMapping();
  const addVehicle = useAddVerizonVehicle();
  const deleteMapping = useDeleteVerizonMapping();
  const [newVehicleNumber, setNewVehicleNumber] = useState('');

  const handleAddVehicle = () => {
    if (!newVehicleNumber.trim()) return;
    addVehicle.mutate(newVehicleNumber.trim());
    setNewVehicleNumber('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configurazione Verizon Connect</DialogTitle>
          <DialogDescription>
            Aggiungi i numeri veicolo Verizon Connect e collegali ai tuoi automezzi CRM.
            Il numero veicolo si trova nel portale Verizon Connect Reveal.
          </DialogDescription>
        </DialogHeader>

        {/* Add new vehicle */}
        <div className="flex gap-2">
          <Input
            placeholder="Numero veicolo Verizon (es. 12345)"
            value={newVehicleNumber}
            onChange={(e) => setNewVehicleNumber(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddVehicle()}
          />
          <Button onClick={handleAddVehicle} disabled={!newVehicleNumber.trim() || addVehicle.isPending}>
            <Plus className="h-4 w-4 mr-1" />
            Aggiungi
          </Button>
        </div>

        <ScrollArea className="max-h-[400px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
            </div>
          ) : !mappings || mappings.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Nessun veicolo configurato. Aggiungi un numero veicolo Verizon Connect.
            </div>
          ) : (
            <div className="space-y-3">
              {mappings.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-sm">{m.verizon_vehicle_number}</span>
                      {m.vehicle_id ? (
                        <Badge variant="default" className="text-xs gap-1">
                          <Link2 className="h-3 w-3" />
                          Collegato
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs gap-1">
                          <Unlink className="h-3 w-3" />
                          Non collegato
                        </Badge>
                      )}
                    </div>
                    {m.last_address && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Ultimo: {m.last_address}
                      </p>
                    )}
                  </div>

                  <Select
                    value={m.vehicle_id || 'none'}
                    onValueChange={(val) =>
                      saveMapping.mutate({
                        verizon_vehicle_number: m.verizon_vehicle_number,
                        vehicle_id: val === 'none' ? null : val,
                      })
                    }
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Collega veicolo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Nessuno —</SelectItem>
                      {crmVehicles?.map((cv) => (
                        <SelectItem key={cv.id} value={cv.id}>
                          {cv.license_plate} - {cv.brand} {cv.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteMapping.mutate(m.id)}
                    disabled={deleteMapping.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
