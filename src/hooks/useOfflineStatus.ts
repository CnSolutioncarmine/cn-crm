import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";

interface OfflineStatus {
  isOnline: boolean;
  isOffline: boolean;
  wasOffline: boolean;
}

export function useOfflineStatus(): OfflineStatus {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [wasOffline, setWasOffline] = useState(false);

  const handleOnline = useCallback(() => {
    setIsOnline(true);
    if (wasOffline) {
      toast.success("Connessione ripristinata", {
        description: "I dati verranno sincronizzati automaticamente",
      });
    }
    setWasOffline(false);
  }, [wasOffline]);

  const handleOffline = useCallback(() => {
    setIsOnline(false);
    setWasOffline(true);
    toast.warning("Modalità offline", {
      description: "Alcune funzionalità potrebbero non essere disponibili",
      duration: 5000,
    });
  }, []);

  useEffect(() => {
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [handleOnline, handleOffline]);

  return {
    isOnline,
    isOffline: !isOnline,
    wasOffline,
  };
}

// Hook for queuing offline actions
interface OfflineAction {
  id: string;
  type: string;
  payload: unknown;
  timestamp: number;
}

const OFFLINE_QUEUE_KEY = "cn_crm_offline_queue";

export function useOfflineQueue() {
  const [queue, setQueue] = useState<OfflineAction[]>([]);
  const { isOnline } = useOfflineStatus();

  // Load queue from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (stored) {
        setQueue(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Failed to load offline queue:", e);
    }
  }, []);

  // Save queue to localStorage when it changes
  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.error("Failed to save offline queue:", e);
    }
  }, [queue]);

  const addToQueue = useCallback((type: string, payload: unknown) => {
    const action: OfflineAction = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      payload,
      timestamp: Date.now(),
    };
    setQueue((prev) => [...prev, action]);
    return action.id;
  }, []);

  const removeFromQueue = useCallback((id: string) => {
    setQueue((prev) => prev.filter((action) => action.id !== id));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const processQueue = useCallback(
    async (processor: (action: OfflineAction) => Promise<boolean>) => {
      if (!isOnline || queue.length === 0) return;

      const results: { id: string; success: boolean }[] = [];

      for (const action of queue) {
        try {
          const success = await processor(action);
          results.push({ id: action.id, success });
          if (success) {
            removeFromQueue(action.id);
          }
        } catch (e) {
          console.error("Failed to process offline action:", e);
          results.push({ id: action.id, success: false });
        }
      }

      return results;
    },
    [isOnline, queue, removeFromQueue]
  );

  return {
    queue,
    queueLength: queue.length,
    addToQueue,
    removeFromQueue,
    clearQueue,
    processQueue,
  };
}
