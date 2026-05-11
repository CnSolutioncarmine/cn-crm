import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { hapticFeedback } from '@/lib/haptics';

/**
 * Reminder pausa guida: dopo 2 ore continuative di driving mode
 * suggerisce una pausa al tecnico (sicurezza stradale).
 */
export function useDrivingBreakReminder(isDriving: boolean) {
  const startedAt = useRef<number | null>(null);
  const lastWarnAt = useRef<number>(0);

  useEffect(() => {
    if (!isDriving) {
      startedAt.current = null;
      lastWarnAt.current = 0;
      return;
    }

    if (!startedAt.current) startedAt.current = Date.now();

    const id = setInterval(() => {
      const elapsedMin = (Date.now() - (startedAt.current || Date.now())) / 60000;
      // Avvisa ogni 2h con cooldown di 15 min tra un avviso e l'altro
      if (elapsedMin >= 120 && Date.now() - lastWarnAt.current > 15 * 60 * 1000) {
        lastWarnAt.current = Date.now();
        try {
          hapticFeedback.medium();
        } catch {
          // haptic non supportato
        }
        toast.warning('Tempo di pausa', {
          description: 'Stai guidando da oltre 2 ore. Fermati 10 minuti per sicurezza.',
          duration: 12000,
        });
      }
    }, 60_000);

    return () => clearInterval(id);
  }, [isDriving]);
}