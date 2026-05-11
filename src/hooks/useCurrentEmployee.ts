import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Employee } from "./useEmployees";

import { useEffect, useState } from "react";

/**
 * Per-user employee cache.
 *
 * Uses one localStorage key per Supabase user id so a previously logged-in
 * user (e.g. an admin) can never leak their employee row into another
 * session on the same browser. This was the root cause of the technician
 * "white screen" issue: the old global key `tecnico_cached_employee`
 * returned the previous user's employee while the live query was still in
 * flight, and downstream tecnico hooks crashed with the wrong id.
 */
const LEGACY_EMPLOYEE_KEY = "tecnico_cached_employee";
const EMPLOYEE_KEY_PREFIX = "tecnico_cached_employee:";
const EMPLOYEE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const employeeKeyFor = (userId: string) => `${EMPLOYEE_KEY_PREFIX}${userId}`;

const getCachedEmployee = (userId: string): Employee | null => {
  try {
    const stored = localStorage.getItem(employeeKeyFor(userId));
    if (!stored) return null;
    const { data, timestamp } = JSON.parse(stored);
    if (Date.now() - timestamp < EMPLOYEE_CACHE_TTL_MS) {
      return data as Employee;
    }
  } catch {
    // ignore
  }
  return null;
};

const cacheEmployee = (userId: string, employee: Employee) => {
  try {
    localStorage.setItem(
      employeeKeyFor(userId),
      JSON.stringify({ data: employee, timestamp: Date.now() })
    );
  } catch {
    // ignore (quota / privacy mode)
  }
};

/** Removes employee cache for a given user. Used on signOut. */
export const clearEmployeeCacheForUser = (userId: string | null | undefined) => {
  try {
    if (userId) localStorage.removeItem(employeeKeyFor(userId));
  } catch {
    // ignore
  }
};

/**
 * One-shot migration: drop the old shared key the first time this module
 * loads in a session. Prevents legacy data from a previous user being
 * picked up by any code that might still read it.
 */
const purgeLegacyEmployeeKey = () => {
  try {
    localStorage.removeItem(LEGACY_EMPLOYEE_KEY);
  } catch {
    // ignore
  }
};
if (typeof window !== "undefined") {
  purgeLegacyEmployeeKey();
}

/**
 * Hook that resolves the currently authenticated Supabase user's employee
 * row. The returned `userId` (in the queryKey) guarantees React Query keeps
 * a separate cache slot per user, so switching account never returns the
 * previous user's data.
 */
export function useCurrentEmployee() {
  // Track the auth user id reactively so the query re-keys on login/logout.
  const [userId, setUserId] = useState<string | null>(null);
  const [resolvingAuth, setResolvingAuth] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const resolveInitial = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!cancelled) setUserId(data.session?.user?.id ?? null);
      } catch {
        if (!cancelled) setUserId(null);
      } finally {
        if (!cancelled) setResolvingAuth(false);
      }
    };
    void resolveInitial();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) setUserId(session?.user?.id ?? null);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return useQuery({
    queryKey: ["current_employee", userId],
    enabled: !resolvingAuth && !!userId,
    queryFn: async () => {
      if (!userId) return null;

      try {
        const { data, error } = await supabase
          .from("employees")
          .select("*")
          .eq("user_id", userId)
          .maybeSingle();

        if (error) {
          if (!navigator.onLine) {
            const cached = getCachedEmployee(userId);
            if (cached) return cached;
          }
          throw error;
        }

        const employee = data as Employee | null;
        if (employee) cacheEmployee(userId, employee);
        return employee;
      } catch (err) {
        if (!navigator.onLine) {
          const cached = getCachedEmployee(userId);
          if (cached) return cached;
        }
        throw err;
      }
    },
    retry: (failureCount) => {
      if (!navigator.onLine) return false;
      return failureCount < 3;
    },
    staleTime: 5 * 60 * 1000, // 5 min
  });
}
