import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { setCachedData, getCachedData } from '@/lib/offlineDb';

/**
 * Wraps useQuery with transparent IndexedDB caching for offline support.
 * When offline, returns cached data from IndexedDB.
 * When online, fetches from network and updates the cache.
 */
export function useOfflineQuery<T>(
  queryKey: string[],
  queryFn: () => Promise<T>,
  options?: Omit<UseQueryOptions<T, Error>, 'queryKey' | 'queryFn'>
) {
  const cacheKey = queryKey.join(':');

  return useQuery<T, Error>({
    queryKey,
    queryFn: async () => {
      if (!navigator.onLine) {
        // Offline: try IndexedDB
        const cached = await getCachedData<T>(cacheKey);
        if (cached) return cached.data;
        throw new Error('Nessun dato disponibile offline');
      }

      // Online: fetch and cache
      const data = await queryFn();
      // Fire-and-forget cache update
      setCachedData(cacheKey, data).catch(() => {});
      return data;
    },
    // While offline, serve stale data
    staleTime: navigator.onLine ? (options?.staleTime ?? 30_000) : Infinity,
    retry: navigator.onLine ? (options?.retry ?? 3) : 0,
    ...options,
  });
}
