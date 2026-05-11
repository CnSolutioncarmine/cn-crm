/**
 * Offline-aware QueryClient setup.
 * - Persists the entire React Query cache to IndexedDB automatically.
 * - Restores it on startup so all data is available offline.
 * - Provides an offline-aware mutation wrapper.
 */

import { QueryClient } from '@tanstack/react-query';
import { setCachedData, getCachedData } from './offlineDb';

const QUERY_CACHE_KEY = '__rq_cache__';
const PERSIST_DEBOUNCE_MS = 2000;

let persistTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Creates a QueryClient that auto-persists its cache to IndexedDB.
 */
export function createOfflineQueryClient(): QueryClient {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // When offline, don't refetch — serve stale
        retry: (failureCount, error) => {
          if (!navigator.onLine) return false;
          return failureCount < 3;
        },
        // 60s default keeps data warm during typical job tasks; mobile-friendly.
        staleTime: 60_000,
        // Avoid refetch storm on tab focus on mobile networks
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        // Keep data in cache for 24h for offline use
        gcTime: 1000 * 60 * 60 * 24,
        // Don't show network errors as failures when offline
        networkMode: 'offlineFirst',
      },
      mutations: {
        networkMode: 'offlineFirst',
      },
    },
  });

  // Subscribe to cache changes and persist (debounced)
  queryClient.getQueryCache().subscribe(() => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      persistQueryCache(queryClient);
    }, PERSIST_DEBOUNCE_MS);
  });

  return queryClient;
}

/**
 * Hydrate the QueryClient from IndexedDB (call once on startup).
 */
export async function hydrateQueryClient(queryClient: QueryClient): Promise<void> {
  try {
    const cached = await getCachedData<Record<string, { data: unknown; dataUpdatedAt: number }>>(QUERY_CACHE_KEY);
    if (!cached) return;

    const entries = cached.data;
    for (const [key, value] of Object.entries(entries)) {
      try {
        const queryKey = JSON.parse(key);
        queryClient.setQueryData(queryKey, value.data, {
          updatedAt: value.dataUpdatedAt,
        });
      } catch {
        // Skip invalid entries
      }
    }
    console.log(`[offline] Hydrated ${Object.keys(entries).length} queries from IndexedDB`);
  } catch (err) {
    console.warn('[offline] Failed to hydrate cache:', err);
  }
}

async function persistQueryCache(queryClient: QueryClient): Promise<void> {
  try {
    const queries = queryClient.getQueryCache().getAll();
    const serializable: Record<string, { data: unknown; dataUpdatedAt: number }> = {};

    for (const query of queries) {
      if (query.state.data !== undefined && query.state.status === 'success') {
        const key = JSON.stringify(query.queryKey);
        serializable[key] = {
          data: query.state.data,
          dataUpdatedAt: query.state.dataUpdatedAt,
        };
      }
    }

    await setCachedData(QUERY_CACHE_KEY, serializable);
  } catch (err) {
    // Silently fail — persistence is best-effort
  }
}
