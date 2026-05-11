import { lazy, ComponentType } from "react";

/**
 * Wraps React.lazy with automatic retry + page reload on chunk-load failure.
 *
 * Why: after a new deploy, the index.html references new hashed chunk filenames
 * (e.g. AgentManagement-XYZ.js). Browsers / service workers that cached the old
 * index.html will try to fetch chunk names that no longer exist on the server,
 * causing "Failed to fetch dynamically imported module" and a blank screen.
 *
 * Strategy:
 * 1. Try the dynamic import.
 * 2. On failure, if we haven't already reloaded for this session, set a
 *    sessionStorage flag and force a hard reload to pick up the new index.html.
 * 3. If we already reloaded once, rethrow so the error boundary can show.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const reloadKey = "__lovable_chunk_reload__";
    try {
      return await factory();
    } catch (err: any) {
      const message = String(err?.message || err || "");
      const isChunkError =
        message.includes("Failed to fetch dynamically imported module") ||
        message.includes("Importing a module script failed") ||
        message.includes("error loading dynamically imported module") ||
        err?.name === "ChunkLoadError";

      if (isChunkError && typeof window !== "undefined") {
        const alreadyReloaded = window.sessionStorage.getItem(reloadKey);
        // Allow another reload attempt if more than 30s have passed since the last one.
        // This handles the case where a deploy happens mid-session: the first reload
        // picks up the new index.html, but subsequent navigations to other lazy routes
        // may still fail if the browser had cached additional stale chunks.
        const lastReloadTs = alreadyReloaded ? parseInt(alreadyReloaded, 10) : 0;
        const canReload = !alreadyReloaded || (Date.now() - lastReloadTs > 30_000);
        if (canReload) {
          window.sessionStorage.setItem(reloadKey, String(Date.now()));
          // Best-effort: clear caches & SW so the new index.html wins
          try {
            if ("caches" in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
            if ("serviceWorker" in navigator) {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
            }
          } catch {
            /* ignore */
          }
          window.location.reload();
          // Return a never-resolving promise so React doesn't try to render
          return new Promise<{ default: T }>(() => {});
        }
      }
      throw err;
    }
  });
}