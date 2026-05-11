import { useEffect, useState, useRef } from 'react';
import type { InterventionSession } from './useInterventionSession';

const CACHED_ACTIVE_SESSION_KEY = 'tecnico_cached_active_session';
const DISMISSED_CONFLICTS_KEY = 'tecnico_dismissed_session_conflicts';

function getDismissedConflicts(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_CONFLICTS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function persistDismissedConflict(key: string) {
  try {
    const set = getDismissedConflicts();
    set.add(key);
    // Cap a 20 elementi per non far crescere lo storage all'infinito
    const arr = Array.from(set).slice(-20);
    localStorage.setItem(DISMISSED_CONFLICTS_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
}

interface ConflictState {
  open: boolean;
  reason: string;
  localTicketSubject: string | null;
}

/**
 * Confronta la cache locale di "sessione attiva" con la verità del server
 * (`useActiveSession`) e mostra un dialog di conflict se diverge.
 *
 * Cas i di conflitto rilevati:
 *  - Cache locale ha una sessione, server NO → "sessione locale orfana"
 *    (es. il responsabile ha chiuso il LOG dal CRM mentre il tecnico era offline)
 *  - Cache locale punta a un ticket diverso da quello server (sessioni
 *    incrociate o cambio dispositivo)
 *  - Cache locale ha id `local_*` (creata offline) ma il server ha già
 *    creato la sessione vera dopo il sync
 *
 * Non si attiva mentre l'app è offline (non c'è verità di server da confrontare).
 */
export function useSessionConflictDetector(
  serverActiveSession: InterventionSession | null | undefined,
  isQueryLoading: boolean,
) {
  const [conflict, setConflict] = useState<ConflictState>({
    open: false,
    reason: '',
    localTicketSubject: null,
  });
  // Evita di aprire ripetutamente lo stesso conflitto durante la stessa sessione
  const dismissedKey = useRef<string | null>(null);
  const lastConflictKey = useRef<string | null>(null);

  useEffect(() => {
    if (!navigator.onLine) return;
    if (isQueryLoading) return;

    let localCache: { data: InterventionSession; timestamp: number } | null = null;
    try {
      const raw = localStorage.getItem(CACHED_ACTIVE_SESSION_KEY);
      if (raw) localCache = JSON.parse(raw);
    } catch {
      return;
    }

    const local = localCache?.data;
    const server = serverActiveSession ?? null;

    let reason = '';
    let key = '';

    if (local && !server) {
      // Se la sessione locale era una bozza offline (id "local_*") oppure
      // se l'avevamo già marcata come orfana in passato, la puliamo
      // automaticamente senza disturbare l'utente: il server è la verità.
      const isLocalDraft = String(local.id).startsWith('local_');
      const previouslyDismissed = getDismissedConflicts().has(`orphan:${local.id}`);
      if (isLocalDraft || previouslyDismissed) {
        try {
          localStorage.removeItem(CACHED_ACTIVE_SESSION_KEY);
        } catch {
          // ignore
        }
        return;
      }
      reason = 'Sul tuo dispositivo risulta una sessione attiva, ma sul server non esiste più. Probabilmente è già stata chiusa o annullata.';
      key = `orphan:${local.id}`;
    } else if (local && server && local.ticket_id !== server.ticket_id) {
      reason = `Sul tuo dispositivo risulta una sessione attiva su un ticket diverso da quello aperto sul server.`;
      key = `mismatch:${local.id}:${server.id}`;
    } else if (local && server && String(local.id).startsWith('local_') && local.ticket_id === server.ticket_id) {
      // La sessione offline è stata sostituita da quella reale dopo il sync:
      // sostituisci silenziosamente la cache locale, senza dialog.
      try {
        localStorage.setItem(
          CACHED_ACTIVE_SESSION_KEY,
          JSON.stringify({ data: server, timestamp: Date.now() }),
        );
      } catch {
        // ignore
      }
      return;
    } else {
      // Nessun conflitto: pulisci flag dismiss
      dismissedKey.current = null;
      lastConflictKey.current = null;
      return;
    }

    if (dismissedKey.current === key) return;
    if (getDismissedConflicts().has(key)) {
      // Già scartato in passato: non riproporlo a ogni refresh
      return;
    }
    if (lastConflictKey.current === key && conflict.open) return;

    setConflict({
      open: true,
      reason,
      localTicketSubject: local?.ticket?.subject ?? null,
    });
    // Memorizza dopo l'apertura per non ri-mostrare lo stesso dialog
    dismissedKey.current = key;
    lastConflictKey.current = key;
  }, [serverActiveSession, isQueryLoading]);

  const close = (mode: 'discard' | 'keep') => {
    if (mode === 'discard') {
      try {
        localStorage.removeItem(CACHED_ACTIVE_SESSION_KEY);
      } catch {
        // ignore
      }
    }
    if (lastConflictKey.current) {
      persistDismissedConflict(lastConflictKey.current);
    }
    setConflict((c) => ({ ...c, open: false }));
  };

  return {
    conflict,
    closeWithDiscard: () => close('discard'),
    closeWithKeep: () => close('keep'),
  };
}
