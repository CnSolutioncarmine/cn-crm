import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PendingAction {
  id: string;
  type: 'start_intervention' | 'end_intervention' | 'update_notes' | 'update_photos' | 'add_material';
  data: Record<string, unknown>;
  timestamp: number;
  retryCount?: number;
  lastError?: string;
}

interface CacheStats {
  tickets: number;
  sessions: number;
  knowledgeBase: number;
  lastSync: number | null;
}

const PENDING_ACTIONS_KEY = 'tecnico_pending_actions';
const CACHED_TICKETS_KEY = 'tecnico_cached_tickets';
const CACHED_SESSIONS_KEY = 'tecnico_cached_sessions';
const CACHED_KB_KEY = 'tecnico_cached_kb';
const SYNC_STATS_KEY = 'tecnico_sync_stats';
const MAX_RETRY_COUNT = 3;

export const useOfflineSync = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingActions, setPendingActions] = useState<PendingAction[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const { toast } = useToast();

  // Load pending actions from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(PENDING_ACTIONS_KEY);
    if (stored) {
      try {
        setPendingActions(JSON.parse(stored));
      } catch (e) {
        console.error('Error parsing pending actions:', e);
        localStorage.removeItem(PENDING_ACTIONS_KEY);
      }
    }
  }, []);

  // Save pending actions to localStorage
  useEffect(() => {
    localStorage.setItem(PENDING_ACTIONS_KEY, JSON.stringify(pendingActions));
  }, [pendingActions]);

  // Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast({
        title: "Connessione ripristinata",
        description: "Sincronizzazione in corso...",
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast({
        title: "Modalità offline",
        description: "Le modifiche saranno sincronizzate quando tornerai online",
        variant: "destructive",
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [toast]);

  // Sync pending actions when coming back online
  useEffect(() => {
    if (isOnline && pendingActions.length > 0) {
      syncPendingActions();
    }
  }, [isOnline]);

  const addPendingAction = useCallback((action: Omit<PendingAction, 'id' | 'timestamp'>) => {
    const newAction: PendingAction = {
      ...action,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      retryCount: 0,
    };
    setPendingActions(prev => [...prev, newAction]);
    return newAction.id;
  }, []);

  const removePendingAction = useCallback((id: string) => {
    setPendingActions(prev => prev.filter(a => a.id !== id));
  }, []);

  const updatePendingAction = useCallback((id: string, updates: Partial<PendingAction>) => {
    setPendingActions(prev => prev.map(a => 
      a.id === id ? { ...a, ...updates } : a
    ));
  }, []);

  const syncPendingActions = async () => {
    if (isSyncing || pendingActions.length === 0) return;
    
    setIsSyncing(true);
    setSyncProgress(0);
    
    const actionsToSync = [...pendingActions]
      .filter(a => (a.retryCount || 0) < MAX_RETRY_COUNT)
      .sort((a, b) => a.timestamp - b.timestamp);
    
    let successCount = 0;
    let failCount = 0;
    
    for (let i = 0; i < actionsToSync.length; i++) {
      const action = actionsToSync[i];
      setSyncProgress(Math.round(((i + 1) / actionsToSync.length) * 100));
      
      try {
        const sessionId = action.data.id as string | undefined;
        
        switch (action.type) {
          case 'start_intervention': {
            const insertData = {
              ticket_id: action.data.ticket_id as string,
              employee_id: action.data.employee_id as string,
              started_at: action.data.started_at as string,
              start_latitude: action.data.start_latitude as number | undefined,
              start_longitude: action.data.start_longitude as number | undefined,
              start_address: action.data.start_address as string | undefined,
              status: 'in_progress' as const,
            };
            const { error } = await supabase.from('intervention_sessions').insert(insertData);
            if (error) throw error;
            break;
          }
          case 'end_intervention': {
            if (!sessionId) break;
            const updateData = {
              ended_at: action.data.ended_at as string,
              end_latitude: action.data.end_latitude as number | undefined,
              end_longitude: action.data.end_longitude as number | undefined,
              end_address: action.data.end_address as string | undefined,
              customer_signature: action.data.customer_signature as string | undefined,
              customer_signer_name: action.data.customer_signer_name as string | undefined,
              status: 'completed' as const,
            };
            const { error } = await supabase.from('intervention_sessions')
              .update(updateData)
              .eq('id', sessionId);
            if (error) throw error;
            break;
          }
          case 'update_notes': {
            if (!sessionId) break;
            const { error } = await supabase.from('intervention_sessions')
              .update({ notes: action.data.notes as string })
              .eq('id', sessionId);
            if (error) throw error;
            break;
          }
          case 'update_photos': {
            if (!sessionId) break;
            const { error } = await supabase.from('intervention_sessions')
              .update({ photos: action.data.photos as string[] })
              .eq('id', sessionId);
            if (error) throw error;
            break;
          }
          case 'add_material': {
            const materialData = {
              ticket_id: action.data.ticket_id as string,
              material_name: action.data.material_name as string,
              material_code: action.data.material_code as string | undefined,
              quantity: action.data.quantity as number | undefined,
              unit_cost: action.data.unit_cost as number | undefined,
              total_cost: action.data.total_cost as number | undefined,
              from_stock: action.data.from_stock as boolean | undefined,
              company_id: action.data.company_id as string | undefined,
            };
            const { error } = await supabase.from('ticket_materials').insert(materialData);
            if (error) throw error;
            break;
          }
        }
        removePendingAction(action.id);
        successCount++;
      } catch (error) {
        console.error('Failed to sync action:', action, error);
        failCount++;
        // Increment retry count
        updatePendingAction(action.id, { 
          retryCount: (action.retryCount || 0) + 1,
          lastError: error instanceof Error ? error.message : 'Errore sconosciuto'
        });
      }
    }
    
    setIsSyncing(false);
    setSyncProgress(0);
    
    // Update sync stats
    updateSyncStats();
    
    if (successCount > 0 && failCount === 0) {
      toast({
        title: "Sincronizzazione completata",
        description: `${successCount} modifiche sincronizzate`,
      });
    } else if (successCount > 0 && failCount > 0) {
      toast({
        title: "Sincronizzazione parziale",
        description: `${successCount} sincronizzate, ${failCount} in attesa`,
        variant: "destructive",
      });
    } else if (failCount > 0) {
      toast({
        title: "Errore sincronizzazione",
        description: `${failCount} modifiche non sincronizzate. Riprova più tardi.`,
        variant: "destructive",
      });
    }
  };

  // Cache tickets for offline use
  const cacheTickets = useCallback((tickets: unknown[]) => {
    localStorage.setItem(CACHED_TICKETS_KEY, JSON.stringify({
      data: tickets,
      timestamp: Date.now(),
    }));
    updateSyncStats();
  }, []);

  const getCachedTickets = useCallback(() => {
    const stored = localStorage.getItem(CACHED_TICKETS_KEY);
    if (stored) {
      try {
        const { data, timestamp } = JSON.parse(stored);
        // Cache valid for 24 hours
        if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
          return data;
        }
      } catch (e) {
        console.error('Error parsing cached tickets:', e);
      }
    }
    return null;
  }, []);

  // Cache sessions for offline use
  const cacheSessions = useCallback((sessions: unknown[]) => {
    localStorage.setItem(CACHED_SESSIONS_KEY, JSON.stringify({
      data: sessions,
      timestamp: Date.now(),
    }));
    updateSyncStats();
  }, []);

  const getCachedSessions = useCallback(() => {
    const stored = localStorage.getItem(CACHED_SESSIONS_KEY);
    if (stored) {
      try {
        const { data, timestamp } = JSON.parse(stored);
        // Cache valid for 24 hours
        if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
          return data;
        }
      } catch (e) {
        console.error('Error parsing cached sessions:', e);
      }
    }
    return null;
  }, []);

  // Cache knowledge base articles for offline use
  const cacheKnowledgeBase = useCallback((articles: unknown[]) => {
    localStorage.setItem(CACHED_KB_KEY, JSON.stringify({
      data: articles,
      timestamp: Date.now(),
    }));
    updateSyncStats();
  }, []);

  const getCachedKnowledgeBase = useCallback(() => {
    const stored = localStorage.getItem(CACHED_KB_KEY);
    if (stored) {
      try {
        const { data, timestamp } = JSON.parse(stored);
        // Cache valid for 7 days for KB
        if (Date.now() - timestamp < 7 * 24 * 60 * 60 * 1000) {
          return data;
        }
      } catch (e) {
        console.error('Error parsing cached KB:', e);
      }
    }
    return null;
  }, []);

  // Update sync statistics
  const updateSyncStats = useCallback(() => {
    const ticketsCache = localStorage.getItem(CACHED_TICKETS_KEY);
    const sessionsCache = localStorage.getItem(CACHED_SESSIONS_KEY);
    const kbCache = localStorage.getItem(CACHED_KB_KEY);

    const stats: CacheStats = {
      tickets: ticketsCache ? JSON.parse(ticketsCache).data?.length || 0 : 0,
      sessions: sessionsCache ? JSON.parse(sessionsCache).data?.length || 0 : 0,
      knowledgeBase: kbCache ? JSON.parse(kbCache).data?.length || 0 : 0,
      lastSync: Date.now(),
    };

    localStorage.setItem(SYNC_STATS_KEY, JSON.stringify(stats));
  }, []);

  // Get cache stats
  const getCacheStats = useCallback((): CacheStats => {
    const stored = localStorage.getItem(SYNC_STATS_KEY);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing sync stats:', e);
      }
    }
    return { tickets: 0, sessions: 0, knowledgeBase: 0, lastSync: null };
  }, []);

  // Clear all cached data
  const clearCache = useCallback(() => {
    localStorage.removeItem(CACHED_TICKETS_KEY);
    localStorage.removeItem(CACHED_SESSIONS_KEY);
    localStorage.removeItem(CACHED_KB_KEY);
    localStorage.removeItem(SYNC_STATS_KEY);
    toast({
      title: "Cache svuotata",
      description: "Tutti i dati offline sono stati eliminati",
    });
  }, [toast]);

  return {
    isOnline,
    isSyncing,
    syncProgress,
    pendingActions,
    pendingCount: pendingActions.length,
    addPendingAction,
    removePendingAction,
    syncPendingActions,
    cacheTickets,
    getCachedTickets,
    cacheSessions,
    getCachedSessions,
    cacheKnowledgeBase,
    getCachedKnowledgeBase,
    getCacheStats,
    clearCache,
  };
};
