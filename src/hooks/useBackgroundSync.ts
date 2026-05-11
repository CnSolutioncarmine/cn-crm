import { useEffect, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';

const PENDING_ACTIONS_KEY = 'tecnico_pending_actions';

/**
 * Hook to register background sync for offline actions
 * Uses the Background Sync API when available
 */
export function useBackgroundSync() {
  const { toast } = useToast();

  // Register for background sync when going offline with pending actions
  const registerBackgroundSync = useCallback(async () => {
    if (!('serviceWorker' in navigator)) return;
    
    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Check if Background Sync is supported
      if ('sync' in registration) {
        const pendingActions = localStorage.getItem(PENDING_ACTIONS_KEY);
        if (pendingActions) {
          const actions = JSON.parse(pendingActions);
          if (actions.length > 0) {
            // Register for sync
            await (registration as any).sync.register('sync-interventions');
            console.log('Background sync registered for interventions');
          }
        }
      }
    } catch (error) {
      console.log('Background sync not supported or failed:', error);
    }
  }, []);

  // Request notification permission for sync notifications
  const requestNotificationPermission = useCallback(async () => {
    if (!('Notification' in window)) return false;
    
    if (Notification.permission === 'granted') return true;
    
    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    
    return false;
  }, []);

  // Show notification when sync completes
  const showSyncNotification = useCallback((successCount: number, failCount: number) => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    
    const title = failCount === 0 
      ? 'Sincronizzazione completata'
      : 'Sincronizzazione parziale';
      
    const body = failCount === 0
      ? `${successCount} modifiche sincronizzate con successo`
      : `${successCount} sincronizzate, ${failCount} in attesa`;

    new Notification(title, {
      body,
      icon: '/pwa-192x192.svg',
      tag: 'sync-notification',
    });
  }, []);

  // Listen for online/offline events
  useEffect(() => {
    const handleOffline = () => {
      // Register for background sync when going offline
      registerBackgroundSync();
    };

    const handleOnline = () => {
      // When coming back online, check if we have pending actions
      const pendingActions = localStorage.getItem(PENDING_ACTIONS_KEY);
      if (pendingActions) {
        try {
          const actions = JSON.parse(pendingActions);
          if (actions.length > 0) {
            toast({
              title: "Connessione ripristinata",
              description: `${actions.length} modifiche in attesa di sincronizzazione`,
            });
          }
        } catch (e) {
          console.error('Error parsing pending actions:', e);
        }
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    // Initial registration if offline
    if (!navigator.onLine) {
      registerBackgroundSync();
    }

    // Request notification permission on mount
    requestNotificationPermission();

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [registerBackgroundSync, requestNotificationPermission, toast]);

  // Listen for messages from service worker about sync completion
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'SYNC_COMPLETE') {
        const { successCount, failCount } = event.data;
        showSyncNotification(successCount, failCount);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleMessage);

    return () => {
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, [showSyncNotification]);

  return {
    registerBackgroundSync,
    requestNotificationPermission,
    showSyncNotification,
  };
}
