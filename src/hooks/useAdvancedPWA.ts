import { useState, useEffect, useCallback } from 'react';

interface DeviceInfo {
  memory: number | null;
  cores: number | null;
  connection: {
    type: string | null;
    effectiveType: string | null;
    downlink: number | null;
    saveData: boolean;
  };
  battery: {
    level: number | null;
    charging: boolean | null;
  };
  isLowEnd: boolean;
}

interface AdvancedPWAState {
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  shareSupported: boolean;
  badgeSupported: boolean;
  vibrationSupported: boolean;
  persistentStorageGranted: boolean;
  deviceInfo: DeviceInfo;
}

export function useAdvancedPWA() {
  const [state, setState] = useState<AdvancedPWAState>({
    wakeLockSupported: false,
    wakeLockActive: false,
    shareSupported: false,
    badgeSupported: false,
    vibrationSupported: false,
    persistentStorageGranted: false,
    deviceInfo: {
      memory: null,
      cores: null,
      connection: {
        type: null,
        effectiveType: null,
        downlink: null,
        saveData: false,
      },
      battery: {
        level: null,
        charging: null,
      },
      isLowEnd: false,
    },
  });

  const [wakeLockSentinel, setWakeLockSentinel] = useState<WakeLockSentinel | null>(null);

  // Check API support on mount
  useEffect(() => {
    const checkSupport = async () => {
      const wakeLockSupported = 'wakeLock' in navigator;
      const shareSupported = 'share' in navigator;
      const badgeSupported = 'setAppBadge' in navigator;
      const vibrationSupported = 'vibrate' in navigator;

      // Check persistent storage
      let persistentStorageGranted = false;
      if ('storage' in navigator && 'persist' in navigator.storage) {
        persistentStorageGranted = await navigator.storage.persisted();
      }

      // Get device info
      const deviceInfo = await getDeviceInfo();

      setState(prev => ({
        ...prev,
        wakeLockSupported,
        shareSupported,
        badgeSupported,
        vibrationSupported,
        persistentStorageGranted,
        deviceInfo,
      }));
    };

    checkSupport();
  }, []);

  // Get device information
  const getDeviceInfo = async (): Promise<DeviceInfo> => {
    const nav = navigator as any;
    
    // Device memory (in GB)
    const memory = nav.deviceMemory || null;
    
    // CPU cores
    const cores = nav.hardwareConcurrency || null;
    
    // Network connection
    const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
    const connectionInfo = {
      type: connection?.type || null,
      effectiveType: connection?.effectiveType || null,
      downlink: connection?.downlink || null,
      saveData: connection?.saveData || false,
    };

    // Battery status
    let batteryInfo = { level: null as number | null, charging: null as boolean | null };
    try {
      if ('getBattery' in navigator) {
        const battery = await (navigator as any).getBattery();
        batteryInfo = {
          level: battery.level,
          charging: battery.charging,
        };
      }
    } catch (e) {
      console.log('Battery API not available');
    }

    // Determine if low-end device
    const isLowEnd = (
      (memory !== null && memory < 4) ||
      (cores !== null && cores < 4) ||
      connectionInfo.effectiveType === '2g' ||
      connectionInfo.effectiveType === 'slow-2g' ||
      connectionInfo.saveData
    );

    return {
      memory,
      cores,
      connection: connectionInfo,
      battery: batteryInfo,
      isLowEnd,
    };
  };

  // Wake Lock - Keep screen on
  const requestWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) return false;

    try {
      const sentinel = await navigator.wakeLock.request('screen');
      setWakeLockSentinel(sentinel);
      setState(prev => ({ ...prev, wakeLockActive: true }));

      sentinel.addEventListener('release', () => {
        setState(prev => ({ ...prev, wakeLockActive: false }));
        setWakeLockSentinel(null);
      });

      return true;
    } catch (err) {
      console.error('Wake Lock request failed:', err);
      return false;
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      setWakeLockSentinel(null);
      setState(prev => ({ ...prev, wakeLockActive: false }));
    }
  }, [wakeLockSentinel]);

  // Re-acquire wake lock on visibility change
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (state.wakeLockActive && document.visibilityState === 'visible') {
        await requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [state.wakeLockActive, requestWakeLock]);

  // Web Share API
  const share = useCallback(async (data: ShareData): Promise<boolean> => {
    if (!navigator.share) return false;

    try {
      await navigator.share(data);
      return true;
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Share failed:', err);
      }
      return false;
    }
  }, []);

  const canShare = useCallback((data?: ShareData): boolean => {
    if (!navigator.canShare) return 'share' in navigator;
    return navigator.canShare(data);
  }, []);

  // Badging API
  const setBadge = useCallback(async (count?: number) => {
    if (!('setAppBadge' in navigator)) return false;

    try {
      if (count === undefined || count === 0) {
        await (navigator as any).clearAppBadge();
      } else {
        await (navigator as any).setAppBadge(count);
      }
      return true;
    } catch (err) {
      console.error('Badge update failed:', err);
      return false;
    }
  }, []);

  const clearBadge = useCallback(async () => {
    if (!('clearAppBadge' in navigator)) return false;

    try {
      await (navigator as any).clearAppBadge();
      return true;
    } catch (err) {
      console.error('Badge clear failed:', err);
      return false;
    }
  }, []);

  // Vibration API
  const vibrate = useCallback((pattern: number | number[]): boolean => {
    if (!navigator.vibrate) return false;
    return navigator.vibrate(pattern);
  }, []);

  // Predefined vibration patterns
  const vibrateSuccess = useCallback(() => vibrate([50, 50, 50]), [vibrate]);
  const vibrateError = useCallback(() => vibrate([100, 50, 100, 50, 100]), [vibrate]);
  const vibrateNotification = useCallback(() => vibrate([200, 100, 200]), [vibrate]);
  const vibrateTap = useCallback(() => vibrate(10), [vibrate]);

  // Request persistent storage
  const requestPersistentStorage = useCallback(async (): Promise<boolean> => {
    if (!('storage' in navigator) || !('persist' in navigator.storage)) {
      return false;
    }

    try {
      const granted = await navigator.storage.persist();
      setState(prev => ({ ...prev, persistentStorageGranted: granted }));
      return granted;
    } catch (err) {
      console.error('Persistent storage request failed:', err);
      return false;
    }
  }, []);

  // Get storage estimate
  const getStorageEstimate = useCallback(async () => {
    if (!('storage' in navigator) || !('estimate' in navigator.storage)) {
      return null;
    }

    try {
      const estimate = await navigator.storage.estimate();
      return {
        usage: estimate.usage || 0,
        quota: estimate.quota || 0,
        usagePercent: estimate.quota ? ((estimate.usage || 0) / estimate.quota) * 100 : 0,
      };
    } catch (err) {
      console.error('Storage estimate failed:', err);
      return null;
    }
  }, []);

  // Refresh device info
  const refreshDeviceInfo = useCallback(async () => {
    const deviceInfo = await getDeviceInfo();
    setState(prev => ({ ...prev, deviceInfo }));
    return deviceInfo;
  }, []);

  return {
    ...state,
    // Wake Lock
    requestWakeLock,
    releaseWakeLock,
    // Share
    share,
    canShare,
    // Badge
    setBadge,
    clearBadge,
    // Vibration
    vibrate,
    vibrateSuccess,
    vibrateError,
    vibrateNotification,
    vibrateTap,
    // Storage
    requestPersistentStorage,
    getStorageEstimate,
    // Device
    refreshDeviceInfo,
  };
}
