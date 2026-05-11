import { WifiOff, CloudOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { useOfflineStatus, useOfflineQueue } from "@/hooks/useOfflineStatus";
import { Badge } from "@/components/ui/badge";

interface OfflineIndicatorProps {
  className?: string;
}

export function OfflineIndicator({ className }: OfflineIndicatorProps) {
  const { isOffline } = useOfflineStatus();
  const { queueLength } = useOfflineQueue();

  if (!isOffline) return null;

  return (
    <div
      className={cn(
        "fixed bottom-4 left-1/2 -translate-x-1/2 z-50",
        "bg-amber-500 text-white px-4 py-2 rounded-full shadow-lg",
        "flex items-center gap-2 animate-in slide-in-from-bottom-4",
        className
      )}
    >
      <WifiOff className="h-4 w-4" />
      <span className="text-sm font-medium">Modalità Offline</span>
      {queueLength > 0 && (
        <Badge variant="secondary" className="bg-white/20 text-white">
          {queueLength} in coda
        </Badge>
      )}
    </div>
  );
}

export function OfflineBanner() {
  const { isOffline } = useOfflineStatus();
  const { queueLength } = useOfflineQueue();

  if (!isOffline) return null;

  return (
    <div className="bg-amber-500 text-white text-center py-2 px-4 text-sm flex items-center justify-center gap-2">
      <CloudOff className="h-4 w-4" />
      <span>
        Sei offline. Le modifiche verranno sincronizzate quando tornerai online.
        {queueLength > 0 && ` (${queueLength} operazioni in attesa)`}
      </span>
    </div>
  );
}
