import { useState } from "react";
import { 
  WifiOff, 
  RefreshCw, 
  Cloud, 
  ChevronDown,
  Clock,
  Camera,
  FileText,
  Play,
  CheckCircle,
  Trash2,
  HardDrive
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

const actionTypeConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  start_intervention: { label: "Avvio intervento", icon: Play, color: "text-green-500" },
  end_intervention: { label: "Fine intervento", icon: CheckCircle, color: "text-blue-500" },
  update_notes: { label: "Aggiornamento note", icon: FileText, color: "text-yellow-500" },
  update_photos: { label: "Caricamento foto", icon: Camera, color: "text-purple-500" },
  add_material: { label: "Aggiunta materiale", icon: HardDrive, color: "text-orange-500" },
};

export function OfflineSyncPanel() {
  const { 
    isOnline, 
    isSyncing, 
    pendingActions, 
    pendingCount, 
    syncPendingActions,
    removePendingAction,
    getCacheStats
  } = useOfflineSync();
  
  const [isExpanded, setIsExpanded] = useState(false);
  const cacheStats = getCacheStats();

  // Calculate storage usage
  const calculateStorageUsage = () => {
    let totalSize = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('tecnico_')) {
        totalSize += (localStorage.getItem(key) || '').length * 2; // UTF-16 = 2 bytes per char
      }
    }
    return (totalSize / 1024).toFixed(1); // Convert to KB
  };

  const storageUsageKB = calculateStorageUsage();

  if (isOnline && pendingCount === 0 && !isExpanded) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="fixed bottom-20 right-4 z-40 bg-background/80 backdrop-blur-sm border shadow-lg"
        onClick={() => setIsExpanded(true)}
      >
        <Cloud className="h-4 w-4 mr-1 text-green-500" />
        <span className="text-xs">Online</span>
      </Button>
    );
  }

  return (
    <>
      {/* Floating indicator */}
      <div 
        className={cn(
          "fixed bottom-20 right-4 z-40 transition-all duration-300",
          isExpanded ? "w-80" : "w-auto"
        )}
      >
        {!isExpanded ? (
          <Button
            variant="default"
            size="sm"
            className={cn(
              "shadow-lg",
              isOnline ? "bg-amber-500 hover:bg-amber-600" : "bg-destructive hover:bg-destructive/90"
            )}
            onClick={() => setIsExpanded(true)}
          >
            {isOnline ? (
              <RefreshCw className={cn("h-4 w-4 mr-1", isSyncing && "animate-spin")} />
            ) : (
              <WifiOff className="h-4 w-4 mr-1" />
            )}
            <span className="text-xs">
              {isOnline ? `${pendingCount} da sincronizzare` : "Offline"}
            </span>
            {pendingCount > 0 && (
              <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                {pendingCount}
              </Badge>
            )}
          </Button>
        ) : (
          <Card className="shadow-xl border-2">
            <CardHeader className="pb-2 pt-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  {isOnline ? (
                    <Cloud className="h-4 w-4 text-green-500" />
                  ) : (
                    <WifiOff className="h-4 w-4 text-destructive" />
                  )}
                  {isOnline ? "Sincronizzazione" : "Modalità Offline"}
                </CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => setIsExpanded(false)}
                >
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-3 space-y-3">
              {/* Sync status */}
              {isSyncing && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Sincronizzazione...</span>
                    <RefreshCw className="h-3 w-3 animate-spin" />
                  </div>
                  <Progress value={33} className="h-1" />
                </div>
              )}

              {/* Pending actions list */}
              {pendingCount > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      Azioni in coda ({pendingCount})
                    </span>
                    {isOnline && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs"
                        onClick={syncPendingActions}
                        disabled={isSyncing}
                      >
                        <RefreshCw className={cn("h-3 w-3 mr-1", isSyncing && "animate-spin")} />
                        Sincronizza
                      </Button>
                    )}
                  </div>
                  
                  <ScrollArea className="h-32">
                    <div className="space-y-1.5">
                      {pendingActions.map((action) => {
                        const config = actionTypeConfig[action.type] || actionTypeConfig.update_notes;
                        const ActionIcon = config.icon;
                        
                        return (
                          <div 
                            key={action.id}
                            className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg text-xs"
                          >
                            <ActionIcon className={cn("h-3.5 w-3.5", config.color)} />
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{config.label}</p>
                              <p className="text-muted-foreground">
                                {formatDistanceToNow(action.timestamp, { addSuffix: true, locale: it })}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5 text-muted-foreground hover:text-destructive"
                              onClick={() => removePendingAction(action.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {/* Cache stats */}
              <div className="pt-2 border-t space-y-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Dati salvati offline
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2 p-2 bg-muted/50 rounded">
                    <FileText className="h-3.5 w-3.5 text-blue-500" />
                    <div>
                      <p className="font-medium">{cacheStats.tickets || 0}</p>
                      <p className="text-muted-foreground">Ticket</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-2 bg-muted/50 rounded">
                    <Clock className="h-3.5 w-3.5 text-green-500" />
                    <div>
                      <p className="font-medium">{cacheStats.sessions || 0}</p>
                      <p className="text-muted-foreground">Sessioni</p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Storage utilizzato</span>
                  <span>{storageUsageKB} KB</span>
                </div>
              </div>

              {/* Connection status */}
              <div className={cn(
                "flex items-center gap-2 p-2 rounded-lg text-xs",
                isOnline ? "bg-green-50 dark:bg-green-950/30" : "bg-red-50 dark:bg-red-950/30"
              )}>
                {isOnline ? (
                  <>
                    <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-green-700 dark:text-green-400">
                      Connesso - Le modifiche vengono sincronizzate
                    </span>
                  </>
                ) : (
                  <>
                    <div className="h-2 w-2 rounded-full bg-red-500" />
                    <span className="text-red-700 dark:text-red-400">
                      Offline - Le modifiche verranno sincronizzate al ripristino
                    </span>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
