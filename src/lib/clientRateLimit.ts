/**
 * Rate-limiter client-side basato su localStorage.
 * Previene azioni ripetute (SOS, sync manuale, segnalazioni) in finestre temporali.
 * Persiste tra reload — utile per evitare spam.
 */

const PREFIX = "rl:";

interface RateLimitState {
  count: number;
  windowStart: number;
}

function read(key: string): RateLimitState | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as RateLimitState) : null;
  } catch {
    return null;
  }
}

function write(key: string, state: RateLimitState) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
  remaining: number;
}

/**
 * Verifica se un'azione è consentita.
 * @param key identificatore univoco dell'azione (es. "sos", "manual-sync")
 * @param maxCalls numero massimo di chiamate nella finestra
 * @param windowMs durata finestra in millisecondi
 */
export function checkRateLimit(
  key: string,
  maxCalls: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const state = read(key);

  // Finestra scaduta o inesistente: reset
  if (!state || now - state.windowStart > windowMs) {
    write(key, { count: 1, windowStart: now });
    return { allowed: true, retryAfterMs: 0, remaining: maxCalls - 1 };
  }

  if (state.count >= maxCalls) {
    const retryAfterMs = windowMs - (now - state.windowStart);
    return { allowed: false, retryAfterMs, remaining: 0 };
  }

  const newState: RateLimitState = { ...state, count: state.count + 1 };
  write(key, newState);
  return { allowed: true, retryAfterMs: 0, remaining: maxCalls - newState.count };
}

export function resetRateLimit(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}

export function formatRetryAfter(ms: number): string {
  const sec = Math.ceil(ms / 1000);
  if (sec < 60) return `${sec} secondi`;
  const min = Math.ceil(sec / 60);
  return `${min} minuti`;
}