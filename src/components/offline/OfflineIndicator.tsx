import { WifiOff, RefreshCw, Cloud } from 'lucide-react';
import { useOffline } from '@/hooks/useOffline';
import { cn } from '@/lib/utils';

/**
 * Floating indicator that shows when the app is offline
 * and how many pending mutations are queued.
 */
export function OfflineIndicator() {
  const { isOnline, pendingCount, isSyncing } = useOffline();

  // Don't render anything when online and no pending items
  if (isOnline && pendingCount === 0 && !isSyncing) return null;

  return (
    <div
      className={cn(
        'fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-lg transition-all duration-300',
        !isOnline
          ? 'bg-destructive text-destructive-foreground'
          : isSyncing
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground'
      )}
    >
      {!isOnline ? (
        <>
          <WifiOff className="h-4 w-4" />
          <span>Offline</span>
          {pendingCount > 0 && (
            <span className="ml-1 rounded-full bg-background/20 px-2 py-0.5 text-xs">
              {pendingCount} in coda
            </span>
          )}
        </>
      ) : isSyncing ? (
        <>
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>Sincronizzazione…</span>
        </>
      ) : (
        <>
          <Cloud className="h-4 w-4" />
          <span>{pendingCount} da sincronizzare</span>
        </>
      )}
    </div>
  );
}
