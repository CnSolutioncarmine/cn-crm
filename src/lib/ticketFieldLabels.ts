import { supabase } from "@/integrations/supabase/client";

/**
 * Etichette human-readable dei campi di ticket_edit_history.
 */
export const TICKET_FIELD_LABELS: Record<string, string> = {
  subject: "Oggetto",
  description: "Descrizione",
  priority: "Priorità",
  status: "Stato",
  assigned_to: "Tecnico assegnato",
  machine_id: "Macchina",
  client_id: "Cliente",
  client_location_id: "Sede cliente",
  contract_id: "Contratto",
  intervention_type: "Tipo intervento",
  ticket_type: "Tipologia ticket",
  ticket_category: "Categoria",
  notes: "Note",
  scheduled_date: "Data pianificata",
  scheduled_time: "Orario pianificato",
  appointment_confirmed: "Appuntamento confermato",
};

const PRIORITY_LABELS: Record<string, string> = {
  low: "Bassa",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
  critical: "Critica",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Aperto",
  in_progress: "In lavorazione",
  pending: "In attesa",
  resolved: "Risolto",
  closed: "Chiuso",
  cancelled: "Annullato",
  scheduled: "Pianificato",
  to_plan: "Da pianificare",
  to_confirm: "Da confermare",
  confirmed: "Confermato",
};

const INTERVENTION_TYPE_LABELS: Record<string, string> = {
  on_site: "On-site",
  remote: "Remoto",
  laboratory: "Laboratorio",
  hotline: "Hotline",
  pickup: "Ritiro",
};

const TICKET_TYPE_LABELS: Record<string, string> = {
  assistance: "Assistenza",
  installation: "Installazione",
  maintenance: "Manutenzione",
  delivery: "Consegna",
  pickup: "Ritiro",
  training: "Formazione",
  consultation: "Consulenza",
};

function labelFromEnum(map: Record<string, string>, value: string | null): string {
  if (!value) return "—";
  return map[value] ?? value;
}

function truncate(s: string | null, n = 80): string {
  if (!s) return "—";
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function looksLikeUuid(v: string | null): boolean {
  if (!v) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/**
 * Risolve in batch i nomi human-readable per i campi UUID
 * presenti nella lista di entries di edit history.
 */
async function resolveLookups(entries: EditEntry[]): Promise<Map<string, string>> {
  const collect = (field: string) =>
    Array.from(
      new Set(
        entries
          .filter((e) => e.field_name === field)
          .flatMap((e) => [e.old_value, e.new_value])
          .filter((v): v is string => looksLikeUuid(v)),
      ),
    );

  const employeeIds = collect("assigned_to");
  const machineIds = collect("machine_id");
  const clientIds = collect("client_id");
  const locationIds = collect("client_location_id");
  const contractIds = collect("contract_id");

  const map = new Map<string, string>();

  const tasks: Promise<void>[] = [];

  if (employeeIds.length) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("employees")
          .select("id, first_name, last_name")
          .in("id", employeeIds);
        (data ?? []).forEach((r: any) =>
          map.set(r.id, `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() || r.id.slice(0, 8)),
        );
      })(),
    );
  }
  if (machineIds.length) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("machines")
          .select("id, serial_number, brand, model")
          .in("id", machineIds);
        (data ?? []).forEach((r: any) =>
          map.set(
            r.id,
            [r.brand, r.model, r.serial_number ? `S/N ${r.serial_number}` : null]
              .filter(Boolean)
              .join(" ") || r.id.slice(0, 8),
          ),
        );
      })(),
    );
  }
  if (clientIds.length) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("clients")
          .select("id, business_name")
          .in("id", clientIds);
        (data ?? []).forEach((r: any) =>
          map.set(r.id, r.business_name ?? r.id.slice(0, 8)),
        );
      })(),
    );
  }
  if (locationIds.length) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("client_locations")
          .select("id, location_name, address, city")
          .in("id", locationIds);
        (data ?? []).forEach((r: any) =>
          map.set(
            r.id,
            r.location_name ??
              [r.address, r.city].filter(Boolean).join(", ") ??
              r.id.slice(0, 8),
          ),
        );
      })(),
    );
  }
  if (contractIds.length) {
    tasks.push(
      (async () => {
        const { data } = await supabase
          .from("contracts")
          .select("id, contract_number")
          .in("id", contractIds);
        (data ?? []).forEach((r: any) =>
          map.set(r.id, r.contract_number ?? r.id.slice(0, 8)),
        );
      })(),
    );
  }

  await Promise.all(tasks);
  return map;
}

function formatValue(field: string, value: string | null, lookups: Map<string, string>): string {
  if (value === null || value === "") return "—";
  switch (field) {
    case "priority":
      return labelFromEnum(PRIORITY_LABELS, value);
    case "status":
      return labelFromEnum(STATUS_LABELS, value);
    case "intervention_type":
      return labelFromEnum(INTERVENTION_TYPE_LABELS, value);
    case "ticket_type":
      return labelFromEnum(TICKET_TYPE_LABELS, value);
    case "assigned_to":
    case "machine_id":
    case "client_id":
    case "client_location_id":
    case "contract_id":
      return lookups.get(value) ?? truncate(value, 12);
    case "description":
    case "notes":
    case "subject":
      return truncate(value, 80);
    default:
      return truncate(value, 80);
  }
}

export interface EditEntry {
  id: string;
  ticket_id: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  edited_by: string | null;
  edited_by_email: string | null;
  created_at: string;
}

export interface SummarizedChange {
  field: string;
  label: string;
  oldDisplay: string;
  newDisplay: string;
  editedAt: string;
  editedByEmail: string | null;
  editedByName: string;
}

/**
 * Trasforma una lista di edit entries in un riassunto human-readable.
 * Risolve in batch tutti i lookup necessari (employees, machines, ecc.).
 */
export async function summarizeChanges(entries: EditEntry[]): Promise<SummarizedChange[]> {
  if (entries.length === 0) return [];
  const lookups = await resolveLookups(entries);
  return entries.map((e) => ({
    field: e.field_name,
    label: TICKET_FIELD_LABELS[e.field_name] ?? e.field_name,
    oldDisplay: formatValue(e.field_name, e.old_value, lookups),
    newDisplay: formatValue(e.field_name, e.new_value, lookups),
    editedAt: e.created_at,
    editedByEmail: e.edited_by_email,
    editedByName: (e.edited_by_email ?? "responsabile").split("@")[0] || "responsabile",
  }));
}

/**
 * Versione sincrona (no lookup): utile per render veloci in fallback.
 */
export function summarizeChangesSync(entries: EditEntry[]): SummarizedChange[] {
  const lookups = new Map<string, string>();
  return entries.map((e) => ({
    field: e.field_name,
    label: TICKET_FIELD_LABELS[e.field_name] ?? e.field_name,
    oldDisplay: formatValue(e.field_name, e.old_value, lookups),
    newDisplay: formatValue(e.field_name, e.new_value, lookups),
    editedAt: e.created_at,
    editedByEmail: e.edited_by_email,
    editedByName: (e.edited_by_email ?? "responsabile").split("@")[0] || "responsabile",
  }));
}