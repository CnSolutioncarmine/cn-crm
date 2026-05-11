import { useEffect, useState, useCallback } from 'react';
import { useTheme } from 'next-themes';

type AutoThemeMode = 'manual' | 'time' | 'sensor';

const AUTO_THEME_KEY = 'tecnico_auto_theme_mode';

export function useAutoTheme() {
  const { setTheme, theme } = useTheme();
  const [mode, setModeState] = useState<AutoThemeMode>(() => {
    try {
      return (localStorage.getItem(AUTO_THEME_KEY) as AutoThemeMode) || 'manual';
    } catch {
      return 'manual';
    }
  });

  const setMode = useCallback((newMode: AutoThemeMode) => {
    setModeState(newMode);
    try {
      localStorage.setItem(AUTO_THEME_KEY, newMode);
    } catch {}
    
    if (newMode === 'manual') {
      // No automatic theme changes applied in manual mode
    } else if (newMode === 'time') {
      const hour = new Date().getHours();
      const shouldBeDark = hour >= 20 || hour < 6;
      setTheme(shouldBeDark ? 'dark' : 'light');
    }
  }, [setTheme]);

  // Time-based: dark from 20:00 to 06:00
  useEffect(() => {
    if (mode !== 'time') return;

    const check = () => {
      const hour = new Date().getHours();
      const shouldBeDark = hour >= 20 || hour < 6;
      setTheme(shouldBeDark ? 'dark' : 'light');
    };

    check();
    const interval = setInterval(check, 60_000);
    return () => clearInterval(interval);
  }, [mode, setTheme]);

  // Ambient light sensor
  useEffect(() => {
    if (mode !== 'sensor') return;

    if ('AmbientLightSensor' in window) {
      try {
        const sensor = new (window as any).AmbientLightSensor();
        sensor.addEventListener('reading', () => {
          const lux = sensor.illuminance;
          setTheme(lux < 50 ? 'dark' : 'light');
        });
        sensor.start();
        return () => sensor.stop();
      } catch {
        // Fallback to time-based if sensor fails
        setModeState('time');
        localStorage.setItem(AUTO_THEME_KEY, 'time');
      }
    } else {
      // Fallback: use prefers-color-scheme
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = (e: MediaQueryListEvent) => setTheme(e.matches ? 'dark' : 'light');
      setTheme(mq.matches ? 'dark' : 'light');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [mode, setTheme]);

  const sensorSupported = typeof window !== 'undefined' && 'AmbientLightSensor' in window;

  return { mode, setMode, currentTheme: theme, sensorSupported };
}
