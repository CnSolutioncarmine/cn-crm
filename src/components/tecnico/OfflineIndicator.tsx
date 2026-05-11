import { WifiOff, RefreshCw, Cloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { cn } from "@/lib/utils";

export const OfflineIndicator = () => {
  const { isOnline, isSyncing, pendingCount, syncPendingActions } = useOfflineSync();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className={cn(
      "fixed top-0 left-0 right-0 z-50 px-4 py-2 flex items-center justify-between",
      isOnline ? "bg-amber-500" : "bg-destructive"
    )}>
      <div className="flex items-center gap-2 text-white">
        {isOnline ? (
          <Cloud className="h-4 w-4" />
        ) : (
          <WifiOff className="h-4 w-4" />
        )}
        <span className="text-sm font-medium">
          {isOnline 
            ? `${pendingCount} modifiche da sincronizzare`
            : "Modalità offline"
          }
        </span>
      </div>
      
      {isOnline && pendingCount > 0 && (
        <Button 
          size="sm" 
          variant="ghost"
          className="text-white hover:bg-white/20"
          onClick={syncPendingActions}
          disabled={isSyncing}
        >
          <RefreshCw className={cn("h-4 w-4 mr-1", isSyncing && "animate-spin")} />
          Sincronizza
        </Button>
      )}
      
      {!isOnline && pendingCount > 0 && (
        <Badge variant="outline" className="bg-white/20 text-white border-white/30">
          {pendingCount} in attesa
        </Badge>
      )}
    </div>
  );
};
