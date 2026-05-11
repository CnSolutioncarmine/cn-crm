import { useState, useEffect } from "react";
import { 
  WifiOff, 
  Wifi, 
  RefreshCw, 
  ChevronUp,
  ChevronDown,
  Cloud,
  CloudOff,
  Download,
  Image as ImageIcon,
  Check
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface OfflineBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  syncProgress: number;
  onSync: () => void;
  onPreCacheTomorrow?: () => void;
  isPreCaching?: boolean;
  preCacheProgress?: number;
}

export function OfflineBanner({
  isOnline,
  pendingCount,
  isSyncing,
  syncProgress,
  onSync,
  onPreCacheTomorrow,
  isPreCaching = false,
  preCacheProgress = 0,
}: OfflineBannerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [justCameOnline, setJustCameOnline] = useState(false);

  // Show animation when coming back online
  useEffect(() => {
    if (isOnline && pendingCount > 0) {
      setJustCameOnline(true);
      const timeout = setTimeout(() => setJustCameOnline(false), 3000);
      return () => clearTimeout(timeout);
    }
  }, [isOnline, pendingCount]);

  // Always show if offline or has pending actions
  const shouldShow = !isOnline || pendingCount > 0 || isPreCaching;

  if (!shouldShow && !isExpanded) {
    return null;
  }

  return (
    <div 
      className={cn(
        "sticky top-0 z-50 transition-all duration-300",
        !isOnline ? "bg-destructive" : pendingCount > 0 ? "bg-amber-500" : "bg-primary"
      )}
    >
      {/* Main banner */}
      <div 
        className="flex items-center justify-between px-4 py-2 cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          {!isOnline ? (
            <CloudOff className="h-4 w-4 text-white" />
          ) : pendingCount > 0 ? (
            <Cloud className={cn("h-4 w-4 text-white", justCameOnline && "animate-bounce")} />
          ) : (
            <Wifi className="h-4 w-4 text-white" />
          )}
          
          <span className="text-sm font-medium text-white">
            {!isOnline ? (
              "Modalità offline attiva"
            ) : pendingCount > 0 ? (
              `${pendingCount} modifiche da sincronizzare`
            ) : isPreCaching ? (
              "Pre-caricamento in corso..."
            ) : (
              "Connesso"
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isOnline && pendingCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-white hover:bg-white/20"
              onClick={(e) => {
                e.stopPropagation();
                onSync();
              }}
              disabled={isSyncing}
            >
              <RefreshCw className={cn("h-3.5 w-3.5 mr-1", isSyncing && "animate-spin")} />
              Sincronizza
            </Button>
          )}
          
          {pendingCount > 0 && (
            <Badge variant="secondary" className="bg-white/20 text-white border-0">
              {pendingCount}
            </Badge>
          )}
          
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-white/70" />
          ) : (
            <ChevronDown className="h-4 w-4 text-white/70" />
          )}
        </div>
      </div>

      {/* Progress bar for syncing */}
      {(isSyncing || isPreCaching) && (
        <Progress 
          value={isSyncing ? syncProgress : preCacheProgress} 
          className="h-1 bg-white/20 rounded-none" 
        />
      )}

      {/* Expanded details */}
      {isExpanded && (
        <div className="px-4 pb-3 space-y-3 bg-black/10">
          {/* Status message */}
          <p className="text-xs text-white/80">
            {!isOnline ? (
              "Le tue modifiche vengono salvate localmente e sincronizzate quando tornerai online."
            ) : pendingCount > 0 ? (
              "Hai modifiche in attesa. Tocca 'Sincronizza' per inviarle al server."
            ) : (
              "Tutte le modifiche sono sincronizzate."
            )}
          </p>

          {/* Pre-cache tomorrow's tickets */}
          {isOnline && onPreCacheTomorrow && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full h-8 text-white bg-white/10 hover:bg-white/20 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onPreCacheTomorrow();
              }}
              disabled={isPreCaching}
            >
              {isPreCaching ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 mr-2 animate-spin" />
                  Scaricando ticket di domani...
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5 mr-2" />
                  Pre-carica ticket di domani
                </>
              )}
            </Button>
          )}

          {/* Features list */}
          <div className="grid grid-cols-2 gap-2 text-xs text-white/70">
            <div className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-white/50" />
              <span>Avvio/fine intervento</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Check className="h-3 w-3 text-white/50" />
              <span>Note e materiali</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ImageIcon className="h-3 w-3 text-white/50" />
              <span>Foto compresse</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RefreshCw className="h-3 w-3 text-white/50" />
              <span>Sync automatico</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
