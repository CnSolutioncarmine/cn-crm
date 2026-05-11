import { supabase } from "@/integrations/supabase/client";

const clearSupabaseStorage = () => {
  const clearFrom = (storage: Storage) => {
    const keysToRemove: string[] = [];

    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (
        key?.startsWith("sb-") ||
        // Per-user technician caches (see useCurrentEmployee). Clearing them
        // on logout prevents the next user on this browser from inheriting
        // a stale employee row.
        key?.startsWith("tecnico_cached_employee") ||
        key === "current_employee_id"
      ) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => storage.removeItem(key));
  };

  clearFrom(localStorage);
  clearFrom(sessionStorage);
};

export const forceLocalSignOut = async () => {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Ignore and continue with local storage cleanup
  }

  clearSupabaseStorage();
};
