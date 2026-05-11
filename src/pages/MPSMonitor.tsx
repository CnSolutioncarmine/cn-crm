import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Printer, 
  AlertTriangle, 
  Search, 
  RefreshCw, 
  Droplets,
  Activity,
  Building2,
  MapPin,
  Clock,
  ChevronRight,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Package,
  Truck,
  Warehouse,
  FileText,
  Link2,
  Unlink
} from "lucide-react";
import { 
  useMPSDevices, 
  useMPSDeliveries,
  useMPSSpareStock,
  useMPSAlerts,
  useMPSDeviceDetails
} from "@/hooks/useMPSMonitor";
import { 
  useMachinesWithMPS, 
  useLinkMPSDevice, 
  useUnlinkMPSDevice,
  useAutoLinkMPSDevices 
} from "@/hooks/useMPSMachineLink";
import { useAllMPSDevicesCache } from "@/hooks/useMPSCache";
import { MPSLinkDialog } from "@/components/mps/MPSLinkDialog";
import { MachineIPHistory } from "@/components/mps/MachineIPHistory";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface MPSDevice {
  Id?: string;
  SerialNumber?: string;
  Product?: { Model?: string; Brand?: string };
  CustomerDescription?: string;
  OfficeDescription?: string;
  IsOffline?: boolean;
  LastUpdate?: string;
  // Toners
  BlackToner?: number;
  CyanToner?: number;
  MagentaToner?: number;
  YellowToner?: number;
  // Photo units
  BlackPhoto?: number;
  CyanPhoto?: number;
  MagentaPhoto?: number;
  YellowPhoto?: number;
  // Counters
  CounterMono?: number;
  CounterColor?: number;
  // Coverage
  MonoCoverage?: number;
  ColorCoverage?: number;
  // Monthly volumes
  MonthlyMonoVolume?: number;
  MonthlyColorVolume?: number;
  // Network info
  IPAddress?: string;
  Gateway?: string;
  SubnetMask?: string;
  // Error messages
  ErrorMessages?: string[];
  LastErrorMessage?: string;
  DeviceStatus?: string;
  DeviceStatusDescription?: string;
  PanelMessage?: string;
  [key: string]: unknown;
}

interface MPSAlert {
  Id?: string;
  DeviceId?: string;
  SerialNumber?: string;
  CustomerDescription?: string;
  ProductModel?: string;
  ProductBrand?: string;
  SupplyTypeDescription?: string;
  SupplyPartNumber?: string;
  ColorType?: string;
  ActualResidualPercentage?: number;
  ExhaustedExpiration?: string;
  ForecastExhaustionExpectedDate?: string;
  InitialDate?: string;
  Office?: { Description?: string };
  Product?: { Model?: string; Brand?: string };
  // Delivery/Shipping info
  IsShipped?: boolean;
  ShippedSupplyId?: string;
  ShippedSupplyQuantity?: number;
  ShippedSupplyDocumentNumber?: string;
  ShippedSupplyCreation?: string;
  TonerDelivered?: string | null;
  TonerInstalled?: string | null;
  [key: string]: unknown;
}

interface MPSSupply {
  Name?: string;
  Color?: string;
  Level?: number;
  PercentRemaining?: number;
  Status?: string;
  [key: string]: unknown;
}

interface MPSDelivery {
  Id?: string;
  DeviceId?: string;
  SerialNumber?: string;
  CustomerDescription?: string;
  SupplyName?: string;
  Quantity?: number;
  Status?: string;
  CreatedAt?: string;
  DeliveryDate?: string;
  [key: string]: unknown;
}

interface MPSSpareStock {
  Id?: string;
  SupplyCode?: string;
  SupplyName?: string;
  Color?: string;
  Quantity?: number;
  MinQuantity?: number;
  Location?: string;
  [key: string]: unknown;
}

// Normalize device data from MPS API - include ALL consumables and counters
function normalizeDevice(d: MPSDevice) {
  const model = d.Product?.Model || (d as Record<string, unknown>).Model as string || "";
  const brand = d.Product?.Brand || (d as Record<string, unknown>).Brand as string || "";
  
  // Build supplies array from inline toner data
  const supplies: { name: string; color: string; level: number }[] = [];
  if (d.BlackToner !== null && d.BlackToner !== undefined) {
    supplies.push({ name: "Toner Nero", color: "black", level: d.BlackToner });
  }
  if (d.CyanToner !== null && d.CyanToner !== undefined) {
    supplies.push({ name: "Toner Ciano", color: "cyan", level: d.CyanToner });
  }
  if (d.MagentaToner !== null && d.MagentaToner !== undefined) {
    supplies.push({ name: "Toner Magenta", color: "magenta", level: d.MagentaToner });
  }
  if (d.YellowToner !== null && d.YellowToner !== undefined) {
    supplies.push({ name: "Toner Giallo", color: "yellow", level: d.YellowToner });
  }
  // Photo units
  if (d.BlackPhoto !== null && d.BlackPhoto !== undefined) {
    supplies.push({ name: "Fotoconduttore Nero", color: "black", level: d.BlackPhoto });
  }
  if (d.CyanPhoto !== null && d.CyanPhoto !== undefined) {
    supplies.push({ name: "Fotoconduttore Ciano", color: "cyan", level: d.CyanPhoto });
  }
  if (d.MagentaPhoto !== null && d.MagentaPhoto !== undefined) {
    supplies.push({ name: "Fotoconduttore Magenta", color: "magenta", level: d.MagentaPhoto });
  }
  if (d.YellowPhoto !== null && d.YellowPhoto !== undefined) {
    supplies.push({ name: "Fotoconduttore Giallo", color: "yellow", level: d.YellowPhoto });
  }
  
  return {
    id: d.Id || "",
    serialNumber: d.SerialNumber || "",
    model: model,
    brand: brand,
    customerName: d.CustomerDescription || "",
    location: d.OfficeDescription || "",
    address: d.OfficeDescription || "",
    city: "",
    status: d.IsOffline === false ? "Online" : d.IsOffline === true ? "Offline" : "unknown",
    lastSeen: d.LastUpdate || "",
    // Inline supplies
    supplies,
    // Counters
    counterMono: d.CounterMono,
    counterColor: d.CounterColor,
    // Coverage
    monoCoverage: d.MonoCoverage,
    colorCoverage: d.ColorCoverage,
    // Monthly volumes
    monthlyMonoVolume: d.MonthlyMonoVolume,
    monthlyColorVolume: d.MonthlyColorVolume,
    // Status messages
    deviceStatus: d.DeviceStatus || null,
    deviceStatusDescription: d.DeviceStatusDescription || (Array.isArray(d.ErrorMessages) ? d.ErrorMessages.find((m) => typeof m === "string" && m.trim()) as string | undefined : undefined) || null,
    panelMessage: d.PanelMessage || (d as Record<string, unknown>).PanelMessage as string || null,
    lastErrorMessage: d.LastErrorMessage || (Array.isArray(d.ErrorMessages) ? d.ErrorMessages.find((m) => typeof m === "string" && m.trim()) as string | undefined : undefined) || null,
  };
}

function normalizeAlert(a: MPSAlert) {
  // Determine severity based on percentage
  const level = a.ActualResidualPercentage ?? 100;
  let severity = "info";
  if (level <= 5) severity = "critical";
  else if (level <= 10) severity = "high";
  else if (level <= 20) severity = "warning";
  
  // Map ColorType to color name
  const colorMap: Record<string, string> = {
    "1": "black", "2": "black", "3": "black",  // Toner types
    "4": "cyan", "5": "magenta", "6": "yellow",
  };
  
  return {
    id: a.Id || "",
    deviceId: a.DeviceId || "",
    serialNumber: a.SerialNumber || "",
    customerName: a.CustomerDescription || "",
    alertType: a.SupplyTypeDescription || "Consumabile",
    supplyName: a.SupplyPartNumber || a.SupplyTypeDescription || "",
    color: colorMap[a.ColorType || ""] || "black",
    level: level,
    model: a.ProductModel || a.Product?.Model || "",
    brand: a.ProductBrand || a.Product?.Brand || "",
    location: a.Office?.Description || "",
    exhaustionDate: a.ForecastExhaustionExpectedDate || a.ExhaustedExpiration || "",
    createdAt: a.InitialDate || "",
    severity,
    message: `${a.SupplyPartNumber || a.SupplyTypeDescription || "Consumabile"} al ${level}%`,
    // Delivery info
    isShipped: a.IsShipped ?? false,
    shippedSupplyId: a.ShippedSupplyId || "",
    shippedSupplyQuantity: a.ShippedSupplyQuantity ?? 0,
    shippedDocumentNumber: a.ShippedSupplyDocumentNumber || "",
    shippedDate: a.ShippedSupplyCreation || "",
    tonerDelivered: a.TonerDelivered,
    tonerInstalled: a.TonerInstalled,
  };
}

function normalizeSupply(s: MPSSupply) {
  return {
    name: s.Name || "",
    color: s.Color || "",
    level: s.Level ?? s.PercentRemaining ?? 0,
    status: s.Status || "",
  };
}

function normalizeDelivery(d: MPSDelivery) {
  return {
    id: d.Id || "",
    deviceId: d.DeviceId || "",
    serialNumber: d.SerialNumber || "",
    customerName: d.CustomerDescription || "",
    supplyName: d.SupplyName || "",
    quantity: d.Quantity || 0,
    status: d.Status || "",
    createdAt: d.CreatedAt || "",
    deliveryDate: d.DeliveryDate || "",
  };
}

function normalizeSpareStock(s: MPSSpareStock) {
  return {
    id: s.Id || "",
    supplyCode: s.SupplyCode || "",
    supplyName: s.SupplyName || "",
    color: s.Color || "",
    quantity: s.Quantity || 0,
    minQuantity: s.MinQuantity || 0,
    location: s.Location || "",
  };
}

// Get supply color for display
function getSupplyColor(name: string, color: string): string {
  const n = (name + color).toLowerCase();
  if (n.includes("black") || n.includes("nero") || n === "k") return "bg-gray-900";
  if (n.includes("cyan") || n.includes("ciano") || n === "c") return "bg-cyan-500";
  if (n.includes("magenta") || n === "m") return "bg-pink-500";
  if (n.includes("yellow") || n.includes("giallo") || n === "y") return "bg-yellow-400";
  return "bg-gray-500";
}

function getStatusBadge(status: string) {
  const translated = translateMPSMessage(status);
  const s = status.toLowerCase();
  if (s.includes("online") || s.includes("ok") || s.includes("ready")) {
    return <Badge className="bg-green-500/10 text-green-600 border-green-500/20"><CheckCircle2 className="h-3 w-3 mr-1" />{translated}</Badge>;
  }
  if (s.includes("offline") || s.includes("error")) {
    return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />{translated}</Badge>;
  }
  if (s.includes("warning") || s.includes("attention")) {
    return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20"><AlertCircle className="h-3 w-3 mr-1" />{translated}</Badge>;
  }
  return <Badge variant="secondary">{translated}</Badge>;
}

function getSeverityBadge(severity: string) {
  const s = severity.toLowerCase();
  if (s.includes("critical") || s.includes("error") || s.includes("high")) {
    return <Badge variant="destructive">Critico</Badge>;
  }
  if (s.includes("warning") || s.includes("medium")) {
    return <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">Attenzione</Badge>;
  }
  return <Badge variant="secondary">Info</Badge>;
}

export default function MPSMonitor() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("devices");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [deviceToLink, setDeviceToLink] = useState<{ id: string; serialNumber: string; model: string; brand: string; customerName: string } | null>(null);
  
  const { data: devicesData, isLoading: isLoadingDevices, refetch: refetchDevices, error: devicesError } = useMPSDevices();
  const { data: deliveriesData, isLoading: isLoadingDeliveries, refetch: refetchDeliveries } = useMPSDeliveries();
  const { data: spareStockData, isLoading: isLoadingSpareStock, refetch: refetchSpareStock } = useMPSSpareStock();
  const { data: alertsData, isLoading: isLoadingAlerts, refetch: refetchAlerts } = useMPSAlerts();
  
  // Machine linking hooks
  const { data: machinesData = [], refetch: refetchMachines } = useMachinesWithMPS();
  const linkMutation = useLinkMPSDevice();
  const unlinkMutation = useUnlinkMPSDevice();
  const autoLinkMutation = useAutoLinkMPSDevices();
  
  // Cache data for status messages (panel_message, device_status, etc.)
  const { data: cachedDevices } = useAllMPSDevicesCache();
  const { data: deviceDetailsData } = useMPSDeviceDetails(selectedDeviceId);

  // Normalize data - handle MPS API response structure (data.Result)
  const extractResult = (data: unknown): unknown[] => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (typeof data === 'object' && data !== null) {
      const obj = data as Record<string, unknown>;
      if (Array.isArray(obj.Result)) return obj.Result;
    }
    return [];
  };
  
  const devices = extractResult(devicesData).map(normalizeDevice);
  const deliveries = extractResult(deliveriesData).map(normalizeDelivery);
  const spareStock = extractResult(spareStockData).map(normalizeSpareStock);
  const alerts = extractResult(alertsData).map(normalizeAlert);

  // Threshold for low supply highlighting
  const LOW_SUPPLY_THRESHOLD = 20;
  
  // Filter devices with at least one low supply
  const lowSupplyDevices = devices.filter(device => 
    device.supplies.some(s => s.level <= LOW_SUPPLY_THRESHOLD && s.level >= 0)
  );

  // Filter devices
  const filteredDevices = devices.filter(d => 
    searchQuery.length < 2 ||
    d.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.serialNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.model.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Find selected device and enrich with details + cache status messages
  const selectedDeviceRaw = devices.find(d => d.id === selectedDeviceId);
  const selectedDevice = selectedDeviceRaw ? (() => {
    const normalizeSerial = (value: string | null | undefined) => (value || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    const currentSerial = normalizeSerial(selectedDeviceRaw.serialNumber);

    const cached = cachedDevices?.find((c) => {
      const cachedSerial = normalizeSerial(c.serial_number);
      return c.mps_device_id === selectedDeviceRaw.id || (!!currentSerial && cachedSerial === currentSerial);
    });

    const detailsResult = extractResult(deviceDetailsData);
    const details = (
      (detailsResult[0] && typeof detailsResult[0] === "object" ? detailsResult[0] : null) ||
      (deviceDetailsData && typeof deviceDetailsData === "object" ? deviceDetailsData : null)
    ) as Record<string, unknown> | null;

    const pickString = (...values: unknown[]) => {
      for (const value of values) {
        if (typeof value === "string" && value.trim()) return value;
      }
      return null;
    };

    const detailsErrorArray = Array.isArray(details?.ErrorMessages)
      ? details?.ErrorMessages.find((m) => typeof m === "string" && m.trim())
      : null;

    return {
      ...selectedDeviceRaw,
      deviceStatus: pickString(
        selectedDeviceRaw.deviceStatus,
        details?.DeviceStatus,
        details?.device_status,
        cached?.device_status,
      ),
      deviceStatusDescription: pickString(
        selectedDeviceRaw.deviceStatusDescription,
        details?.DeviceStatusDescription,
        details?.device_status_description,
        cached?.device_status_description,
      ),
      panelMessage: pickString(
        selectedDeviceRaw.panelMessage,
        details?.PanelMessage,
        details?.panel_message,
        cached?.panel_message,
      ),
      lastErrorMessage: pickString(
        selectedDeviceRaw.lastErrorMessage,
        details?.LastErrorMessage,
        details?.last_error_message,
        detailsErrorArray,
        cached?.last_error_message,
      ),
    };
  })() : undefined;

  const handleRefresh = () => {
    refetchDevices();
    refetchDeliveries();
    refetchSpareStock();
    refetchAlerts();
    refetchMachines();
  };

  // Check if a device is linked to MIF
  const isDeviceLinked = (mpsDeviceId: string) => {
    return machinesData.some(m => m.mps_device_id === mpsDeviceId);
  };

  const getLinkedMachine = (mpsDeviceId: string) => {
    return machinesData.find(m => m.mps_device_id === mpsDeviceId);
  };

  const handleOpenLinkDialog = (device: { id: string; serialNumber: string; model: string; brand: string; customerName: string }) => {
    setDeviceToLink(device);
    setLinkDialogOpen(true);
  };

  const handleLink = (machineId: string, mpsDeviceId: string) => {
    linkMutation.mutate({ machineId, mpsDeviceId }, {
      onSuccess: () => {
        setLinkDialogOpen(false);
        setDeviceToLink(null);
      }
    });
  };

  const handleUnlink = (machineId: string) => {
    unlinkMutation.mutate(machineId, {
      onSuccess: () => {
        setLinkDialogOpen(false);
        setDeviceToLink(null);
      }
    });
  };

  const handleAutoLink = () => {
    autoLinkMutation.mutate(devices);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Printer className="h-6 w-6 text-primary" />
            MPS Monitor
          </h1>
          <p className="text-muted-foreground">
            Monitoraggio remoto stampanti e multifunzione
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            onClick={handleAutoLink} 
            disabled={autoLinkMutation.isPending || devices.length === 0}
          >
            {autoLinkMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Link2 className="h-4 w-4 mr-2" />
            )}
            Auto-Collega
          </Button>
          <Button onClick={handleRefresh} disabled={isLoadingDevices}>
            <RefreshCw className={cn("h-4 w-4 mr-2", isLoadingDevices && "animate-spin")} />
            Aggiorna
          </Button>
        </div>
      </div>

      {/* Error state */}
      {devicesError && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <div>
                <p className="font-medium">Errore di connessione a MPS Monitor</p>
                <p className="text-sm text-muted-foreground">{(devicesError as Error).message}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("devices")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Dispositivi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-primary" />
              <span className="text-2xl font-bold">{devices.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("alerts")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Alert</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <span className="text-2xl font-bold">{alerts.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("lowSupplies")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Consumabili Bassi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Droplets className="h-5 w-5 text-orange-500" />
              <span className="text-2xl font-bold">{lowSupplyDevices.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("deliveries")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Consegne</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-blue-500" />
              <span className="text-2xl font-bold">{deliveries.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("spareStock")}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Scorte Toner</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Warehouse className="h-5 w-5 text-purple-500" />
              <span className="text-2xl font-bold">{spareStock.length}</span>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Online</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-green-500" />
              <span className="text-2xl font-bold">
                {devices.filter(d => d.status.toLowerCase().includes("online") || d.status.toLowerCase().includes("ok")).length}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content with Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="devices" className="flex items-center gap-1">
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Dispositivi</span>
          </TabsTrigger>
          <TabsTrigger value="alerts" className="flex items-center gap-1">
            <AlertTriangle className="h-4 w-4" />
            <span className="hidden sm:inline">Alert</span>
          </TabsTrigger>
          <TabsTrigger value="lowSupplies" className="flex items-center gap-1">
            <Droplets className="h-4 w-4" />
            <span className="hidden sm:inline">Consumabili</span>
          </TabsTrigger>
          <TabsTrigger value="deliveries" className="flex items-center gap-1">
            <Truck className="h-4 w-4" />
            <span className="hidden sm:inline">Consegne</span>
          </TabsTrigger>
          <TabsTrigger value="spareStock" className="flex items-center gap-1">
            <Warehouse className="h-4 w-4" />
            <span className="hidden sm:inline">Scorte</span>
          </TabsTrigger>
        </TabsList>

        {/* Devices Tab */}
        <TabsContent value="devices" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device List */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Dispositivi</CardTitle>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Cerca dispositivo..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingDevices ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : filteredDevices.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchQuery ? "Nessun dispositivo trovato" : "Nessun dispositivo disponibile"}
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {filteredDevices.map((device) => (
                    <button
                      key={device.id || device.serialNumber}
                      onClick={() => setSelectedDeviceId(device.id)}
                      className={cn(
                        "w-full p-4 rounded-lg border text-left transition-colors hover:bg-muted/50",
                        selectedDeviceId === device.id && "border-primary bg-primary/5"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span className="font-medium truncate">{device.customerName || "N/D"}</span>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Printer className="h-3 w-3 shrink-0" />
                            <span className="truncate">{device.model}</span>
                            <Badge variant="outline" className="font-mono text-xs shrink-0">
                              {device.serialNumber}
                            </Badge>
                          </div>
                          {device.city && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span>{device.city}</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className="flex items-center gap-1">
                            {isDeviceLinked(device.id) ? (
                              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 text-xs">
                                <Link2 className="h-3 w-3 mr-1" />
                                MIF
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-orange-500/10 text-orange-600 border-orange-500/20 text-xs">
                                <Unlink className="h-3 w-3 mr-1" />
                                Non collegato
                              </Badge>
                            )}
                            {getStatusBadge(device.status)}
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Device Details / Alerts */}
        <div className="space-y-6">
          {/* Selected Device Details */}
          {selectedDevice ? (
            <>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Dettagli Dispositivo</CardTitle>
                <CardDescription>{selectedDevice.model}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cliente</span>
                    <span className="font-medium">{selectedDevice.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Matricola</span>
                    <span className="font-mono">{selectedDevice.serialNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Stato</span>
                    {getStatusBadge(selectedDevice.status)}
                  </div>
                  {selectedDevice.lastSeen && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Ultimo contatto</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(selectedDevice.lastSeen), "dd/MM HH:mm", { locale: it })}
                      </span>
                    </div>
                  )}
                  {/* Device Status Messages */}
                  {selectedDevice.deviceStatus && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Stato Dispositivo</span>
                      <span className="font-medium text-sm">{translateMPSMessage(selectedDevice.deviceStatus)}</span>
                    </div>
                  )}
                  {selectedDevice.deviceStatusDescription && selectedDevice.deviceStatusDescription !== selectedDevice.deviceStatus && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Descrizione Stato</span>
                      <span className="font-medium text-sm">{translateMPSMessage(selectedDevice.deviceStatusDescription)}</span>
                    </div>
                  )}
                  {selectedDevice.panelMessage && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Messaggio Pannello</span>
                      <span className="font-medium text-sm">{translateMPSMessage(selectedDevice.panelMessage)}</span>
                    </div>
                  )}
                  {selectedDevice.lastErrorMessage && (
                    <div className="p-2 rounded-lg bg-destructive/10 text-sm text-destructive flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{translateMPSMessage(selectedDevice.lastErrorMessage)}</span>
                    </div>
                  )}
                  {/* MIF Link Status */}
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Collegamento MIF</span>
                    {(() => {
                      const linked = getLinkedMachine(selectedDevice.id);
                      if (linked) {
                        return (
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                              <Link2 className="h-3 w-3 mr-1" />
                              {linked.brand} {linked.model}
                            </Badge>
                            <Button size="sm" variant="ghost" onClick={() => handleOpenLinkDialog(selectedDevice)}>
                              Modifica
                            </Button>
                          </div>
                        );
                      }
                      return (
                        <Button size="sm" variant="outline" onClick={() => handleOpenLinkDialog(selectedDevice)}>
                          <Link2 className="h-3 w-3 mr-1" />
                          Collega a MIF
                        </Button>
                      );
                    })()}
                  </div>
                </div>

                {/* Supplies - use inline data from device */}
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <Droplets className="h-4 w-4" />
                    Livelli Consumabili
                  </h4>
                  {selectedDevice.supplies && selectedDevice.supplies.length > 0 ? (
                    <div className="space-y-3">
                      {selectedDevice.supplies.map((supply, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span>{supply.name}</span>
                            <span className="font-medium">{supply.level}%</span>
                          </div>
                          <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                            <div 
                              className={cn("h-full rounded-full transition-all", getSupplyColor(supply.name, supply.color))}
                              style={{ width: `${Math.max(0, Math.min(100, supply.level))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nessun dato disponibile</p>
                  )}
                </div>

                {/* Counters - use inline data from device */}
                {(selectedDevice.counterMono !== undefined || selectedDevice.counterColor !== undefined) && (
                  <div className="pt-4 border-t">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <Activity className="h-4 w-4" />
                      Contatori
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      {selectedDevice.counterMono !== undefined && selectedDevice.counterMono !== null && (
                        <div className="p-2 bg-muted/50 rounded">
                          <div className="text-muted-foreground text-xs">Copie B/N</div>
                          <div className="font-medium">{selectedDevice.counterMono.toLocaleString()}</div>
                        </div>
                      )}
                      {selectedDevice.counterColor !== undefined && selectedDevice.counterColor !== null && (
                        <div className="p-2 bg-muted/50 rounded">
                          <div className="text-muted-foreground text-xs">Copie Colore</div>
                          <div className="font-medium">{selectedDevice.counterColor.toLocaleString()}</div>
                        </div>
                      )}
                      {selectedDevice.monthlyMonoVolume !== undefined && selectedDevice.monthlyMonoVolume !== null && (
                        <div className="p-2 bg-muted/50 rounded">
                          <div className="text-muted-foreground text-xs">Volume Mensile B/N</div>
                          <div className="font-medium">{selectedDevice.monthlyMonoVolume.toLocaleString()}</div>
                        </div>
                      )}
                      {selectedDevice.monthlyColorVolume !== undefined && selectedDevice.monthlyColorVolume !== null && (
                        <div className="p-2 bg-muted/50 rounded">
                          <div className="text-muted-foreground text-xs">Volume Mensile Colore</div>
                          <div className="font-medium">{selectedDevice.monthlyColorVolume.toLocaleString()}</div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Device Alerts from MPS Monitor */}
                {(() => {
                  const deviceAlerts = alerts.filter(alert => alert.deviceId === selectedDevice.id);
                  if (deviceAlerts.length === 0) return null;
                  return (
                    <div className="pt-4 border-t">
                      <h4 className="font-medium mb-3 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        Alert MPS Monitor ({deviceAlerts.length})
                      </h4>
                      <div className="space-y-3">
                        {deviceAlerts.map((alert, idx) => (
                          <div key={idx} className="p-3 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-900/10 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Badge 
                                  variant={alert.severity === "critical" ? "destructive" : alert.severity === "warning" ? "default" : "secondary"}
                                  className={cn(
                                    alert.severity === "critical" && "bg-red-500",
                                    alert.severity === "warning" && "bg-amber-500"
                                  )}
                                >
                                  {alert.level}%
                                </Badge>
                                <span className="font-medium text-sm">{alert.supplyName || "Consumabile"}</span>
                              </div>
                            </div>
                            <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                              <div 
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  alert.level <= 10 ? "bg-red-500" : alert.level <= 20 ? "bg-amber-500" : "bg-green-500"
                                )}
                                style={{ width: `${Math.max(0, Math.min(100, alert.level))}%` }}
                              />
                            </div>
                            {alert.exhaustionDate && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Esaurimento previsto: {format(new Date(alert.exhaustionDate), "dd/MM/yyyy", { locale: it })}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Pending Deliveries - Shipped but not installed */}
                {(() => {
                  const pendingDeliveries = alerts.filter(
                    alert => alert.deviceId === selectedDevice.id && 
                             alert.isShipped && 
                             !alert.tonerInstalled
                  );
                  if (pendingDeliveries.length === 0) return null;
                  return (
                    <div className="pt-4 border-t">
                      <h4 className="font-medium mb-3 flex items-center gap-2">
                        <Truck className="h-4 w-4 text-blue-500" />
                        Consegne da Installare ({pendingDeliveries.length})
                      </h4>
                      <div className="space-y-3">
                        {pendingDeliveries.map((delivery, idx) => (
                          <div key={idx} className="p-3 rounded-lg border border-blue-200 bg-blue-50/50 dark:border-blue-900/50 dark:bg-blue-900/10 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Package className="h-4 w-4 text-blue-500" />
                                <span className="font-medium text-sm">{delivery.supplyName || delivery.alertType}</span>
                              </div>
                              <Badge variant="outline" className="bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-900/30 dark:text-blue-300">
                                Da installare
                              </Badge>
                            </div>
                            {delivery.shippedSupplyQuantity > 0 && (
                              <p className="text-sm text-muted-foreground">
                                Quantità: {delivery.shippedSupplyQuantity}
                              </p>
                            )}
                            {delivery.shippedDocumentNumber && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <FileText className="h-3 w-3" />
                                {delivery.shippedDocumentNumber}
                              </p>
                            )}
                            {delivery.shippedDate && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Spedito: {format(new Date(delivery.shippedDate), "dd/MM/yyyy", { locale: it })}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>

            {/* Storico cambi IP della macchina */}
            <MachineIPHistory
              mpsDeviceId={selectedDevice.id}
              serialNumber={selectedDevice.serialNumber}
              limit={20}
            />
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <Printer className="h-12 w-12 mx-auto mb-3 opacity-20" />
                <p>Seleziona un dispositivo per vedere i dettagli</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </TabsContent>

        {/* Alerts Tab - From MPS Monitor API */}
        <TabsContent value="alerts" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-yellow-500" />
                Alert MPS Monitor ({alerts.length})
              </CardTitle>
              <CardDescription>
                Alert consumabili da MPS Monitor
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingAlerts ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : alerts.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-500" />
                  <p>Nessun alert attivo</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {alerts.map((alert, idx) => (
                      <div key={alert.id || idx} className="p-4 rounded-lg border space-y-2 hover:border-primary/50 cursor-pointer transition-colors" onClick={() => { setSelectedDeviceId(alert.deviceId); setActiveTab("devices"); }}>
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-medium">{alert.customerName || alert.serialNumber}</span>
                            <p className="text-sm text-muted-foreground">{alert.model}</p>
                          </div>
                          <Badge variant={alert.level <= 10 ? "destructive" : "secondary"} className={cn(
                            alert.level <= 10 ? "" : "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
                          )}>
                            {alert.level <= 5 ? "Critico" : alert.level <= 10 ? "Basso" : "Attenzione"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className={cn("w-3 h-3 rounded-full", getSupplyColor(alert.supplyName, alert.color))} />
                          <span className="text-sm">{alert.supplyName}</span>
                          <span className={cn("text-sm font-medium ml-auto", alert.level <= 10 && "text-red-500")}>{alert.level}%</span>
                        </div>
                        <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                          <div 
                            className={cn("h-full rounded-full transition-all", getSupplyColor(alert.supplyName, alert.color))}
                            style={{ width: `${Math.max(0, Math.min(100, alert.level))}%` }}
                          />
                        </div>
                        {alert.exhaustionDate && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            Esaurimento previsto: {format(new Date(alert.exhaustionDate), "dd/MM/yyyy", { locale: it })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Low Supplies Tab */}
        <TabsContent value="lowSupplies" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Droplets className="h-5 w-5 text-orange-500" />
                Dispositivi con Consumabili Bassi ({lowSupplyDevices.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingDevices ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : lowSupplyDevices.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-500" />
                  <p>Tutti i consumabili sono OK</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {lowSupplyDevices.map((device, idx) => (
                      <div key={idx} className="p-4 rounded-lg border space-y-3 hover:border-primary/50 cursor-pointer transition-colors" onClick={() => { setSelectedDeviceId(device.id); setActiveTab("devices"); }}>
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-medium">{device.customerName}</span>
                            <p className="text-sm text-muted-foreground">{device.model} - {device.serialNumber}</p>
                          </div>
                          {getStatusBadge(device.status)}
                        </div>
                        {device.supplies && device.supplies.length > 0 && (
                          <div className="space-y-2">
                            {device.supplies.filter(s => s.level <= LOW_SUPPLY_THRESHOLD).map((supply, sIdx) => (
                              <div key={sIdx} className="space-y-1">
                                <div className="flex justify-between text-sm">
                                  <div className="flex items-center gap-2">
                                    <div className={cn("w-3 h-3 rounded-full", getSupplyColor(supply.name, supply.color))} />
                                    <span>{supply.name}</span>
                                  </div>
                                  <span className={cn("font-medium", supply.level <= 10 && "text-red-500")}>{supply.level}%</span>
                                </div>
                                <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                                  <div 
                                    className={cn("h-full rounded-full transition-all", getSupplyColor(supply.name, supply.color))}
                                    style={{ width: `${Math.max(0, Math.min(100, supply.level))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Deliveries Tab */}
        <TabsContent value="deliveries" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-blue-500" />
                Consegne ({deliveries.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingDeliveries ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : deliveries.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>Nessuna consegna registrata</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {deliveries.map((delivery, idx) => (
                      <div key={idx} className="p-4 rounded-lg border space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{delivery.customerName || delivery.serialNumber}</span>
                          <Badge variant={delivery.status.toLowerCase().includes("complet") ? "default" : "secondary"}>
                            {delivery.status || "In attesa"}
                          </Badge>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <p className="flex items-center gap-2">
                            <Package className="h-4 w-4" />
                            {delivery.supplyName} x{delivery.quantity}
                          </p>
                        </div>
                        {(delivery.createdAt || delivery.deliveryDate) && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {delivery.deliveryDate 
                              ? format(new Date(delivery.deliveryDate), "dd/MM/yyyy", { locale: it })
                              : format(new Date(delivery.createdAt), "dd/MM/yyyy HH:mm", { locale: it })}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Spare Stock Tab */}
        <TabsContent value="spareStock" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Warehouse className="h-5 w-5 text-purple-500" />
                Scorte Toner ({spareStock.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingSpareStock ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : spareStock.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Warehouse className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>Nessuna scorta registrata</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {spareStock.map((item, idx) => (
                      <div key={idx} className="p-4 rounded-lg border space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-medium text-sm">{item.supplyName || item.supplyCode}</span>
                            {item.supplyCode && <p className="text-xs text-muted-foreground font-mono">{item.supplyCode}</p>}
                          </div>
                          <div className={cn(
                            "w-4 h-4 rounded-full",
                            getSupplyColor(item.supplyName, item.color)
                          )} />
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-2xl font-bold">{item.quantity}</span>
                          {item.minQuantity > 0 && item.quantity <= item.minQuantity && (
                            <Badge variant="destructive" className="text-xs">Sotto scorta</Badge>
                          )}
                        </div>
                        {item.location && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {item.location}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* MPS Link Dialog */}
      <MPSLinkDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        mpsDevice={deviceToLink}
        machines={machinesData}
        onLink={handleLink}
        onUnlink={handleUnlink}
        isLinking={linkMutation.isPending || unlinkMutation.isPending}
      />
    </div>
  );
}
