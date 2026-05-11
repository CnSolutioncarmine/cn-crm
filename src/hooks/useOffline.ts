import { useState, useEffect, useCallback, useRef } from 'react';
import { syncOfflineMutations } from '@/lib/offlineSync';
import { getQueueLength, getQrAssignmentQueueLength } from '@/lib/offlineDb';
import { toast } from 'sonner';

/**
 * Tracks online/offline state and triggers auto-sync when reconnecting.
 */
export function useOffline() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const wasOffline = useRef(!navigator.onLine);

  const refreshPendingCount = useCallback(async () => {
    try {
      const [m, q] = await Promise.all([getQueueLength(), getQrAssignmentQueueLength()]);
      setPendingCount(m + q);
    } catch {
      // IndexedDB may not be available
    }
  }, []);

  useEffect(() => {
    const goOnline = async () => {
      setIsOnline(true);
      // Only sync if we were actually offline
      if (wasOffline.current) {
        wasOffline.current = false;
        setIsSyncing(true);
        try {
          const { synced } = await syncOfflineMutations();
          await refreshPendingCount();
          if (synced > 0) {
            toast.success(`${synced} modifiche sincronizzate`);
          }
        } finally {
          setIsSyncing(false);
        }
      }
    };

    const goOffline = () => {
      setIsOnline(false);
      wasOffline.current = true;
      toast.warning('Sei offline — le modifiche verranno salvate localmente');
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    refreshPendingCount();

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [refreshPendingCount]);

  return { isOnline, pendingCount, isSyncing, refreshPendingCount };
}
