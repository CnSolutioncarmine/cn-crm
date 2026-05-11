import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Search, Link2, Unlink, Loader2, Building2, Printer } from "lucide-react";
import { cn } from "@/lib/utils";

interface Machine {
  id: string;
  serial_number: string;
  brand: string;
  model: string;
  mps_device_id: string | null;
  mps_last_sync: string | null;
  client_id: string;
  clients?: { company_name: string } | null;
}

interface MPSDevice {
  id: string;
  serialNumber: string;
  model: string;
  brand: string;
  customerName: string;
}

interface MPSLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mpsDevice: MPSDevice | null;
  machines: Machine[];
  onLink: (machineId: string, mpsDeviceId: string) => void;
  onUnlink: (machineId: string) => void;
  isLinking: boolean;
}

export function MPSLinkDialog({
  open,
  onOpenChange,
  mpsDevice,
  machines,
  onLink,
  onUnlink,
  isLinking,
}: MPSLinkDialogProps) {
  const [searchQuery, setSearchQuery] = useState("");
  
  // Find if this MPS device is already linked
  const linkedMachine = useMemo(() => {
    if (!mpsDevice) return null;
    return machines.find(m => m.mps_device_id === mpsDevice.id);
  }, [mpsDevice, machines]);
  
  // Filter unlinked machines by search
  const filteredMachines = useMemo(() => {
    const unlinked = machines.filter(m => !m.mps_device_id);
    if (!searchQuery) return unlinked;
    
    const query = searchQuery.toLowerCase();
    return unlinked.filter(m => 
      m.serial_number.toLowerCase().includes(query) ||
      m.model.toLowerCase().includes(query) ||
      m.brand.toLowerCase().includes(query) ||
      m.clients?.company_name?.toLowerCase().includes(query)
    );
  }, [machines, searchQuery]);
  
  // Find potential auto-matches (same serial number)
  const suggestedMatch = useMemo(() => {
    if (!mpsDevice) return null;
    return filteredMachines.find(
      m => m.serial_number.toLowerCase() === mpsDevice.serialNumber.toLowerCase()
    );
  }, [mpsDevice, filteredMachines]);
  
  if (!mpsDevice) return null;
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Collega Dispositivo MPS Monitor</DialogTitle>
          <DialogDescription>
            Collega il dispositivo MPS con una macchina del parco macchine
          </DialogDescription>
        </DialogHeader>
        
        {/* MPS Device Info */}
        <div className="p-4 rounded-lg border bg-muted/50 space-y-2">
          <div className="flex items-center gap-2">
            <Printer className="h-5 w-5 text-primary" />
            <span className="font-medium">{mpsDevice.model}</span>
            <Badge variant="outline" className="font-mono">{mpsDevice.serialNumber}</Badge>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4" />
            <span>{mpsDevice.customerName || "Cliente non specificato"}</span>
          </div>
        </div>
        
        {/* Current Link Status */}
        {linkedMachine ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg border border-green-500/30 bg-green-500/5">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Collegato a:</p>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{linkedMachine.brand} {linkedMachine.model}</span>
                    <Badge variant="outline" className="font-mono">{linkedMachine.serial_number}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {linkedMachine.clients?.company_name || "Cliente MIF"}
                  </p>
                </div>
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => onUnlink(linkedMachine.id)}
                  disabled={isLinking}
                >
                  {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4 mr-2" />}
                  Scollega
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Suggested Match */}
            {suggestedMatch && (
              <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-amber-600">Corrispondenza trovata!</p>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{suggestedMatch.brand} {suggestedMatch.model}</span>
                      <Badge variant="outline" className="font-mono">{suggestedMatch.serial_number}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {suggestedMatch.clients?.company_name || "Cliente MIF"}
                    </p>
                  </div>
                  <Button 
                    onClick={() => onLink(suggestedMatch.id, mpsDevice.id)}
                    disabled={isLinking}
                  >
                    {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4 mr-2" />}
                    Collega
                  </Button>
                </div>
              </div>
            )}
            
            {/* Search & Manual Selection */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cerca macchina per matricola, modello, cliente..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              
              <ScrollArea className="h-[250px]">
                <div className="space-y-2">
                  {filteredMachines.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      {searchQuery ? "Nessuna macchina trovata" : "Nessuna macchina disponibile"}
                    </div>
                  ) : (
                    filteredMachines.map((machine) => (
                      <div
                        key={machine.id}
                        className={cn(
                          "p-3 rounded-lg border transition-colors hover:bg-muted/50",
                          suggestedMatch?.id === machine.id && "border-amber-500/30 bg-amber-500/5"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{machine.brand} {machine.model}</span>
                              <Badge variant="outline" className="font-mono text-xs">{machine.serial_number}</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {machine.clients?.company_name || "Cliente non specificato"}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onLink(machine.id, mpsDevice.id)}
                            disabled={isLinking}
                          >
                            {isLinking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
