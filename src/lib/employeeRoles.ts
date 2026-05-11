/**
 * Centralized check: is this employee enabled as a technician?
 *
 * Source of truth = the new `is_technician` boolean flag on employees.
 * For backward compatibility we also accept the legacy
 * `company_role === 'tecnico'` so existing accounts keep working
 * even if the migration backfill missed an edge case.
 *
 * Use this helper everywhere instead of comparing company_role directly.
 */
export function isTech(
  emp: { is_technician?: boolean | null; company_role?: string | null } | null | undefined
): boolean {
  if (!emp) return false;
  return emp.is_technician === true || emp.company_role === 'tecnico';
}

/** SQL filter for Supabase queries: matches "is technician" rows. */
export const IS_TECH_OR_FILTER = 'is_technician.eq.true,company_role.eq.tecnico';