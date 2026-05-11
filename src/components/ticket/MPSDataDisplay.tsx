import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Activity } from "lucide-react";
import { MPSMonitorInfo } from "./MPSMonitorInfo";
import { TicketMPSLogEntry } from "./TicketMPSLogEntry";
import { useMPSDeviceCacheBySerial } from "@/hooks/useMPSCacheBySerial";

interface MPSDataDisplayProps {
  mpsDeviceId?: string | null;
  serialNumber?: string | null;
  compact?: boolean;
}

/**
 * Component that displays MPS monitoring data.
 * First tries to use mpsDeviceId (direct API call), then falls back to serialNumber (cached data).
 */
export function MPSDataDisplay({ mpsDeviceId, serialNumber, compact = false }: MPSDataDisplayProps) {
  // Try to get data from cache by serial number
  const { data: cachedData, isLoading: cacheLoading } = useMPSDeviceCacheBySerial(
    !mpsDeviceId ? serialNumber : null // Only fetch by serial if no mpsDeviceId
  );

  // If we have mpsDeviceId, use the direct API component
  if (mpsDeviceId) {
    return <MPSMonitorInfo mpsDeviceId={mpsDeviceId} />;
  }

  // If we don't have mpsDeviceId but have serialNumber, try cached data
  if (serialNumber) {
    if (cacheLoading) {
      return (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="py-4 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Caricamento dati MPS...</span>
          </CardContent>
        </Card>
      );
    }

    if (cachedData) {
      return <TicketMPSLogEntry mpsData={cachedData} compact={compact} />;
    }

    // No cached data found
    return (
      <Card className="border-dashed border-muted-foreground/30">
        <CardContent className="py-3 text-center space-y-1">
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Activity className="h-4 w-4" />
            <span className="text-xs">MPS Monitor</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Nessun dato MPS trovato per S/N: <span className="font-mono">{serialNumber}</span>
          </p>
          <p className="text-[10px] text-muted-foreground">
            Verifica che il dispositivo sia sincronizzato
          </p>
        </CardContent>
      </Card>
    );
  }

  // No mpsDeviceId and no serialNumber
  return (
    <Card className="border-dashed border-muted-foreground/30">
      <CardContent className="py-3 text-center">
        <p className="text-xs text-muted-foreground">
          Macchina non collegata a MPS Monitor
        </p>
      </CardContent>
    </Card>
  );
}
