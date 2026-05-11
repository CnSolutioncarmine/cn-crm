import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Droplets, Trash2, FileText, Wifi, WifiOff, 
  AlertTriangle, Clock, Activity, Cpu
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { MPSDeviceCache } from "@/hooks/useMPSCache";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";

interface TicketMPSLogEntryProps {
  mpsData: MPSDeviceCache;
  compact?: boolean;
}

function getTonerColor(color: string): string {
  switch (color.toLowerCase()) {
    case 'black': return 'bg-gray-900';
    case 'cyan': return 'bg-cyan-500';
    case 'magenta': return 'bg-pink-500';
    case 'yellow': return 'bg-yellow-400';
    default: return 'bg-gray-500';
  }
}

function getLevelColor(level: number | null): string {
  if (level === null) return 'text-muted-foreground';
  if (level <= 10) return 'text-destructive';
  if (level <= 25) return 'text-orange-500';
  if (level <= 50) return 'text-yellow-600';
  return 'text-green-600';
}

function getLevelBg(level: number | null): string {
  if (level === null) return 'bg-muted';
  if (level <= 10) return 'bg-destructive/10';
  if (level <= 25) return 'bg-orange-500/10';
  if (level <= 50) return 'bg-yellow-500/10';
  return 'bg-green-500/10';
}

export function TicketMPSLogEntry({ mpsData, compact = false }: TicketMPSLogEntryProps) {
  const toners = [
    { color: 'Black', level: mpsData.toner_black },
    { color: 'Cyan', level: mpsData.toner_cyan },
    { color: 'Magenta', level: mpsData.toner_magenta },
    { color: 'Yellow', level: mpsData.toner_yellow },
  ].filter(t => t.level !== null);

  const hasLowToner = toners.some(t => (t.level ?? 100) <= 15);
  const hasHighWaste = (mpsData.waste_toner ?? 0) >= 80;
  const isOffline = mpsData.is_offline;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {/* Status */}
        <Badge variant={isOffline ? "destructive" : "secondary"} className="gap-1">
          {isOffline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
          {isOffline ? 'Offline' : 'Online'}
        </Badge>

        {/* Toner Summary */}
        {toners.length > 0 && (
          <div className="flex items-center gap-1">
            <Droplets className="h-3 w-3 text-muted-foreground" />
            {toners.map(t => (
              <div 
                key={t.color} 
                className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded ${getLevelBg(t.level)}`}
              >
                <div className={`w-2 h-2 rounded-full ${getTonerColor(t.color)}`} />
                <span className={`font-medium ${getLevelColor(t.level)}`}>
                  {t.level}%
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Counters */}
        {(mpsData.counter_mono || mpsData.counter_color) && (
          <div className="flex items-center gap-1 text-muted-foreground">
            <FileText className="h-3 w-3" />
            {mpsData.counter_mono && <span>B/N: {mpsData.counter_mono.toLocaleString()}</span>}
            {mpsData.counter_color && <span>Col: {mpsData.counter_color.toLocaleString()}</span>}
          </div>
        )}

        {/* Alerts */}
        {(hasLowToner || hasHighWaste) && (
          <Badge variant="destructive" className="gap-1">
            <AlertTriangle className="h-3 w-3" />
            {hasLowToner && hasHighWaste ? 'Toner + Waste' : hasLowToner ? 'Toner basso' : 'Waste pieno'}
          </Badge>
        )}
      </div>
    );
  }

  return (
    <div className="border rounded-lg p-3 bg-gradient-to-br from-primary/5 to-transparent space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 gap-1">
            <Activity className="h-3 w-3" />
            Dati MPS
          </Badge>
          {mpsData.serial_number && (
            <span className="text-xs text-muted-foreground">
              S/N: {mpsData.serial_number}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isOffline ? "destructive" : "secondary"} className="gap-1">
            {isOffline ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
            {isOffline ? 'Offline' : 'Online'}
          </Badge>
          {mpsData.cached_at && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {format(new Date(mpsData.cached_at), "dd/MM HH:mm", { locale: it })}
            </span>
          )}
        </div>
      </div>

      {/* Device Info */}
      {(mpsData.product_brand || mpsData.product_model) && (
        <div className="flex items-center gap-2 text-xs">
          <Cpu className="h-3 w-3 text-muted-foreground" />
          <span>
            {[mpsData.product_brand, mpsData.product_model].filter(Boolean).join(' ')}
          </span>
          {mpsData.device_status && (
            <Badge variant="outline" className="text-[10px]">
              {translateMPSMessage(mpsData.device_status_description) || translateMPSMessage(mpsData.device_status)}
            </Badge>
          )}
        </div>
      )}

      {/* Panel Message / Error */}
      {(mpsData.panel_message || mpsData.last_error_message) && (
        <div className="text-xs bg-muted/50 rounded p-2">
          {mpsData.panel_message && (
            <p className="text-muted-foreground">📟 {translateMPSMessage(mpsData.panel_message)}</p>
          )}
          {mpsData.last_error_message && (
            <p className="text-destructive flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              {translateMPSMessage(mpsData.last_error_message)}
            </p>
          )}
        </div>
      )}

      {/* Toner Levels */}
      {toners.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Droplets className="h-3 w-3" />
            Livelli Toner
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {toners.map((toner) => (
              <div key={toner.color} className="bg-background/60 rounded-lg p-2 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${getTonerColor(toner.color)}`} />
                    <span className="text-xs font-medium">{toner.color}</span>
                  </div>
                  <span className={`text-xs font-bold ${getLevelColor(toner.level)}`}>
                    {toner.level}%
                  </span>
                </div>
                <Progress value={toner.level ?? 0} className="h-1.5" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Waste Toner */}
      {mpsData.waste_toner !== null && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Trash2 className="h-3 w-3" />
            Vaschetta Recupero
          </div>
          <div className="bg-background/60 rounded-lg p-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs">Capacità residua</span>
              <span className={`text-xs font-bold ${
                mpsData.waste_toner <= 10 ? 'text-destructive' : 
                mpsData.waste_toner <= 25 ? 'text-orange-500' : 'text-green-600'
              }`}>
                {mpsData.waste_toner}%
              </span>
            </div>
            <Progress value={mpsData.waste_toner} className="h-1.5" />
          </div>
        </div>
      )}

      {/* Counters */}
      {(mpsData.counter_mono || mpsData.counter_color) && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <FileText className="h-3 w-3" />
            Contatori
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(mpsData.counter_mono !== null && mpsData.counter_color !== null) && (
              <div className="bg-background/60 rounded-lg p-2 text-center">
                <p className="text-[10px] text-muted-foreground">Totale</p>
                <p className="text-sm font-bold">
                  {((mpsData.counter_mono || 0) + (mpsData.counter_color || 0)).toLocaleString()}
                </p>
              </div>
            )}
            {mpsData.counter_mono !== null && (
              <div className="bg-background/60 rounded-lg p-2 text-center">
                <p className="text-[10px] text-muted-foreground">B/N</p>
                <p className="text-sm font-bold">{mpsData.counter_mono.toLocaleString()}</p>
              </div>
            )}
            {mpsData.counter_color !== null && (
              <div className="bg-background/60 rounded-lg p-2 text-center">
                <p className="text-[10px] text-muted-foreground">Colore</p>
                <p className="text-sm font-bold">{mpsData.counter_color.toLocaleString()}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Monthly Volume */}
      {(mpsData.monthly_mono_volume || mpsData.monthly_color_volume) && (
        <div className="text-xs text-muted-foreground border-t pt-2">
          Volume mensile: 
          {mpsData.monthly_mono_volume && ` B/N ${mpsData.monthly_mono_volume.toLocaleString()}`}
          {mpsData.monthly_color_volume && ` Colore ${mpsData.monthly_color_volume.toLocaleString()}`}
        </div>
      )}
    </div>
  );
}
