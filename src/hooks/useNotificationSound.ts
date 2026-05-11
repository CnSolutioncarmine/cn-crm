import { useRef, useCallback, useState } from 'react';

interface UseNotificationSoundOptions {
  volume?: number;
  enabled?: boolean;
}

// Shared AudioContext — created once on first user gesture
let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    // Resume if suspended (autoplay policy)
    if (sharedAudioContext.state === 'suspended') {
      sharedAudioContext.resume();
    }
    return sharedAudioContext;
  }
  try {
    sharedAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

// Ensure AudioContext is unlocked on first user interaction
if (typeof window !== 'undefined') {
  const unlock = () => {
    getAudioContext();
    window.removeEventListener('click', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('click', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

/**
 * Play a two-tone "ding" notification sound using Web Audio API.
 * freq1 → freq2 over `duration` seconds, with a smooth fade-out.
 */
function playDing(volume: number, freq1 = 660, freq2 = 880, duration = 0.18) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq1, now);
  osc.frequency.exponentialRampToValueAtTime(freq2, now + duration * 0.6);

  gain.gain.setValueAtTime(volume * 0.4, now);
  gain.gain.setValueAtTime(volume * 0.4, now + duration * 0.5);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration);
}

/**
 * Play a ringtone pattern: 3 ascending tones, repeated twice with a gap.
 */
function playRingtone(volume: number) {
  const tones = [
    { freq1: 523, freq2: 659, delay: 0 },
    { freq1: 659, freq2: 784, delay: 200 },
    { freq1: 784, freq2: 988, delay: 400 },
  ];
  // Play pattern twice
  for (let round = 0; round < 2; round++) {
    const offset = round * 900;
    tones.forEach(({ freq1, freq2, delay }) => {
      setTimeout(() => playDing(volume * 1.2, freq1, freq2, 0.22), offset + delay);
    });
  }
}

export function useNotificationSound(options: UseNotificationSoundOptions = {}) {
  const { volume = 0.5, enabled = true } = options;
  const [isMuted, setIsMuted] = useState(!enabled);

  const playSound = useCallback(() => {
    if (isMuted) return;
    playDing(volume);
  }, [isMuted, volume]);

  const playNewMessageSound = useCallback(() => {
    if (isMuted) return;
    playDing(volume, 660, 880, 0.18);
  }, [isMuted, volume]);

  const playNewChatSound = useCallback(() => {
    if (isMuted) return;
    // Double ding for emphasis
    playDing(volume, 660, 880, 0.18);
    setTimeout(() => playDing(volume, 880, 1100, 0.15), 250);
  }, [isMuted, volume]);

  const playCallRingtone = useCallback(() => {
    if (isMuted) return;
    playRingtone(volume);
  }, [isMuted, volume]);

  const toggleMute = useCallback(() => {
    setIsMuted(prev => !prev);
  }, []);

  return {
    playSound,
    playNewMessageSound,
    playNewChatSound,
    playCallRingtone,
    isMuted,
    toggleMute,
    setMuted: setIsMuted,
  };
}
