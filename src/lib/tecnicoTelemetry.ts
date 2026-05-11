/**
 * Telemetria app tecnico.
 * Logga eventi chiave in `tecnico_app_events` con fallback offline.
 * Best-effort: i fallimenti non interrompono il flusso utente.
 */

import { supabase } from "@/integrations/supabase/client";

export type TecnicoEventCategory =
  | "session"
  | "ticket"
  | "offline"
  | "sync"
  | "signature"
  | "sos"
  | "navigation"
  | "error"
  | "general";

export interface TecnicoEventInput {
  event_name: string;
  event_category?: TecnicoEventCategory;
  ticket_id?: string | null;
  metadata?: Record<string, unknown>;
}

const APP_VERSION = (import.meta.env.VITE_APP_VERSION as string) || "tecnico-app";
const LOCAL_BUFFER_KEY = "tecnico_event_buffer";
const LOCAL_BUFFER_MAX = 100;

function bufferLocally(payload: Record<string, unknown>) {
  try {
    const raw = localStorage.getItem(LOCAL_BUFFER_KEY);
    const list: unknown[] = raw ? JSON.parse(raw) : [];
    list.push({ ...payload, _bufferedAt: new Date().toISOString() });
    // Cap buffer to avoid unbounded growth
    const trimmed = list.slice(-LOCAL_BUFFER_MAX);
    localStorage.setItem(LOCAL_BUFFER_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function getBufferedEvents(): unknown[] {
  try {
    const raw = localStorage.getItem(LOCAL_BUFFER_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function clearBufferedEvents() {
  try {
    localStorage.removeItem(LOCAL_BUFFER_KEY);
  } catch {
    // ignore
  }
}

/**
 * Logga un evento. Non lancia mai errori.
 */
export async function logTecnicoEvent(input: TecnicoEventInput): Promise<void> {
  const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true;

  const payload = {
    event_name: input.event_name,
    event_category: input.event_category ?? "general",
    ticket_id: input.ticket_id ?? null,
    metadata: input.metadata ?? {},
    is_online: isOnline,
    app_version: APP_VERSION,
    user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
  };

  if (!isOnline) {
    bufferLocally(payload);
    return;
  }

  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData.user?.id ?? null;

    // Prendiamo employee_id dal cache locale (se disponibile)
    let employeeId: string | null = null;
    try {
      const cached = localStorage.getItem("current_employee_id");
      if (cached) employeeId = cached;
    } catch {
      // ignore
    }

    const { error } = await supabase.from("tecnico_app_events").insert([{
      ...payload,
      user_id: userId,
      employee_id: employeeId,
    }] as any);

    if (error) {
      bufferLocally(payload);
    }
  } catch {
    bufferLocally(payload);
  }
}

/**
 * Flush degli eventi bufferizzati offline.
 */
export async function flushBufferedEvents(): Promise<{ flushed: number }> {
  const events = getBufferedEvents();
  if (events.length === 0) return { flushed: 0 };

  try {
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData.user?.id ?? null;
    let employeeId: string | null = null;
    try {
      const cached = localStorage.getItem("current_employee_id");
      if (cached) employeeId = cached;
    } catch {
      // ignore
    }

    const rows = events.map((e: any) => ({
      ...e,
      user_id: userId,
      employee_id: employeeId,
    }));

    const { error } = await supabase.from("tecnico_app_events").insert(rows);
    if (error) return { flushed: 0 };
    clearBufferedEvents();
    return { flushed: rows.length };
  } catch {
    return { flushed: 0 };
  }
}