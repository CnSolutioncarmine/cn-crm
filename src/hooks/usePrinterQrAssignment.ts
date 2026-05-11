import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  enqueueQrAssignment,
  getQueuedQrAssignmentByMachine,
  type QueuedQrAssignment,
} from "@/lib/offlineDb";

export interface AssignPrinterQrParams {
  short_code: string;
  machine_id: string;
  ticket_id?: string | null;
  force?: boolean;
}

export interface AssignPrinterQrResult {
  ok: boolean;
  reason?:
    | "unauthenticated"
    | "invalid_code"
    | "not_found"
    | "inactive"
    | "machine_not_found"
    | "company_mismatch"
    | "forbidden"
    | "already_assigned"
    | "machine_has_qr";
  qr_label_id?: string;
  short_code?: string;
  machine_id?: string;
  already?: boolean;
  reassigned?: boolean;
  replaced?: boolean;
  replaced_qr?: { id: string; short_code: string } | null;
  existing_qr?: { id: string; short_code: string } | null;
  queued_offline?: boolean;
  current_machine?: {
    id: string;
    brand: string | null;
    model: string | null;
    serial: string | null;
    client_name: string | null;
  };
}

export interface PrinterQrLookupResult {
  found: boolean;
  qr_label_id?: string;
  short_code?: string;
  status?: "libero" | "assegnato" | "disattivo" | "sostituito";
  assigned_machine_id?: string | null;
  conflict?: boolean; // true se assegnato ad un'altra macchina (non quella corrente)
  /** Se sulla MIF target c'è già un altro QR diverso (sostituzione necessaria). */
  replaces_existing?: { id: string; short_code: string } | null;
  current_machine?: {
    id: string;
    brand: string | null;
    model: string | null;
    serial: string | null;
    client_name: string | null;
  } | null;
}

/**
 * Pre-validation lookup for a scanned short_code BEFORE invoking the assign RPC.
 * Used by the UI to detect "already_assigned" upfront and force explicit confirmation
 * from the technician (no silent reassignment).
 */
export function usePrinterQrLookup() {
  return useMutation({
    mutationFn: async ({
      short_code,
      machine_id,
    }: {
      short_code: string;
      machine_id: string;
    }): Promise<PrinterQrLookupResult> => {
      const code = (short_code || "").trim().toUpperCase();
      if (!code) return { found: false };

      const { data: label, error } = await supabase
        .from("printer_qr_labels")
        .select("id, short_code, status, machine_id")
        .ilike("short_code", code)
        .maybeSingle();

      if (error) throw error;
      if (!label) return { found: false };

      const result: PrinterQrLookupResult = {
        found: true,
        qr_label_id: label.id,
        short_code: label.short_code,
        status: label.status as any,
        assigned_machine_id: label.machine_id,
        conflict: false,
        current_machine: null,
      };

      if (label.machine_id && label.machine_id !== machine_id) {
        result.conflict = true;
        const { data: m } = await supabase
          .from("machines")
          .select("id, brand, model, serial_number, clients(company_name)")
          .eq("id", label.machine_id)
          .maybeSingle();
        if (m) {
          result.current_machine = {
            id: m.id,
            brand: m.brand ?? null,
            model: m.model ?? null,
            serial: m.serial_number ?? null,
            client_name: (m as any).clients?.company_name ?? null,
          };
        }
      }

      // Pre-check: la MIF target ha già un altro QR attivo? (sostituzione)
      if (!result.conflict && label.status !== "assegnato") {
        const { data: existing } = await supabase
          .from("printer_qr_labels")
          .select("id, short_code")
          .eq("machine_id", machine_id)
          .eq("status", "assegnato")
          .neq("id", label.id)
          .maybeSingle();
        if (existing) {
          result.replaces_existing = {
            id: existing.id,
            short_code: existing.short_code,
          };
        }
      }
      return result;
    },
  });
}

/**
 * Mutation to assign a printer QR label to a machine via secure RPC.
 */
export function useAssignPrinterQrToMachine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: AssignPrinterQrParams): Promise<AssignPrinterQrResult> => {
      // Offline mode: enqueue and return optimistic ok
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueQrAssignment({
          shortCode: params.short_code.toUpperCase(),
          machineId: params.machine_id,
          ticketId: params.ticket_id ?? null,
          force: !!params.force,
        });
        toast.success(`QR ${params.short_code.toUpperCase()} salvato offline`, {
          description: "Verrà sincronizzato al ritorno della connessione",
        });
        return {
          ok: true,
          short_code: params.short_code.toUpperCase(),
          machine_id: params.machine_id,
          queued_offline: true,
        };
      }

      const { data, error } = await supabase.rpc("assign_printer_qr_to_machine", {
        p_short_code: params.short_code,
        p_machine_id: params.machine_id,
        p_ticket_id: params.ticket_id ?? null,
        p_force: !!params.force,
      } as any);
      if (error) throw error;
      return (data as unknown) as AssignPrinterQrResult;
    },
    onSuccess: (res) => {
      if (res?.ok) {
        qc.invalidateQueries({ queryKey: ["printer-qr-labels"] });
        qc.invalidateQueries({ queryKey: ["printer_qr_for_machine"] });
        qc.invalidateQueries({ queryKey: ["qr_assignment_logs"] });
        qc.invalidateQueries({ queryKey: ["printer_qr_pending_offline"] });
        qc.invalidateQueries({ queryKey: ["machines"] });
        qc.invalidateQueries({ queryKey: ["tickets"] });
      }
    },
    onError: (e: any) => toast.error(e?.message || "Errore associazione QR"),
  });
}

/**
 * Returns the active QR label currently assigned to a machine (if any).
 */
export function useCurrentPrinterQrForMachine(machineId: string | null | undefined) {
  return useQuery({
    queryKey: ["printer_qr_for_machine", machineId],
    enabled: !!machineId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("printer_qr_labels")
        .select("id, short_code, status, assigned_at, assigned_by")
        .eq("machine_id", machineId!)
        .eq("status", "assegnato")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Returns recent QR assignment logs for a machine.
 */
export function useQrAssignmentLogsForMachine(machineId: string | null | undefined, limit = 5) {
  return useQuery({
    queryKey: ["qr_assignment_logs", "machine", machineId, limit],
    enabled: !!machineId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("qr_assignment_logs")
        .select("id, qr_label_id, action, source, assigned_at, assigned_by, ticket_id, notes, previous_qr_label_id")
        .eq("machine_id", machineId)
        .order("assigned_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },
  });
}

export interface QrAssignmentLogReport {
  id: string;
  assigned_at: string;
  action: string;
  source: string | null;
  notes: string | null;
  qr_label_id: string | null;
  qr_short_code: string | null;
  qr_status: string | null;
  previous_qr_short_code: string | null;
  machine_id: string | null;
  machine_brand: string | null;
  machine_model: string | null;
  machine_serial: string | null;
  client_name: string | null;
  location_name: string | null;
  location_city: string | null;
  ticket_id: string | null;
  ticket_number: string | null;
  ticket_subject: string | null;
  ticket_status: string | null;
  ticket_created_at: string | null;
  assigned_by_name: string | null;
}

/**
 * Full QR assignment history for export (single machine OR all machines).
 * Joins QR label, machine, client, location, ticket info in a single query.
 */
export function useQrAssignmentLogsReport(options?: {
  machineId?: string | null;
  enabled?: boolean;
}) {
  const machineId = options?.machineId ?? null;
  const enabled = options?.enabled !== false;
  return useQuery<QrAssignmentLogReport[]>({
    queryKey: ["qr_assignment_logs_report", machineId ?? "all"],
    enabled,
    queryFn: async () => {
      let q = (supabase as any)
        .from("qr_assignment_logs")
        .select("id, assigned_at, action, source, notes, qr_label_id, machine_id, client_id, client_location_id, ticket_id, previous_qr_label_id, assigned_by")
        .order("assigned_at", { ascending: false })
        .limit(5000);
      if (machineId) q = q.eq("machine_id", machineId);
      const { data: rows, error } = await q;
      if (error) throw error;
      const logs = (rows || []) as any[];
      if (logs.length === 0) return [];

      const uniq = (a: (string | null | undefined)[]) =>
        Array.from(new Set(a.filter((x): x is string => !!x)));
      const labelIds = uniq([
        ...logs.map((l) => l.qr_label_id),
        ...logs.map((l) => l.previous_qr_label_id),
      ]);
      const machineIds = uniq(logs.map((l) => l.machine_id));
      const clientIds = uniq(logs.map((l) => l.client_id));
      const locationIds = uniq(logs.map((l) => l.client_location_id));
      const ticketIds = uniq(logs.map((l) => l.ticket_id));
      const userIds = uniq(logs.map((l) => l.assigned_by));

      const [labels, machines, clients, locations, tickets, employees] = await Promise.all([
        labelIds.length
          ? supabase.from("printer_qr_labels").select("id, short_code, status").in("id", labelIds)
          : Promise.resolve({ data: [], error: null }),
        machineIds.length
          ? supabase.from("machines").select("id, brand, model, serial_number").in("id", machineIds)
          : Promise.resolve({ data: [], error: null }),
        clientIds.length
          ? supabase.from("clients").select("id, company_name").in("id", clientIds)
          : Promise.resolve({ data: [], error: null }),
        locationIds.length
          ? supabase.from("client_locations").select("id, location_name, city").in("id", locationIds)
          : Promise.resolve({ data: [], error: null }),
        ticketIds.length
          ? supabase.from("tickets").select("id, ticket_number, subject, status, created_at").in("id", ticketIds)
          : Promise.resolve({ data: [], error: null }),
        userIds.length
          ? supabase.from("employees").select("user_id, first_name, last_name").in("user_id", userIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const lblMap = new Map<string, any>((labels.data || []).map((x: any) => [x.id, x]));
      const machMap = new Map<string, any>((machines.data || []).map((x: any) => [x.id, x]));
      const cliMap = new Map<string, any>((clients.data || []).map((x: any) => [x.id, x]));
      const locMap = new Map<string, any>((locations.data || []).map((x: any) => [x.id, x]));
      const tktMap = new Map<string, any>((tickets.data || []).map((x: any) => [x.id, x]));
      const empMap = new Map<string, any>((employees.data || []).map((x: any) => [x.user_id, x]));

      return logs.map((r): QrAssignmentLogReport => {
        const lbl = r.qr_label_id ? lblMap.get(r.qr_label_id) : null;
        const prev = r.previous_qr_label_id ? lblMap.get(r.previous_qr_label_id) : null;
        const m = r.machine_id ? machMap.get(r.machine_id) : null;
        const c = r.client_id ? cliMap.get(r.client_id) : null;
        const loc = r.client_location_id ? locMap.get(r.client_location_id) : null;
        const t = r.ticket_id ? tktMap.get(r.ticket_id) : null;
        const emp = r.assigned_by ? empMap.get(r.assigned_by) : null;
        const fullName = emp ? [emp.first_name, emp.last_name].filter(Boolean).join(" ").trim() : "";
        return {
          id: r.id,
          assigned_at: r.assigned_at,
          action: r.action,
          source: r.source ?? null,
          notes: r.notes ?? null,
          qr_label_id: r.qr_label_id ?? null,
          qr_short_code: lbl?.short_code ?? null,
          qr_status: lbl?.status ?? null,
          previous_qr_short_code: prev?.short_code ?? null,
          machine_id: r.machine_id ?? null,
          machine_brand: m?.brand ?? null,
          machine_model: m?.model ?? null,
          machine_serial: m?.serial_number ?? null,
          client_name: c?.company_name ?? null,
          location_name: loc?.location_name ?? null,
          location_city: loc?.city ?? null,
          ticket_id: r.ticket_id ?? null,
          ticket_number: t?.ticket_number ?? null,
          ticket_subject: t?.subject ?? null,
          ticket_status: t?.status ?? null,
          ticket_created_at: t?.created_at ?? null,
          assigned_by_name: fullName || null,
        };
      });
    },
  });
}

/**
 * Returns the most recent offline-queued QR assignment for this machine, if any.
 * Used by the UI to show a "pending sync" banner after the technician scans
 * a QR while offline.
 */
export function usePendingOfflineQrForMachine(machineId: string | null | undefined) {
  return useQuery<QueuedQrAssignment | null>({
    queryKey: ["printer_qr_pending_offline", machineId],
    enabled: !!machineId,
    queryFn: async () => {
      if (!machineId) return null;
      try {
        return await getQueuedQrAssignmentByMachine(machineId);
      } catch {
        return null;
      }
    },
    refetchInterval: 5000,
  });
}
