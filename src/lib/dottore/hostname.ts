/**
 * Hostname guard per la suite "Il Dottore delle Stampanti".
 * Quando l'utente accede a `preventivatore.cnsolution.it` (sotto-dominio
 * dedicato ai vendor esterni) carichiamo solo il modulo Dottore, isolato
 * dal CRM principale.
 *
 * Per accedere al modulo da qualsiasi altro dominio (preview compresa)
 * usa il path `/dottore` — la rotta è registrata globalmente in App.tsx.
 */
export const DOTTORE_HOSTNAME = "preventivatore.cnsolution.it";

export function isDottoreHostname(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host === DOTTORE_HOSTNAME;
}