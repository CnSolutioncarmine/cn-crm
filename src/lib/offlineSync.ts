/**
 * Background sync: replays queued mutations when the app comes back online.
 */

import { supabase } from '@/integrations/supabase/client';
import {
  getAllQueuedMutations,
  removeMutation,
  type QueuedMutation,
  getAllQueuedQrAssignments,
  removeQrAssignment,
  updateQrAssignmentAttempt,
} from './offlineDb';
import { toast } from 'sonner';

let isSyncing = false;
const MAX_RETRY_ATTEMPTS = 5;

/** Backoff esponenziale: 2^n secondi (max 60s). */
function shouldRetryNow(attempts: number, lastErrorAt?: number): boolean {
  if (!lastErrorAt) return true;
  const waitSec = Math.min(60, Math.pow(2, attempts));
  return Date.now() - lastErrorAt > waitSec * 1000;
}

export async function syncOfflineMutations(): Promise<{ synced: number; failed: number }> {
  if (isSyncing) return { synced: 0, failed: 0 };
  isSyncing = true;

  let synced = 0;
  let failed = 0;

  try {
    const mutations = await getAllQueuedMutations();
    if (mutations.length > 0) {
      console.log(`[offline-sync] Replaying ${mutations.length} queued mutations…`);
      for (const m of mutations) {
        try {
          await replayMutation(m);
          await removeMutation(m.id!);
          synced++;
        } catch (err) {
          console.error('[offline-sync] Failed to replay mutation:', m, err);
          failed++;
        }
      }
    }

    // Replay queued QR assignments (RPC)
    const qrQueue = await getAllQueuedQrAssignments();
    if (qrQueue.length > 0) {
      console.log(`[offline-sync] Replaying ${qrQueue.length} queued QR assignments…`);
      for (const q of qrQueue) {
        // Skippa se ha superato il numero massimo di tentativi
        if ((q.attempts || 0) >= MAX_RETRY_ATTEMPTS) {
          console.warn('[offline-sync] Max retry attempts reached for QR assignment:', q);
          continue;
        }
        // Backoff esponenziale: rispetta il tempo di attesa tra retry
        if (!shouldRetryNow(q.attempts || 0, (q as any).lastErrorAt)) {
          continue;
        }
        try {
          const { data, error } = await supabase.rpc('assign_printer_qr_to_machine', {
            p_short_code: q.shortCode,
            p_machine_id: q.machineId,
            p_ticket_id: q.ticketId,
            p_force: q.force,
          } as any);
          if (error) throw error;
          const result = data as any;
          // ok=true (assigned/already/reassigned) → consume the queued item
          if (result?.ok) {
            await removeQrAssignment(q.id!);
            synced++;
          } else {
            // Server-side rejection (es. already_assigned senza force, inactive, not_found)
            // Conserviamo il record in coda per ispezione manuale ma incrementiamo i tentativi
            await updateQrAssignmentAttempt(q.id!, {
              attempts: (q.attempts || 0) + 1,
              lastError: result?.reason || 'unknown',
            });
            failed++;
          }
        } catch (err: any) {
          console.error('[offline-sync] Failed to replay QR assignment:', q, err);
          await updateQrAssignmentAttempt(q.id!, {
            attempts: (q.attempts || 0) + 1,
            lastError: err?.message || String(err),
          });
          failed++;
        }
      }
    }

    if (synced > 0) {
      toast.success(`${synced} modifiche sincronizzate`, {
        description: failed > 0 ? `${failed} non riuscite` : undefined,
      });
    }
  } finally {
    isSyncing = false;
  }

  return { synced, failed };
}

async function replayMutation(m: QueuedMutation) {
  const table = m.table as any;

  switch (m.action) {
    case 'insert': {
      const { error } = await supabase.from(table).insert(m.payload as any);
      if (error) throw error;
      break;
    }
    case 'upsert': {
      const { error } = await supabase.from(table).upsert(m.payload as any);
      if (error) throw error;
      break;
    }
    case 'update': {
      if (!m.matchColumn || m.matchValue === undefined) throw new Error('Missing match for update');
      const { error } = await supabase.from(table).update(m.payload as any).eq(m.matchColumn, m.matchValue as any);
      if (error) throw error;
      break;
    }
    case 'delete': {
      if (!m.matchColumn || m.matchValue === undefined) throw new Error('Missing match for delete');
      const { error } = await supabase.from(table).delete().eq(m.matchColumn, m.matchValue as any);
      if (error) throw error;
      break;
    }
  }
}
