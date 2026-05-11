/**
 * Risolve l'indirizzo da usare per la navigazione/visualizzazione di un ticket.
 *
 * Catena di fallback (la stessa usata in preview e dettaglio per evitare discrepanze):
 *   1) Indirizzo della macchina (più specifico, dove sta fisicamente la stampante)
 *   2) Indirizzo di installazione del cliente
 *   3) Indirizzo principale (sede legale) del cliente
 */
export type TicketAddressSource =
  | "machine"
  | "client_install"
  | "client_main"
  | "none";

export const TICKET_ADDRESS_SOURCE_LABEL: Record<TicketAddressSource, string> = {
  machine: "Indirizzo macchina",
  client_install: "Sede di installazione cliente",
  client_main: "Sede principale cliente",
  none: "Nessun indirizzo disponibile",
};

export interface ResolvedTicketAddress {
  /** Indirizzo finale da usare (stringa pronta per Google Maps), vuoto se nessuno */
  address: string;
  /** Sorgente da cui proviene l'indirizzo */
  source: TicketAddressSource;
  /** Etichetta human-readable della sorgente */
  sourceLabel: string;
}

function joinNonEmpty(parts: Array<string | null | undefined>): string {
  return parts.filter(Boolean).join(", ");
}

/**
 * Estrae e risolve l'indirizzo migliore disponibile dato un ticket.
 * Accetta `unknown` per essere tollerante a varianti dello shape (TechnicianTicket, Ticket, ecc.).
 */
export function resolveTicketAddress(ticket: unknown): ResolvedTicketAddress {
  const t = (ticket ?? {}) as {
    machine?: {
      installation_address?: string | null;
      installation_city?: string | null;
    } | null;
    client?: {
      installation_address?: string | null;
      installation_city?: string | null;
      address?: string | null;
      city?: string | null;
    } | null;
  };

  const machineAddress = t.machine
    ? joinNonEmpty([t.machine.installation_address, t.machine.installation_city])
    : "";
  const clientInstallAddress = joinNonEmpty([
    t.client?.installation_address,
    t.client?.installation_city,
  ]);
  const clientMainAddress = joinNonEmpty([t.client?.address, t.client?.city]);

  const address =
    machineAddress || clientInstallAddress || clientMainAddress || "";
  const source: TicketAddressSource = machineAddress
    ? "machine"
    : clientInstallAddress
    ? "client_install"
    : clientMainAddress
    ? "client_main"
    : "none";

  return {
    address,
    source,
    sourceLabel: TICKET_ADDRESS_SOURCE_LABEL[source],
  };
}