import { useEffect, useState } from "react";

const STORAGE_KEY = "tecnico:accessoriesInlineLimit";
/** -1 = "Tutti" */
export type AccessoriesInlineLimit = 0 | 3 | 5 | 10 | -1;

const VALID: AccessoriesInlineLimit[] = [0, 3, 5, 10, -1];
const DEFAULT: AccessoriesInlineLimit = 3;

function read(): AccessoriesInlineLimit {
  if (typeof window === "undefined") return DEFAULT;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw == null) return DEFAULT;
  const n = Number(raw) as AccessoriesInlineLimit;
  return VALID.includes(n) ? n : DEFAULT;
}

/**
 * Preferenza persistente per il numero di optional MIF mostrati inline
 * nelle card della lista ticket del tecnico.
 * 0 = nascondi, 3/5/10 = max items, -1 = mostra tutti.
 */
export function useTechAccessoriesInlineLimit() {
  const [limit, setLimitState] = useState<AccessoriesInlineLimit>(() => read());

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setLimitState(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLimit = (v: AccessoriesInlineLimit) => {
    setLimitState(v);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(v));
    } catch {
      // ignore quota errors
    }
  };

  return { limit, setLimit };
}