import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Radio, Loader2 } from "lucide-react";
import { useMPSDeviceCache } from "@/hooks/useMPSCache";
import { useMPSDeviceCacheBySerial } from "@/hooks/useMPSCacheBySerial";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface MPSQuickDashboardProps {
  mpsDeviceId?: string;
  serialNumber?: string;
  mpsLastSync?: string | null;
}

function TonerBar({ label, level, color }: { label: string; level: number | null; color: string }) {
  if (level == null) return null;
  const isLow = level <= 10;
  const isCritical = level <= 5;
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground w-6 shrink-0">{label}</span>
      <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all", color, isCritical && "animate-pulse")}
          style={{ width: `${Math.max(level, 2)}%` }}
        />
      </div>
      <span className={cn(
        "text-xs font-mono w-8 text-right",
        isCritical ? "text-destructive font-bold" : isLow ? "text-orange-500" : "text-foreground"
      )}>
        {level}%
      </span>
    </div>
  );
}

function SupplyRow({ label, level }: { label: string; level: number | null }) {
  if (level == null) return null;
  const isLow = level <= 15;
  return (
    <div className="flex justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-mono", isLow ? "text-orange-500 font-bold" : "text-foreground")}>{level}%</span>
    </div>
  );
}

export function MPSQuickDashboard({ mpsDeviceId, serialNumber, mpsLastSync }: MPSQuickDashboardProps) {
  const { data: cacheById, isLoading: loadingById } = useMPSDeviceCache(mpsDeviceId || null);
  const { data: cacheBySerial, isLoading: loadingBySerial } = useMPSDeviceCacheBySerial(!mpsDeviceId ? (serialNumber || null) : null);
  
  const cache = cacheById || cacheBySerial;
  const isLoading = mpsDeviceId ? loadingById : loadingBySerial;

  if (isLoading) {
    return (
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="py-6 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Caricamento dati MPS...</span>
        </CardContent>
      </Card>
    );
  }

  const isOffline = cache?.is_offline;
  const hasTonerData = cache && (cache.toner_black != null || cache.toner_cyan != null);
  const hasCounters = cache && (cache.counter_mono != null || cache.counter_color != null);
  const hasAdvancedSupplies = cache && (
    cache.waste_toner != null || cache.drum_black != null || 
    cache.fuser_unit != null || cache.transfer_belt != null
  );

  return (
    <Card className="border-primary/20 bg-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-primary" /> Monitoraggio MPS
          </span>
          <Badge variant={isOffline ? "destructive" : "default"} className="gap-1">
            <span className={cn(
              "h-2 w-2 rounded-full",
              isOffline ? "bg-red-400" : "bg-green-400 animate-pulse"
            )} />
            {isOffline ? "Offline" : cache?.device_status || "Collegato"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Toner Levels */}
        {hasTonerData && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Toner</span>
            <TonerBar label="BK" level={cache.toner_black} color="bg-gray-800 dark:bg-gray-300" />
            <TonerBar label="C" level={cache.toner_cyan} color="bg-cyan-500" />
            <TonerBar label="M" level={cache.toner_magenta} color="bg-pink-500" />
            <TonerBar label="Y" level={cache.toner_yellow} color="bg-yellow-400" />
          </div>
        )}

        {/* Live Counters */}
        {hasCounters && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {cache.counter_mono != null && (
              <div className="bg-background/60 rounded-md px-3 py-2 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">Mono</div>
                <div className="font-mono font-bold text-sm">{cache.counter_mono.toLocaleString()}</div>
              </div>
            )}
            {cache.counter_color != null && cache.counter_color > 0 && (
              <div className="bg-background/60 rounded-md px-3 py-2 text-center">
                <div className="text-[10px] text-muted-foreground uppercase">Colore</div>
                <div className="font-mono font-bold text-sm">{cache.counter_color.toLocaleString()}</div>
              </div>
            )}
          </div>
        )}

        {/* Advanced Supplies */}
        {hasAdvancedSupplies && (
          <div className="space-y-1 pt-1 border-t">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Supply</span>
            <SupplyRow label="Waste Toner" level={cache.waste_toner} />
            <SupplyRow label="Drum BK" level={cache.drum_black} />
            <SupplyRow label="Drum C" level={cache.drum_cyan} />
            <SupplyRow label="Drum M" level={cache.drum_magenta} />
            <SupplyRow label="Drum Y" level={cache.drum_yellow} />
            <SupplyRow label="Fusore" level={cache.fuser_unit} />
            <SupplyRow label="Cinghia" level={cache.transfer_belt} />
          </div>
        )}

        {/* Panel Message */}
        {cache?.panel_message && cache.panel_message !== "Risparmio" && (
          <div className="text-xs bg-background/60 rounded px-2 py-1.5 border">
            <span className="text-muted-foreground">Pannello: </span>
            <span className="font-medium">{cache.panel_message}</span>
          </div>
        )}

        {/* Last sync */}
        {(mpsLastSync || cache?.cached_at) && (
          <div className="flex justify-between text-[10px] text-muted-foreground pt-1 border-t">
            <span>Ultima sync</span>
            <span>{format(new Date(cache?.cached_at || mpsLastSync!), "dd/MM/yyyy HH:mm")}</span>
          </div>
        )}

        {!hasTonerData && !hasCounters && (
          <p className="text-xs text-muted-foreground pt-1 border-t">
            Dati dettagliati disponibili nel tab MPS Monitor
          </p>
        )}
      </CardContent>
    </Card>
  );
}
