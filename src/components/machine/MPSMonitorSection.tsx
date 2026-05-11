import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { 
  Droplets, 
  Activity, 
  Wifi, 
  WifiOff, 
  Clock, 
  RefreshCw,
  Package,
  Truck,
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Network,
  AlertCircle,
  TrendingUp,
  Gauge,
  Wrench,
  Calendar
} from "lucide-react";
import { useMPSDevices, useMPSAlerts } from "@/hooks/useMPSMonitor";
import { useMPSDeviceCache, useTriggerMPSSync } from "@/hooks/useMPSCache";
import { useSyncMPSReadings } from "@/hooks/useMPSSyncReadings";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

interface MPSMonitorSectionProps {
  mpsDeviceId: string;
  machineId: string;
  serialNumber: string;
}

// Helper to get color class for toner type
function getTonerColorClass(colorType: string): { bg: string; text: string; gradient: string } {
  const colors: Record<string, { bg: string; text: string; gradient: string }> = {
    Black: { 
      bg: "bg-gray-800", 
      text: "text-gray-800", 
      gradient: "from-gray-700 to-gray-900" 
    },
    Cyan: { 
      bg: "bg-cyan-500", 
      text: "text-cyan-600", 
      gradient: "from-cyan-400 to-cyan-600" 
    },
    Magenta: { 
      bg: "bg-pink-500", 
      text: "text-pink-600", 
      gradient: "from-pink-400 to-pink-600" 
    },
    Yellow: { 
      bg: "bg-yellow-400", 
      text: "text-yellow-600", 
      gradient: "from-yellow-300 to-yellow-500" 
    },
  };
  return colors[colorType] || { bg: "bg-gray-400", text: "text-gray-600", gradient: "from-gray-300 to-gray-500" };
}

// Helper to get level status with improved visuals
function getLevelStatus(level: number): { 
  color: string; 
  bgColor: string;
  label: string; 
  icon: React.ElementType;
} {
  if (level <= 10) return { 
    color: "text-red-600 dark:text-red-400", 
    bgColor: "bg-red-100 dark:bg-red-950/50",
    label: "Critico", 
    icon: AlertTriangle 
  };
  if (level <= 25) return { 
    color: "text-orange-600 dark:text-orange-400", 
    bgColor: "bg-orange-100 dark:bg-orange-950/50",
    label: "Basso", 
    icon: AlertCircle 
  };
  if (level <= 50) return { 
    color: "text-yellow-600 dark:text-yellow-400", 
    bgColor: "bg-yellow-100 dark:bg-yellow-950/50",
    label: "Medio", 
    icon: Gauge 
  };
  return { 
    color: "text-green-600 dark:text-green-400", 
    bgColor: "bg-green-100 dark:bg-green-950/50",
    label: "OK", 
    icon: CheckCircle2 
  };
}

// Mapping yield nominale per modello (pagine a 5% coverage standard)
const TONER_YIELD_MAP: Record<string, number> = {
  "WF-M5799": 10000,
  "WF-M5299": 10000,
  "WF-C5790": 8000,
  "WF-C5290": 8000,
  "WF-M5899": 10000,
  // Laser standard
  "default": 5000
};

// Interfaccia metriche consumabili calcolate
interface ConsumableMetrics {
  remainingPages: number;
  exhaustionDate: Date | null;
  coveragePercent: number;
  isEstimated: boolean;
}

// Calcola metriche stimate per consumabili
function calculateConsumableMetrics(
  tonerLevel: number,
  monthlyVolume: number,
  modelName?: string
): ConsumableMetrics | null {
  if (!tonerLevel || !monthlyVolume || monthlyVolume <= 0) return null;
  
  // Trova yield per modello
  const modelKey = modelName ? Object.keys(TONER_YIELD_MAP).find(k => 
    modelName.toUpperCase().includes(k.toUpperCase())
  ) : undefined;
  const yieldPages = modelKey ? TONER_YIELD_MAP[modelKey] : TONER_YIELD_MAP.default;
  
  // Coverage standard 5%
  const coverageStandard = 5.0;
  
  // Pagine residue stimate
  const remainingPages = Math.round((tonerLevel / 100) * yieldPages);
  
  // Giorni rimanenti basati sul volume mensile
  const dailyVolume = monthlyVolume / 30;
  const daysRemaining = dailyVolume > 0 ? Math.round(remainingPages / dailyVolume) : null;
  
  // Data esaurimento stimata
  let exhaustionDate: Date | null = null;
  if (daysRemaining !== null && daysRemaining > 0) {
    exhaustionDate = new Date();
    exhaustionDate.setDate(exhaustionDate.getDate() + daysRemaining);
  }
  
  return {
    remainingPages,
    exhaustionDate,
    coveragePercent: coverageStandard,
    isEstimated: true
  };
}

interface MPSDevice {
  Id?: string;
  SerialNumber?: string;
  Product?: { Model?: string; Brand?: string };
  CustomerDescription?: string;
  OfficeDescription?: string;
  IsOffline?: boolean;
  LastUpdate?: string;
  BlackToner?: number;
  CyanToner?: number;
  MagentaToner?: number;
  YellowToner?: number;
  CounterMono?: number;
  CounterColor?: number;
  MonthlyMonoVolume?: number;
  MonthlyColorVolume?: number;
  // Network info
  IPAddress?: string;
  Gateway?: string;
  SubnetMask?: string;
  MACAddress?: string;
  HostName?: string;
  // Error messages
  ErrorMessages?: string[];
  LastErrorMessage?: string;
  DeviceStatus?: string;
  DeviceStatusDescription?: string;
  PanelMessage?: string;
  // Installation date
  InstallationDate?: string;
  // Maintenance kits
  MaintenanceKitBlack?: number;
  MaintenanceKitColor?: number;
  DrumBlack?: number;
  DrumCyan?: number;
  DrumMagenta?: number;
  DrumYellow?: number;
  FuserUnit?: number;
  TransferBelt?: number;
  TransferRoller?: number;
  WasteToner?: number;
}

interface MPSAlert {
  Id?: string;
  DeviceId?: string;
  SupplyTypeDescription?: string;
  ColorType?: string;
  ActualResidualPercentage?: number;
  ExhaustedExpiration?: string;
  ForecastExhaustionExpectedDate?: string;
  IsShipped?: boolean;
  ShippedSupplyQuantity?: number;
  ShippedSupplyDocumentNumber?: string;
  ShippedSupplyCreation?: string;
  TonerInstalled?: string | null;
}

// Enhanced toner level component with estimated metrics
function TonerLevelCard({ 
  name, 
  colorType, 
  level,
  exhaustionDate,
  monthlyVolume,
  modelName
}: { 
  name: string; 
  colorType: string; 
  level: number; 
  exhaustionDate?: string | null;
  monthlyVolume?: number;
  modelName?: string;
}) {
  const colorClasses = getTonerColorClass(colorType);
  const status = getLevelStatus(level);
  const StatusIcon = status.icon;
  
  // Parse exhaustion date from API
  const exhaustionDateParsed = exhaustionDate ? new Date(exhaustionDate) : null;
  const exhaustionDateValid = !!exhaustionDateParsed && !Number.isNaN(exhaustionDateParsed.getTime());
  
  // Calculate estimated metrics if no API data available
  const estimatedMetrics = (!exhaustionDateValid && monthlyVolume && monthlyVolume > 0) 
    ? calculateConsumableMetrics(level, monthlyVolume, modelName) 
    : null;
  
  // Use API date or estimated date
  const displayDate = exhaustionDateValid ? exhaustionDateParsed : estimatedMetrics?.exhaustionDate;
  const isEstimated = !exhaustionDateValid && !!estimatedMetrics?.exhaustionDate;
  const remainingPages = estimatedMetrics?.remainingPages;
  
  const isExhaustionSoon = displayDate && 
    (displayDate.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000); // within 7 days

  return (
    <div
      className={cn(
        "relative p-3 rounded-xl border transition-all",
        status.bgColor,
        "hover:shadow-md"
      )}
    >
      {/* Toner icon representation */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "w-4 h-8 rounded-sm relative overflow-hidden border border-gray-300 dark:border-gray-600",
              "bg-gray-200 dark:bg-gray-700"
            )}
          >
            {/* Toner fill */}
            <div
              className={cn("absolute bottom-0 left-0 right-0 bg-gradient-to-t", colorClasses.gradient)}
              style={{ height: `${level}%` }}
            />
          </div>
          <span className="font-medium text-sm">{name}</span>
        </div>
        <StatusIcon className={cn("h-4 w-4", status.color)} />
      </div>

      {/* Level bar */}
      <div className="relative h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={cn(
            "absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r transition-all",
            colorClasses.gradient
          )}
          style={{ width: `${level}%` }}
        />
        {/* Threshold markers */}
        <div className="absolute left-[10%] top-0 bottom-0 w-px bg-red-400/50" />
        <div className="absolute left-[25%] top-0 bottom-0 w-px bg-orange-400/50" />
        <div className="absolute left-[50%] top-0 bottom-0 w-px bg-yellow-400/50" />
      </div>

      {/* Level info */}
      <div className="flex items-center justify-between mt-2">
        <Badge variant="outline" className={cn("text-xs", status.color)}>
          {status.label}
        </Badge>
        <span className={cn("font-mono font-bold text-lg", status.color)}>{level}%</span>
      </div>

      {/* Remaining pages (estimated) */}
      {remainingPages != null && remainingPages > 0 && (
        <div className="mt-2 pt-2 border-t border-current/10 text-xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>Durata residua:</span>
            <div className="flex items-center gap-1">
              <span className="font-mono font-semibold">{remainingPages.toLocaleString()}</span>
              <span>pag.</span>
              {isEstimated && <span className="text-amber-600">(stim.)</span>}
            </div>
          </div>
        </div>
      )}

      {/* Exhaustion date */}
      <div
        className={cn(
          "mt-2 pt-2 border-t border-current/10 text-xs",
          displayDate
            ? isExhaustionSoon
              ? "text-destructive"
              : "text-muted-foreground"
            : "text-muted-foreground"
        )}
      >
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          <span>Esaurimento:</span>
        </div>
        {displayDate ? (
          <div className="flex items-center gap-1 flex-wrap">
            <span className="font-medium">
              {format(displayDate, "dd MMM yyyy", { locale: it })}
            </span>
            <span className="opacity-70">
              ({formatDistanceToNow(displayDate, { addSuffix: true, locale: it })})
            </span>
            {isEstimated && <span className="text-amber-600">(stim.)</span>}
          </div>
        ) : (
          <span className="opacity-70">N/D</span>
        )}
      </div>
    </div>
  );
}

// Maintenance Kit level component
function MaintenanceKitCard({ 
  name, 
  level,
  colorType = "default"
}: { 
  name: string; 
  level: number; 
  colorType?: string;
}) {
  const status = getLevelStatus(level);
  const StatusIcon = status.icon;
  
  // Get color classes for drums with specific colors
  const getGradientColor = () => {
    if (colorType === "Cyan") return "from-cyan-400 to-cyan-600";
    if (colorType === "Magenta") return "from-pink-400 to-pink-600";
    if (colorType === "Yellow") return "from-yellow-300 to-yellow-500";
    return "from-slate-400 to-slate-600"; // default gray for generic kits
  };
  
  return (
    <div
      className={cn(
        "relative p-3 rounded-xl border transition-all",
        status.bgColor,
        "hover:shadow-md"
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium text-xs">{name}</span>
        </div>
        <StatusIcon className={cn("h-4 w-4", status.color)} />
      </div>

      {/* Level bar */}
      <div className="relative h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={cn(
            "absolute left-0 top-0 bottom-0 rounded-full bg-gradient-to-r transition-all",
            getGradientColor()
          )}
          style={{ width: `${level}%` }}
        />
        {/* Threshold markers */}
        <div className="absolute left-[10%] top-0 bottom-0 w-px bg-red-400/50" />
        <div className="absolute left-[25%] top-0 bottom-0 w-px bg-orange-400/50" />
      </div>

      {/* Level info */}
      <div className="flex items-center justify-between mt-2">
        <Badge variant="outline" className={cn("text-xs", status.color)}>
          {status.label}
        </Badge>
        <span className={cn("font-mono font-bold", status.color)}>{level}%</span>
      </div>
    </div>
  );
}

export function MPSMonitorSection({ mpsDeviceId, machineId, serialNumber }: MPSMonitorSectionProps) {
  // Use cache first (pre-loaded every 30 min), fallback to live API
  const { data: cachedDevice, isLoading: cacheLoading } = useMPSDeviceCache(mpsDeviceId);
  const { data: devicesData, isLoading: devicesLoading, refetch: refetchDevices } = useMPSDevices();
  const { data: alertsData, isLoading: alertsLoading, refetch: refetchAlerts } = useMPSAlerts();
  const syncMutation = useSyncMPSReadings();
  const triggerSyncMutation = useTriggerMPSSync();
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Find the device by ID from live API
  const devices = (devicesData as { Result?: MPSDevice[] })?.Result || [];
  const liveDevice = devices.find((d: MPSDevice) => d.Id === mpsDeviceId);
  
  // Merge cached data with live data (cache has more details like network, maintenance kits)
  // Handle case where liveDevice exists OR we have cached data to display
  const device: MPSDevice | null = liveDevice ? {
    ...liveDevice,
    // Use cache for detailed fields not in list API
    IPAddress: cachedDevice?.ip_address || liveDevice.IPAddress,
    Gateway: cachedDevice?.gateway || liveDevice.Gateway,
    SubnetMask: cachedDevice?.subnet_mask || liveDevice.SubnetMask,
    MACAddress: cachedDevice?.mac_address || liveDevice.MACAddress,
    HostName: cachedDevice?.host_name || liveDevice.HostName,
    InstallationDate: cachedDevice?.installation_date || liveDevice.InstallationDate,
    MaintenanceKitBlack: cachedDevice?.maintenance_kit_black ?? liveDevice.MaintenanceKitBlack,
    MaintenanceKitColor: cachedDevice?.maintenance_kit_color ?? liveDevice.MaintenanceKitColor,
    DrumBlack: cachedDevice?.drum_black ?? liveDevice.DrumBlack,
    DrumCyan: cachedDevice?.drum_cyan ?? liveDevice.DrumCyan,
    DrumMagenta: cachedDevice?.drum_magenta ?? liveDevice.DrumMagenta,
    DrumYellow: cachedDevice?.drum_yellow ?? liveDevice.DrumYellow,
    FuserUnit: cachedDevice?.fuser_unit ?? liveDevice.FuserUnit,
    TransferBelt: cachedDevice?.transfer_belt ?? liveDevice.TransferBelt,
    TransferRoller: cachedDevice?.transfer_roller ?? liveDevice.TransferRoller,
    WasteToner: cachedDevice?.waste_toner ?? liveDevice.WasteToner,
  } : cachedDevice ? {
    // Build device from cache only if no live data
    Id: cachedDevice.mps_device_id,
    SerialNumber: cachedDevice.serial_number || undefined,
    IsOffline: cachedDevice.is_offline,
    LastUpdate: cachedDevice.last_update || undefined,
    BlackToner: cachedDevice.toner_black ?? undefined,
    CyanToner: cachedDevice.toner_cyan ?? undefined,
    MagentaToner: cachedDevice.toner_magenta ?? undefined,
    YellowToner: cachedDevice.toner_yellow ?? undefined,
    CounterMono: cachedDevice.counter_mono ?? undefined,
    CounterColor: cachedDevice.counter_color ?? undefined,
    IPAddress: cachedDevice.ip_address || undefined,
    Gateway: cachedDevice.gateway || undefined,
    SubnetMask: cachedDevice.subnet_mask || undefined,
    MACAddress: cachedDevice.mac_address || undefined,
    HostName: cachedDevice.host_name || undefined,
    InstallationDate: cachedDevice.installation_date || undefined,
    MaintenanceKitBlack: cachedDevice.maintenance_kit_black ?? undefined,
    MaintenanceKitColor: cachedDevice.maintenance_kit_color ?? undefined,
    DrumBlack: cachedDevice.drum_black ?? undefined,
    DrumCyan: cachedDevice.drum_cyan ?? undefined,
    DrumMagenta: cachedDevice.drum_magenta ?? undefined,
    DrumYellow: cachedDevice.drum_yellow ?? undefined,
    FuserUnit: cachedDevice.fuser_unit ?? undefined,
    TransferBelt: cachedDevice.transfer_belt ?? undefined,
    TransferRoller: cachedDevice.transfer_roller ?? undefined,
    WasteToner: cachedDevice.waste_toner ?? undefined,
    DeviceStatus: cachedDevice.device_status || undefined,
    DeviceStatusDescription: cachedDevice.device_status_description || undefined,
    PanelMessage: cachedDevice.panel_message || undefined,
  } : null;
  
  // Get alerts - prefer cache, fallback to live
  const cachedAlerts = cachedDevice?.alerts_data || [];
  const liveAlerts = ((alertsData as { Result?: MPSAlert[] })?.Result || []).filter(
    (a: MPSAlert) => a.DeviceId === mpsDeviceId
  );
  const alerts = liveAlerts.length > 0 ? liveAlerts : cachedAlerts;
  
  // Separate shipped vs pending alerts
  const deliveriesToInstall = alerts.filter((a: MPSAlert) => a.IsShipped && !a.TonerInstalled);
  const lowSupplyAlerts = alerts.filter((a: MPSAlert) => !a.IsShipped);
  
  // Count total toners delivered
  const totalTonersDelivered = deliveriesToInstall.reduce(
    (sum, a) => sum + (a.ShippedSupplyQuantity || 1), 0
  );
  
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Trigger full sync which updates cache and creates readings
      await triggerSyncMutation.mutateAsync();
      await Promise.all([refetchDevices(), refetchAlerts()]);
    } catch {
      toast.error("Errore nell'aggiornamento");
    } finally {
      setIsRefreshing(false);
    }
  };
  
  const handleSyncReadings = () => {
    syncMutation.mutate({ 
      machineId, 
      mpsDeviceId,
      counterMono: device?.CounterMono,
      counterColor: device?.CounterColor
    });
  };
  
  const isLoading = devicesLoading && cacheLoading;
  
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }
  
  if (!device && !cachedDevice) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-6 text-center text-muted-foreground">
          <WifiOff className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>Dispositivo MPS non trovato</p>
          <p className="text-sm">ID: {mpsDeviceId}</p>
        </CardContent>
      </Card>
    );
  }
  
  const isOnline = device ? !device.IsOffline : !cachedDevice?.is_offline;
  const lastUpdate = device?.LastUpdate ? new Date(device.LastUpdate) : 
    cachedDevice?.last_update ? new Date(cachedDevice.last_update) : null;
  const cachedAt = cachedDevice?.cached_at ? new Date(cachedDevice.cached_at) : null;
  
  // MPS Monitor ColorType mapping: 2=Black, 3=Cyan, 4=Magenta, 5=Yellow
  const colorTypeMap: Record<string, string> = {
    "2": "Black",
    "3": "Cyan", 
    "4": "Magenta",
    "5": "Yellow"
  };
  
  // Helper to find exhaustion date for a color from alerts
  const getExhaustionDateForColor = (colorType: string): string | null => {
    const colorCode = Object.entries(colorTypeMap).find(([_, name]) => 
      name.toLowerCase() === colorType.toLowerCase()
    )?.[0];
    
    const alert = alerts.find((a: MPSAlert) => 
      a.ColorType === colorCode || a.ColorType?.toLowerCase() === colorType.toLowerCase()
    );
    return alert?.ForecastExhaustionExpectedDate || alert?.ExhaustedExpiration || null;
  };
  
  // Get model name and monthly volumes for metrics calculation
  const deviceModel = device?.Product?.Model || cachedDevice?.product_model || "";
  const monthlyMono = device?.MonthlyMonoVolume ?? cachedDevice?.monthly_mono_volume ?? 0;
  const monthlyColor = device?.MonthlyColorVolume ?? cachedDevice?.monthly_color_volume ?? 0;
  
  // Build toner levels array with exhaustion dates and monthly volumes - use device or cache
  const tonerLevels = [
    { name: "Nero", color: "Black", level: device?.BlackToner ?? cachedDevice?.toner_black, exhaustionDate: getExhaustionDateForColor("Black"), monthlyVolume: monthlyMono },
    { name: "Ciano", color: "Cyan", level: device?.CyanToner ?? cachedDevice?.toner_cyan, exhaustionDate: getExhaustionDateForColor("Cyan"), monthlyVolume: monthlyColor },
    { name: "Magenta", color: "Magenta", level: device?.MagentaToner ?? cachedDevice?.toner_magenta, exhaustionDate: getExhaustionDateForColor("Magenta"), monthlyVolume: monthlyColor },
    { name: "Giallo", color: "Yellow", level: device?.YellowToner ?? cachedDevice?.toner_yellow, exhaustionDate: getExhaustionDateForColor("Yellow"), monthlyVolume: monthlyColor },
  ].filter(t => t.level !== undefined && t.level !== null);
  
  return (
    <div className="space-y-4">
      {/* Status Card - Overview */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base md:text-lg">
              <Activity className="h-4 w-4" /> MPS Monitor Live
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge 
                variant={isOnline ? "default" : "destructive"} 
                className={cn("gap-1", isOnline && "bg-green-500 hover:bg-green-600")}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {isOnline ? "Online" : "Offline"}
              </Badge>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={handleRefresh}
                disabled={isRefreshing}
              >
                <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
              </Button>
            </div>
          </div>
          {lastUpdate && (
            <CardDescription className="flex items-center gap-1 text-xs">
              <Clock className="h-3 w-3" />
              Ultima comunicazione: {formatDistanceToNow(lastUpdate, { addSuffix: true, locale: it })}
              <span className="text-muted-foreground/60">
                ({format(lastUpdate, "dd/MM/yyyy HH:mm", { locale: it })})
              </span>
            </CardDescription>
          )}
          {cachedAt && (
            <CardDescription className="flex items-center gap-1 text-xs text-muted-foreground/60">
              Cache aggiornata: {formatDistanceToNow(cachedAt, { addSuffix: true, locale: it })}
            </CardDescription>
          )}
          {(device?.InstallationDate || cachedDevice?.installation_date) && (
            <CardDescription className="flex items-center gap-1 text-xs mt-1">
              <Calendar className="h-3 w-3" />
              Installazione MPS: {format(new Date(device?.InstallationDate || cachedDevice?.installation_date!), "dd/MM/yyyy", { locale: it })}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Toner Levels - Enhanced */}
          {tonerLevels.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-4 flex items-center gap-2">
                <Droplets className="h-4 w-4" /> Livelli Toner
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {tonerLevels.map((toner) => (
                  <TonerLevelCard 
                    key={toner.color}
                    name={toner.name}
                    colorType={toner.color}
                    level={toner.level!}
                    exhaustionDate={toner.exhaustionDate}
                    monthlyVolume={toner.monthlyVolume}
                    modelName={deviceModel}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Maintenance Kits Section */}
          {device && (device.MaintenanceKitBlack !== undefined || 
            device.MaintenanceKitColor !== undefined ||
            device.DrumBlack !== undefined ||
            device.DrumCyan !== undefined ||
            device.DrumMagenta !== undefined ||
            device.DrumYellow !== undefined ||
            device.FuserUnit !== undefined ||
            device.TransferBelt !== undefined ||
            device.TransferRoller !== undefined ||
            device.WasteToner !== undefined) && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-medium mb-4 flex items-center gap-2">
                  <Wrench className="h-4 w-4" /> Maintenance Kit
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {device.MaintenanceKitBlack !== undefined && (
                    <MaintenanceKitCard name="MK B/N" level={device.MaintenanceKitBlack} />
                  )}
                  {device.MaintenanceKitColor !== undefined && (
                    <MaintenanceKitCard name="MK Colore" level={device.MaintenanceKitColor} />
                  )}
                  {device.DrumBlack !== undefined && (
                    <MaintenanceKitCard name="Drum Nero" level={device.DrumBlack} />
                  )}
                  {device.DrumCyan !== undefined && (
                    <MaintenanceKitCard name="Drum Ciano" level={device.DrumCyan} colorType="Cyan" />
                  )}
                  {device.DrumMagenta !== undefined && (
                    <MaintenanceKitCard name="Drum Magenta" level={device.DrumMagenta} colorType="Magenta" />
                  )}
                  {device.DrumYellow !== undefined && (
                    <MaintenanceKitCard name="Drum Giallo" level={device.DrumYellow} colorType="Yellow" />
                  )}
                  {device.FuserUnit !== undefined && (
                    <MaintenanceKitCard name="Fusore" level={device.FuserUnit} />
                  )}
                  {device.TransferBelt !== undefined && (
                    <MaintenanceKitCard name="Transfer Belt" level={device.TransferBelt} />
                  )}
                  {device.TransferRoller !== undefined && (
                    <MaintenanceKitCard name="Transfer Roller" level={device.TransferRoller} />
                  )}
                  {device.WasteToner !== undefined && (
                    <MaintenanceKitCard name="Vaschetta Toner" level={device.WasteToner} />
                  )}
                </div>
              </div>
            </>
          )}
          
          {/* Counters from MPS */}
          <Separator />
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                Contatori MPS
              </h4>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncReadings}
                disabled={syncMutation.isPending}
                className="gap-1 text-xs"
              >
                {syncMutation.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Download className="h-3 w-3" />
                )}
                Sincronizza Lettura
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-3 bg-muted/50 rounded-lg">
                <div className="text-2xl font-bold font-mono">
                  {(device.CounterMono || 0).toLocaleString()}
                </div>
                <div className="text-xs text-muted-foreground">B/N</div>
              </div>
              <div className="text-center p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                <div className="text-2xl font-bold font-mono text-blue-600">
                  {(device.CounterColor || 0).toLocaleString()}
                </div>
                <div className="text-xs text-blue-600">Colore</div>
              </div>
            </div>
            
            {/* Monthly volumes if available */}
            {(device.MonthlyMonoVolume != null || device.MonthlyColorVolume != null) && (
              <div className="mt-3 p-3 rounded-lg border border-primary/20 bg-primary/5">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">Volume Mensile MPS</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-center">
                  {device.MonthlyMonoVolume != null && (
                    <div>
                      <span className="font-mono font-bold">{device.MonthlyMonoVolume.toLocaleString()}</span>
                      <span className="text-xs text-muted-foreground ml-1">B/N/mese</span>
                    </div>
                  )}
                  {device.MonthlyColorVolume != null && (
                    <div>
                      <span className="font-mono font-bold text-blue-600">{device.MonthlyColorVolume.toLocaleString()}</span>
                      <span className="text-xs text-blue-600 ml-1">Colore/mese</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Network Info */}
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <Network className="h-4 w-4" /> Configurazione Rete
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
              <div className="flex justify-between p-2 bg-muted/30 rounded">
                <span className="text-muted-foreground">IP Address</span>
                <span className="font-mono">{device.IPAddress || "N/D"}</span>
              </div>
              <div className="flex justify-between p-2 bg-muted/30 rounded">
                <span className="text-muted-foreground">Gateway</span>
                <span className="font-mono">{device.Gateway || "N/D"}</span>
              </div>
              <div className="flex justify-between p-2 bg-muted/30 rounded">
                <span className="text-muted-foreground">Subnet Mask</span>
                <span className="font-mono">{device.SubnetMask || "N/D"}</span>
              </div>
              {device.MACAddress && (
                <div className="flex justify-between p-2 bg-muted/30 rounded">
                  <span className="text-muted-foreground">MAC Address</span>
                  <span className="font-mono text-xs">{device.MACAddress}</span>
                </div>
              )}
              {device.HostName && (
                <div className="flex justify-between p-2 bg-muted/30 rounded">
                  <span className="text-muted-foreground">Hostname</span>
                  <span className="font-mono">{device.HostName}</span>
                </div>
              )}
            </div>
          </div>

          {/* Device Status / Error Messages */}
          <Separator />
          <div>
            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" /> Stato Dispositivo
            </h4>
            <div className="space-y-2">
              {/* Panel Message */}
              <div className="p-3 bg-muted/30 rounded-lg">
                <span className="text-xs text-muted-foreground block mb-1">Messaggio Pannello</span>
                <span className="font-medium">
                  {translateMPSMessage(device.PanelMessage) || translateMPSMessage(device.DeviceStatusDescription) || "Nessun messaggio"}
                </span>
              </div>
              
              {/* Last Error */}
              {device.LastErrorMessage && (
                <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                  <span className="text-xs text-destructive block mb-1">Ultimo Errore</span>
                  <span className="font-medium text-destructive">{translateMPSMessage(device.LastErrorMessage)}</span>
                </div>
              )}
              
              {/* No errors */}
              {!device.LastErrorMessage && !device.DeviceStatusDescription && (
                <div className="flex items-center gap-2 text-sm text-green-600 py-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Nessun errore rilevato
                </div>
              )}
            </div>
          </div>
          
          {/* Deliveries to Install */}
          {deliveriesToInstall.length > 0 && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-medium mb-3 flex items-center gap-2 text-orange-600">
                  <Truck className="h-4 w-4" /> Consegne da Installare
                  <Badge variant="outline" className="text-orange-600">
                    {totalTonersDelivered} toner
                  </Badge>
                </h4>
                <div className="space-y-2">
                  {deliveriesToInstall.map((alert: MPSAlert) => {
                    const colorClasses = getTonerColorClass(alert.ColorType || "");
                    return (
                      <div 
                        key={alert.Id} 
                        className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg text-sm border border-orange-200 dark:border-orange-900"
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("w-3 h-6 rounded-sm", colorClasses.bg)} />
                          <div>
                            <span className="font-medium">{alert.SupplyTypeDescription || alert.ColorType}</span>
                            {alert.ShippedSupplyQuantity && alert.ShippedSupplyQuantity > 1 && (
                              <Badge variant="secondary" className="ml-2 text-xs">
                                x{alert.ShippedSupplyQuantity}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-muted-foreground">
                            DDT: {alert.ShippedSupplyDocumentNumber}
                          </div>
                          {alert.ShippedSupplyCreation && (
                            <div className="text-xs text-muted-foreground">
                              {format(new Date(alert.ShippedSupplyCreation), "dd/MM/yyyy")}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          
          {/* Low Supply Alerts */}
          {lowSupplyAlerts.length > 0 && (
            <>
              <Separator />
              <div>
                <h4 className="text-sm font-medium mb-3 flex items-center gap-2 text-destructive">
                  <AlertTriangle className="h-4 w-4" /> Scorte Basse ({lowSupplyAlerts.length})
                </h4>
                <div className="space-y-2">
                  {lowSupplyAlerts.map((alert: MPSAlert) => {
                    const colorClasses = getTonerColorClass(alert.ColorType || "");
                    const status = getLevelStatus(alert.ActualResidualPercentage || 0);
                    return (
                      <div 
                        key={alert.Id} 
                        className={cn(
                          "flex items-center justify-between p-3 rounded-lg text-sm border",
                          status.bgColor,
                          "border-current/20"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("w-3 h-6 rounded-sm", colorClasses.bg)} />
                          <span className="font-medium">{alert.SupplyTypeDescription || alert.ColorType}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={cn("font-mono font-bold text-lg", status.color)}>
                            {alert.ActualResidualPercentage}%
                          </span>
                          {alert.ForecastExhaustionExpectedDate && (
                            <div className="text-right">
                              <div className="text-xs text-muted-foreground">Esaurimento</div>
                              <div className="text-xs font-medium">
                                {format(new Date(alert.ForecastExhaustionExpectedDate), "dd/MM")}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          
          {/* No alerts */}
          {alerts.length === 0 && !alertsLoading && (
            <div className="flex items-center gap-2 text-sm text-green-600 py-2">
              <CheckCircle2 className="h-4 w-4" />
              Nessun alert attivo - Scorte OK
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
