import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  Wifi, 
  WifiOff, 
  ExternalLink, 
  ChevronUp, 
  ChevronDown,
  Printer,
  Eye
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { FleetDeviceDetail } from "./FleetDeviceDetail";

interface FleetDeviceTableProps {
  devices: FleetDevice[];
  selectedDevices?: FleetDevice[];
  onSelectionChange?: (devices: FleetDevice[]) => void;
}

type SortField = "serial" | "model" | "client" | "status" | "toner" | "pages" | "lastUpdate";
type SortDirection = "asc" | "desc";

export function FleetDeviceTable({ 
  devices, 
  selectedDevices = [], 
  onSelectionChange 
}: FleetDeviceTableProps) {
  const navigate = useNavigate();
  const [sortField, setSortField] = useState<SortField>("client");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedDevice, setSelectedDevice] = useState<FleetDevice | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const getMinToner = (device: FleetDevice) => {
    const levels = [
      device.toner_black,
      device.toner_cyan,
      device.toner_magenta,
      device.toner_yellow,
    ].filter((l) => l !== null) as number[];
    return levels.length > 0 ? Math.min(...levels) : null;
  };

  const sortedDevices = [...devices].sort((a, b) => {
    const modifier = sortDirection === "asc" ? 1 : -1;

    switch (sortField) {
      case "serial":
        return modifier * (a.serial_number || "").localeCompare(b.serial_number || "");
      case "model":
        return modifier * (a.product_model || "").localeCompare(b.product_model || "");
      case "client":
        return modifier * (a.customer_description || "").localeCompare(b.customer_description || "");
      case "status":
        return modifier * (Number(a.is_offline) - Number(b.is_offline));
      case "toner":
        return modifier * ((getMinToner(a) ?? 100) - (getMinToner(b) ?? 100));
      case "pages":
        return modifier * (((a.counter_mono || 0) + (a.counter_color || 0)) - ((b.counter_mono || 0) + (b.counter_color || 0)));
      case "lastUpdate":
        return modifier * ((a.last_update || "").localeCompare(b.last_update || ""));
      default:
        return 0;
    }
  });

  const SortHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead
      className="cursor-pointer hover:bg-muted/50 select-none"
      onClick={() => handleSort(field)}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortField === field && (
          sortDirection === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
        )}
      </div>
    </TableHead>
  );

  const TonerBar = ({ level, color }: { level: number | null; color: string }) => {
    if (level === null) return null;
    
    const bgColor = level < 10 ? "bg-destructive" : level < 20 ? "bg-amber-500" : color;
    
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="w-6 h-3 bg-muted rounded-sm overflow-hidden">
              <div 
                className={`h-full ${bgColor} transition-all`}
                style={{ width: `${level}%` }}
              />
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>{level}%</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  };

  const handleOpenDetail = (device: FleetDevice) => {
    setSelectedDevice(device);
    setDetailOpen(true);
  };

  const isSelected = (device: FleetDevice) => 
    selectedDevices.some((d) => d.id === device.id);

  const toggleSelection = (device: FleetDevice) => {
    if (!onSelectionChange) return;
    
    if (isSelected(device)) {
      onSelectionChange(selectedDevices.filter((d) => d.id !== device.id));
    } else {
      onSelectionChange([...selectedDevices, device]);
    }
  };

  const toggleAll = () => {
    if (!onSelectionChange) return;
    
    if (selectedDevices.length === sortedDevices.length) {
      onSelectionChange([]);
    } else {
      onSelectionChange([...sortedDevices]);
    }
  };

  if (devices.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Printer className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>Nessun dispositivo trovato</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {onSelectionChange && (
              <TableHead className="w-[40px]">
                <Checkbox
                  checked={selectedDevices.length === sortedDevices.length && sortedDevices.length > 0}
                  onCheckedChange={toggleAll}
                />
              </TableHead>
            )}
            <SortHeader field="serial">Seriale</SortHeader>
            <SortHeader field="model">Modello</SortHeader>
            <SortHeader field="client">Cliente</SortHeader>
            <SortHeader field="status">Stato</SortHeader>
            <SortHeader field="toner">Toner</SortHeader>
            <SortHeader field="pages">Contatori</SortHeader>
            <SortHeader field="lastUpdate">Ultimo Agg.</SortHeader>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
        {sortedDevices.map((device) => {
            const minToner = getMinToner(device);
            
            return (
              <TableRow 
                key={device.id}
                className={`${device.is_offline ? "bg-destructive/5" : ""} ${isSelected(device) ? "bg-primary/5" : ""}`}
              >
                {onSelectionChange && (
                  <TableCell>
                    <Checkbox
                      checked={isSelected(device)}
                      onCheckedChange={() => toggleSelection(device)}
                    />
                  </TableCell>
                )}
                <TableCell className="font-mono text-sm">
                  {device.serial_number || "-"}
                </TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium">{device.product_model || "-"}</p>
                    <p className="text-xs text-muted-foreground">{device.product_brand}</p>
                  </div>
                </TableCell>
                <TableCell>
                  <div>
                    <p className="font-medium truncate max-w-[200px]">
                      {device.customer_description || "-"}
                    </p>
                    {device.office_description && (
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {device.office_description}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {device.is_offline ? (
                    <Badge variant="destructive" className="gap-1">
                      <WifiOff className="h-3 w-3" />
                      Offline
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="gap-1 text-green-600 border-green-600">
                      <Wifi className="h-3 w-3" />
                      Online
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <TonerBar level={device.toner_black} color="bg-black" />
                    <TonerBar level={device.toner_cyan} color="bg-cyan-500" />
                    <TonerBar level={device.toner_magenta} color="bg-pink-500" />
                    <TonerBar level={device.toner_yellow} color="bg-yellow-500" />
                    {minToner !== null && (
                      <span className={`ml-2 text-xs ${minToner < 10 ? "text-destructive" : minToner < 20 ? "text-amber-600" : "text-muted-foreground"}`}>
                        {minToner}%
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-sm">
                    <span className="font-mono">
                      {((device.counter_mono || 0) + (device.counter_color || 0)).toLocaleString("it-IT")}
                    </span>
                    <span className="text-xs text-muted-foreground ml-1">
                      ({(device.counter_mono || 0).toLocaleString("it-IT")} B/N)
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {device.last_update 
                    ? formatDistanceToNow(new Date(device.last_update), { addSuffix: true, locale: it })
                    : "-"
                  }
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenDetail(device)}
                      title="Dettagli"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {device.machine_id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate(`/macchine/${device.machine_id}`)}
                        title="Apri MIF"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <FleetDeviceDetail 
        device={selectedDevice} 
        open={detailOpen} 
        onOpenChange={setDetailOpen}
      />
    </div>
  );
}
