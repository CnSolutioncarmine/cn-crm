/**
 * Defines which sidebar groups each company_role can see.
 * Admin role (from user_roles) bypasses all restrictions.
 * Tecnico is handled separately via redirect to /tecnico.
 */

// Default groups for employees without a specific mapped role
const DEFAULT_ALLOWED_GROUPS: string[] = ["Risorse Umane", "Impostazioni"];

// Map of company_role -> allowed sidebar group labels
const COMPANY_ROLE_ALLOWED_GROUPS: Record<string, string[]> = {
  commerciale: ["Clienti", "Vendite", "Marketing", "Parco Macchine", "Risorse Umane", "Impostazioni"],
  responsabile_commerciale: ["Clienti", "Vendite", "Venditori Esterni", "Marketing", "Parco Macchine", "Risorse Umane", "Impostazioni", "Report & Analytics", "HR & Amministrazione"],
  amministrazione: ["Contabilità", "Clienti", "Risorse Umane", "Impostazioni"],
};

// Map bottom nav section titles to sidebar group labels for filtering
export const BOTTOM_NAV_SECTION_TO_GROUP: Record<string, string> = {
  "Clienti": "Clienti",
  "Vendite": "Vendite",
  "Venditori Esterni": "Venditori Esterni",
  "Marketing": "Marketing",
  "Assistenza": "Assistenza",
  "Parco Macchine": "Parco Macchine",
  "E-commerce": "E-commerce",
  "Servizi Web": "Servizi Web",
  "Magazzino & Logistica": "Magazzino & Logistica",
  "Contabilità": "Contabilità",
  "HR & Amministrazione": "Risorse Umane",
  "Report & Analytics": "Report & Analytics",
  "Impostazioni": "Impostazioni",
};

// Bottom nav main tabs that map to specific groups
export const MAIN_TAB_REQUIRED_GROUP: Record<string, string> = {
  "Ticket": "Assistenza",
};

// Common routes accessible to ALL authenticated employees regardless of role
const COMMON_ROUTES: string[] = [
  "/", "/chat", "/notifiche", "/formazione", "/impostazioni",
  "/hr/timbrature", "/hr/ferie", "/hr/spese", "/hr/buste-paga", "/hr/presenze",
  "/hr/dpi-dotazioni",
];

// Default routes for employees without a specific mapped role
const DEFAULT_ALLOWED_ROUTES: string[] = [...COMMON_ROUTES];

// Routes allowed per company_role (for route-level protection)
const COMPANY_ROLE_ALLOWED_ROUTES: Record<string, string[]> = {
  commerciale: [
    ...COMMON_ROUTES,
    "/clienti", "/crm-dashboard", "/leads", "/vendite", "/pipeline", "/preventivi",
    "/contratti", "/commissioni", "/segnalazioni-commerciali", "/report/commerciale",
    "/vendite/target",
    "/marketing",
    "/macchine", // only MIF list + detail, NOT /mps-monitor, /mps-fleet, /modelli
  ],
  responsabile_commerciale: [
    ...COMMON_ROUTES,
    "/clienti", "/crm-dashboard", "/leads", "/vendite", "/pipeline", "/preventivi",
    "/contratti", "/commissioni", "/segnalazioni-commerciali", "/report/commerciale",
    "/report", "/analytics",
    "/vendite/target",
    "/marketing",
    "/macchine",
    "/venditori-esterni", "/dottore-pratiche",
  ],
  amministrazione: [
    ...COMMON_ROUTES,
    "/clienti", "/crm-dashboard", "/fatturazione", "/billing-dashboard",
    "/scadenziario", "/incassi", "/fatture", "/hr",
  ],
};

/**
 * Check if a sidebar group should be visible for a given company_role.
 * Returns true if no restrictions apply (admin).
 * For non-admin users: uses role-specific groups if mapped, otherwise DEFAULT_ALLOWED_GROUPS.
 */
export function isGroupAllowedForRole(
  groupLabel: string,
  companyRole: string | undefined,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;

  const allowedGroups = companyRole
    ? COMPANY_ROLE_ALLOWED_GROUPS[companyRole] || DEFAULT_ALLOWED_GROUPS
    : DEFAULT_ALLOWED_GROUPS;

  return allowedGroups.includes(groupLabel);
}

/**
 * Check if a standalone item (Report, Analytics, etc.) should be visible.
 * For restricted roles, hide items not in their allowed groups.
 */
export function isStandaloneItemAllowedForRole(
  itemLabel: string,
  companyRole: string | undefined,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;

  // Responsabile commerciale can see Report/Analytics
  if (companyRole === 'responsabile_commerciale') return true;

  // For all other non-admin users, hide Report/Analytics
  const restrictedStandaloneItems = ["Report", "Analytics"];
  if (restrictedStandaloneItems.includes(itemLabel)) return false;

  return true;
}

/**
 * Check if a route is allowed for a given company_role.
 * Returns true only for admin. Others get role-specific or default routes.
 */
export function isRouteAllowedForRole(
  pathname: string,
  companyRole: string | undefined,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;

  const allowedRoutes = companyRole
    ? COMPANY_ROLE_ALLOWED_ROUTES[companyRole] || DEFAULT_ALLOWED_ROUTES
    : DEFAULT_ALLOWED_ROUTES;

  return allowedRoutes.some(route => {
    if (route === "/") return pathname === "/";
    return pathname.startsWith(route);
  });
}
