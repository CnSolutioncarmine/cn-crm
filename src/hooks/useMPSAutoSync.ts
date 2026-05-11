import { useEffect, useRef, useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

const DEFAULT_SYNC_INTERVAL_MINUTES = 30;

interface SyncSettings {
  interval_minutes: number;
  enabled: boolean;
}

export const useMPSAutoSync = () => {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastSyncRef = useRef<number>(0);
  const [syncSettings, setSyncSettings] = useState<SyncSettings>({
    interval_minutes: DEFAULT_SYNC_INTERVAL_MINUTES,
    enabled: true,
  });

  // Fetch sync settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await supabase
          .from('app_settings')
          .select('key, value')
          .in('key', ['mps_sync_interval_minutes', 'mps_enabled']);

        if (data) {
          const settings: SyncSettings = {
            interval_minutes: DEFAULT_SYNC_INTERVAL_MINUTES,
            enabled: true,
          };

          data.forEach((item) => {
            if (item.key === 'mps_sync_interval_minutes' && item.value) {
              settings.interval_minutes = parseInt(item.value, 10) || DEFAULT_SYNC_INTERVAL_MINUTES;
            }
            if (item.key === 'mps_enabled') {
              settings.enabled = item.value !== 'false';
            }
          });

          setSyncSettings(settings);
        }
      } catch (err) {
        console.error('[MPS Auto Sync] Failed to fetch settings:', err);
      }
    };

    fetchSettings();
  }, []);

  const syncIntervalMs = syncSettings.interval_minutes * 60 * 1000;
  const isEnabled = syncSettings.enabled;

  const triggerSync = useCallback(async () => {
    const now = Date.now();
    
    // Prevent syncing more than once every 80% of the interval
    const minInterval = syncIntervalMs * 0.8;
    if (now - lastSyncRef.current < minInterval) {
      console.log('[MPS Auto Sync] Skipping - last sync was too recent');
      return;
    }

    try {
      console.log('[MPS Auto Sync] Starting automatic sync...');
      
      const { error } = await supabase.functions.invoke('mps-sync-cache', {
        body: { action: 'sync' }
      });

      if (error) {
        console.error('[MPS Auto Sync] Error:', error);
      } else {
        console.log('[MPS Auto Sync] Completed successfully');
        lastSyncRef.current = now;
        
        // Update schedule in database
        const { data: scheduleData } = await supabase
          .from('mps_sync_schedule')
          .select('id')
          .limit(1)
          .single();

        if (scheduleData?.id) {
          await supabase
            .from('mps_sync_schedule')
            .update({ 
              last_sync_at: new Date().toISOString(),
              next_sync_at: new Date(now + syncIntervalMs).toISOString(),
              sync_interval_minutes: syncSettings.interval_minutes,
            })
            .eq('id', scheduleData.id);
        }
      }
    } catch (err) {
      console.error('[MPS Auto Sync] Exception:', err);
    }
  }, [syncIntervalMs, syncSettings.interval_minutes]);

  const checkAndSync = useCallback(async () => {
    if (!isEnabled) {
      console.log('[MPS Auto Sync] Disabled - skipping');
      return;
    }

    try {
      // Check when last sync occurred
      const { data: schedule } = await supabase
        .from('mps_sync_schedule')
        .select('last_sync_at, next_sync_at')
        .limit(1)
        .single();

      if (!schedule?.last_sync_at) {
        // Never synced, do it now
        await triggerSync();
        return;
      }

      const lastSync = new Date(schedule.last_sync_at).getTime();
      const now = Date.now();

      // If more than the configured interval since last sync, trigger new sync
      if (now - lastSync >= syncIntervalMs) {
        await triggerSync();
      } else {
        console.log('[MPS Auto Sync] Next sync in', Math.round((syncIntervalMs - (now - lastSync)) / 60000), 'minutes');
      }
    } catch (err) {
      console.error('[MPS Auto Sync] Check failed:', err);
    }
  }, [isEnabled, syncIntervalMs, triggerSync]);

  useEffect(() => {
    if (!isEnabled) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Check on mount
    checkAndSync();

    // Set up interval to check every 5 minutes (or 1/6 of the sync interval, whichever is smaller)
    const checkInterval = Math.min(5 * 60 * 1000, syncIntervalMs / 6);
    intervalRef.current = setInterval(checkAndSync, checkInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isEnabled, syncIntervalMs, checkAndSync]);

  return { triggerSync };
};
