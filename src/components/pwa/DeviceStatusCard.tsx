import { useEffect, useState } from 'react';
import { 
  Cpu, 
  HardDrive, 
  Wifi, 
  WifiOff, 
  Battery, 
  BatteryLow, 
  BatteryCharging,
  Smartphone,
  Zap,
  AlertTriangle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useAdvancedPWA } from '@/hooks/useAdvancedPWA';
import { usePWA } from '@/hooks/usePWA';

interface DeviceStatusCardProps {
  className?: string;
  compact?: boolean;
}

export function DeviceStatusCard({ className = '', compact = false }: DeviceStatusCardProps) {
  const { deviceInfo, getStorageEstimate, persistentStorageGranted, refreshDeviceInfo } = useAdvancedPWA();
  const { isOnline } = usePWA();
  const [storageInfo, setStorageInfo] = useState<{ usage: number; quota: number; usagePercent: number } | null>(null);

  useEffect(() => {
    const fetchStorage = async () => {
      const estimate = await getStorageEstimate();
      if (estimate) {
        setStorageInfo(estimate);
      }
    };
    fetchStorage();

    // Refresh device info periodically
    const interval = setInterval(() => {
      refreshDeviceInfo();
      fetchStorage();
    }, 30000);

    return () => clearInterval(interval);
  }, [getStorageEstimate, refreshDeviceInfo]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getBatteryIcon = () => {
    if (deviceInfo.battery.charging) return <BatteryCharging className="h-4 w-4 text-green-500" />;
    if (deviceInfo.battery.level !== null && deviceInfo.battery.level < 0.2) {
      return <BatteryLow className="h-4 w-4 text-red-500" />;
    }
    return <Battery className="h-4 w-4 text-muted-foreground" />;
  };

  const getConnectionBadge = () => {
    if (!isOnline) {
      return <Badge variant="destructive" className="gap-1"><WifiOff className="h-3 w-3" /> Offline</Badge>;
    }
    
    const effectiveType = deviceInfo.connection.effectiveType;
    if (effectiveType === '4g') {
      return <Badge variant="default" className="gap-1 bg-green-500"><Wifi className="h-3 w-3" /> 4G</Badge>;
    } else if (effectiveType === '3g') {
      return <Badge variant="secondary" className="gap-1"><Wifi className="h-3 w-3" /> 3G</Badge>;
    } else if (effectiveType === '2g' || effectiveType === 'slow-2g') {
      return <Badge variant="outline" className="gap-1 text-amber-600"><Wifi className="h-3 w-3" /> Lenta</Badge>;
    }
    return <Badge variant="default" className="gap-1"><Wifi className="h-3 w-3" /> Online</Badge>;
  };

  if (compact) {
    return (
      <div className={`flex items-center gap-4 p-3 bg-muted/50 rounded-lg ${className}`}>
        {getConnectionBadge()}
        
        {deviceInfo.battery.level !== null && (
          <div className="flex items-center gap-1 text-sm">
            {getBatteryIcon()}
            <span>{Math.round(deviceInfo.battery.level * 100)}%</span>
          </div>
        )}

        {deviceInfo.isLowEnd && (
          <Badge variant="outline" className="gap-1 text-amber-600">
            <Zap className="h-3 w-3" /> Risparmio attivo
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Smartphone className="h-5 w-5" />
          Stato Dispositivo
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Connection Status */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Connessione</span>
          {getConnectionBadge()}
        </div>

        {/* Battery */}
        {deviceInfo.battery.level !== null && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground flex items-center gap-2">
                {getBatteryIcon()} Batteria
              </span>
              <span className="text-sm font-medium">
                {Math.round(deviceInfo.battery.level * 100)}%
                {deviceInfo.battery.charging && ' (in carica)'}
              </span>
            </div>
            <Progress value={deviceInfo.battery.level * 100} className="h-2" />
          </div>
        )}

        {/* Storage */}
        {storageInfo && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground flex items-center gap-2">
                <HardDrive className="h-4 w-4" /> Storage
              </span>
              <span className="text-sm font-medium">
                {formatBytes(storageInfo.usage)} / {formatBytes(storageInfo.quota)}
              </span>
            </div>
            <Progress value={storageInfo.usagePercent} className="h-2" />
            {persistentStorageGranted && (
              <p className="text-xs text-green-600">✓ Storage persistente attivo</p>
            )}
          </div>
        )}

        {/* Device Specs */}
        <div className="grid grid-cols-2 gap-3 pt-2 border-t">
          {deviceInfo.memory && (
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{deviceInfo.memory} GB RAM</span>
            </div>
          )}
          {deviceInfo.cores && (
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{deviceInfo.cores} Core CPU</span>
            </div>
          )}
        </div>

        {/* Low-end device warning */}
        {deviceInfo.isLowEnd && (
          <div className="flex items-start gap-2 p-2 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
            <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
            <div className="text-xs text-amber-700 dark:text-amber-400">
              <p className="font-medium">Modalità risparmio risorse attiva</p>
              <p>Alcune funzionalità sono ottimizzate per questo dispositivo.</p>
            </div>
          </div>
        )}

        {/* Data Saver */}
        {deviceInfo.connection.saveData && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Zap className="h-4 w-4" />
            <span>Risparmio dati attivo</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
