import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Printer, Building2, X, RefreshCw } from "lucide-react";
import { useSearchMPSDevices, useMPSDevices, useMPSSupplies } from "@/hooks/useMPSMonitor";
import { cn } from "@/lib/utils";

interface MPSDevice {
  deviceId: string;
  serialNumber: string;
  model: string;
  customerName: string;
  location?: string;
  address?: string;
  city?: string;
  status?: string;
}

interface MPSDeviceSearchProps {
  onDeviceSelect: (device: {
    cliente: string;
    matricola: string;
    modello: string;
    indirizzo?: string;
    citta?: string;
    supplies?: {
      nero?: number;
      magenta?: number;
      giallo?: number;
      ciano?: number;
    };
  }) => void;
  selectedMatricola?: string;
}

export function MPSDeviceSearch({ onDeviceSelect, selectedMatricola }: MPSDeviceSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<MPSDevice | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const { data: allDevices, isLoading: isLoadingAll, refetch: refetchDevices } = useMPSDevices();
  const searchMutation = useSearchMPSDevices();
  const { data: supplies, isLoading: isLoadingSupplies } = useMPSSupplies(selectedDevice?.deviceId || null);

  // Filter devices based on search
  const filteredDevices = searchQuery.length >= 2 && allDevices
    ? (allDevices as MPSDevice[]).filter(d => 
        d.customerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.serialNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.model?.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 10)
    : [];

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // When supplies are loaded, update the selection
  useEffect(() => {
    if (selectedDevice && supplies && !isLoadingSupplies) {
      const supplyLevels = parseSupplies(supplies);
      onDeviceSelect({
        cliente: selectedDevice.customerName || "",
        matricola: selectedDevice.serialNumber || "",
        modello: selectedDevice.model || "",
        indirizzo: selectedDevice.address,
        citta: selectedDevice.city,
        supplies: supplyLevels,
      });
    }
  }, [supplies, isLoadingSupplies, selectedDevice]);

  const parseSupplies = (suppliesData: any) => {
    if (!Array.isArray(suppliesData)) return undefined;
    
    const levels: { nero?: number; magenta?: number; giallo?: number; ciano?: number } = {};
    
    suppliesData.forEach((s: any) => {
      const name = (s.name || s.color || "").toLowerCase();
      const level = s.level ?? s.percentRemaining ?? null;
      
      if (level !== null) {
        if (name.includes("black") || name.includes("nero") || name === "k") {
          levels.nero = level;
        } else if (name.includes("magenta") || name === "m") {
          levels.magenta = level;
        } else if (name.includes("yellow") || name.includes("giallo") || name === "y") {
          levels.giallo = level;
        } else if (name.includes("cyan") || name.includes("ciano") || name === "c") {
          levels.ciano = level;
        }
      }
    });
    
    return Object.keys(levels).length > 0 ? levels : undefined;
  };

  const handleSelectDevice = (device: MPSDevice) => {
    setSelectedDevice(device);
    setSearchQuery(device.customerName || device.serialNumber);
    setShowResults(false);
    
    // Initial selection without supplies (supplies will be loaded async)
    onDeviceSelect({
      cliente: device.customerName || "",
      matricola: device.serialNumber || "",
      modello: device.model || "",
      indirizzo: device.address,
      citta: device.city,
    });
  };

  const clearSelection = () => {
    setSelectedDevice(null);
    setSearchQuery("");
  };

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="flex items-center gap-2">
          <Printer className="h-4 w-4" />
          Cerca in MPS Monitor
        </Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => refetchDevices()}
          disabled={isLoadingAll}
          className="h-7 px-2"
        >
          <RefreshCw className={cn("h-3 w-3", isLoadingAll && "animate-spin")} />
        </Button>
      </div>
      
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca cliente, matricola o modello..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          className="pl-9 pr-9"
        />
        {searchQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearSelection}
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
        
        {/* Dropdown risultati */}
        {showResults && searchQuery.length >= 2 && (
          <div className="absolute z-50 w-full mt-1 bg-popover border rounded-md shadow-lg max-h-[300px] overflow-auto">
            {isLoadingAll ? (
              <div className="p-4 text-center text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                Caricamento dispositivi...
              </div>
            ) : filteredDevices.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                Nessun dispositivo trovato
              </div>
            ) : (
              filteredDevices.map((device) => (
                <button
                  key={device.deviceId || device.serialNumber}
                  type="button"
                  onClick={() => handleSelectDevice(device)}
                  className="w-full p-3 text-left hover:bg-muted transition-colors border-b last:border-b-0"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                        <span className="truncate">{device.customerName || "N/D"}</span>
                      </div>
                      <div className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                        <Printer className="h-3 w-3 shrink-0" />
                        <span>{device.model}</span>
                      </div>
                    </div>
                    <Badge variant="outline" className="shrink-0 font-mono text-xs">
                      {device.serialNumber}
                    </Badge>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Dispositivo selezionato */}
      {selectedDevice && (
        <div className="p-3 bg-muted/50 rounded-lg border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Dispositivo selezionato</span>
            {isLoadingSupplies && (
              <Badge variant="secondary" className="text-xs">
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                Caricamento livelli...
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Cliente:</span>{" "}
              <span className="font-medium">{selectedDevice.customerName}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Matricola:</span>{" "}
              <span className="font-mono">{selectedDevice.serialNumber}</span>
            </div>
            <div className="col-span-2">
              <span className="text-muted-foreground">Modello:</span>{" "}
              <span className="font-medium">{selectedDevice.model}</span>
            </div>
          </div>
        </div>
      )}

      {selectedMatricola && !selectedDevice && (
        <div className="text-xs text-muted-foreground">
          Matricola attuale: <span className="font-mono">{selectedMatricola}</span>
        </div>
      )}
    </div>
  );
}
