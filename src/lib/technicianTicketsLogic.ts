/**
 * Pure helpers extracted from useTechnicianTickets + TecnicoTicketList,
 * isolated so they can be unit-tested without React/Supabase.
 *
 * They mirror the production logic for:
 *  - inheriting parent-LOG schedule onto child Activities
 *  - deduplicating LOG <-> Activity pairs (showing the one that holds the schedule)
 *  - computing the "Oggi" filter for the technician ticket list
 */

export type TicketCategory = "log" | "attivita";

export interface TestTicket {
  id: string;
  ticket_number?: string;
  ticket_category: TicketCategory;
  parent_ticket_id?: string | null;
  status: string;
  scheduled_date?: string | null;
  scheduled_time?: string | null;
  appointment_confirmed?: boolean | null;
  appointment_notes?: string | null;
  schedule_inherited_from_parent?: boolean;
  parent_log?: {
    id: string;
    ticket_number?: string;
    scheduled_date?: string | null;
    scheduled_time?: string | null;
    appointment_confirmed?: boolean | null;
    appointment_notes?: string | null;
  } | null;
}

export type ParentInfo = {
  id: string;
  ticket_number?: string;
  subject?: string;
  status?: string;
  scheduled_date: string | null;
  scheduled_time: string | null;
  appointment_confirmed: boolean | null;
  appointment_notes: string | null;
};

/**
 * Apply parent-LOG schedule inheritance onto child activities, returning a new
 * list. Marks `schedule_inherited_from_parent = true` when the activity had no
 * own scheduled_date but the parent did.
 */
export function applyParentScheduleInheritance<T extends TestTicket>(
  tickets: T[],
  parents: Map<string, ParentInfo>,
): T[] {
  return tickets.map((t) => {
    if (t.ticket_category !== "attivita" || !t.parent_ticket_id) return t;
    const parent = parents.get(t.parent_ticket_id);
    if (!parent) return t;
    return {
      ...t,
      schedule_inherited_from_parent: !t.scheduled_date && !!parent.scheduled_date,
      scheduled_date: t.scheduled_date ?? parent.scheduled_date ?? null,
      scheduled_time: t.scheduled_time ?? parent.scheduled_time ?? null,
      appointment_confirmed:
        t.appointment_confirmed ?? parent.appointment_confirmed ?? null,
      appointment_notes:
        t.appointment_notes ?? parent.appointment_notes ?? null,
      parent_log: {
        id: parent.id,
        ticket_number: parent.ticket_number,
        scheduled_date: parent.scheduled_date ?? null,
        scheduled_time: parent.scheduled_time ?? null,
        appointment_confirmed: parent.appointment_confirmed ?? null,
        appointment_notes: parent.appointment_notes ?? null,
      },
    };
  });
}

/**
 * Deduplicate LOG <-> Activity pairs.
 *
 * Rules (matching production behaviour):
 *  - If the child Activity has its OWN schedule (or the parent has none): show the Activity, hide the LOG.
 *  - If the LOG has the schedule and the Activity merely inherited it: show the LOG, hide the Activity.
 *    This keeps records like L00068/2026 visible even when an unscheduled child activity exists.
 */
export function deduplicateLogAndActivities<T extends TestTicket>(
  tickets: T[],
  parents: Map<string, ParentInfo>,
): T[] {
  const visibleActivityParentIds = new Set(
    tickets
      .filter((t) => {
        if (t.ticket_category !== "attivita" || !t.parent_ticket_id) return false;
        const parent = parents.get(t.parent_ticket_id);
        return !(parent?.scheduled_date && t.schedule_inherited_from_parent);
      })
      .map((t) => t.parent_ticket_id!),
  );

  return tickets.filter((t) => {
    if (t.ticket_category === "log") {
      return !visibleActivityParentIds.has(t.id);
    }
    if (t.ticket_category === "attivita" && t.parent_ticket_id) {
      const parent = parents.get(t.parent_ticket_id);
      return !(parent?.scheduled_date && t.schedule_inherited_from_parent);
    }
    return true;
  });
}

function getEffectiveSchedule(t: TestTicket) {
  return {
    scheduled_date: t.scheduled_date ?? t.parent_log?.scheduled_date ?? null,
  };
}

/** YYYY-MM-DD in local time (Europe/Rome lives in this same wall clock). */
export function localTodayString(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * "Oggi" filter for the technician list:
 *  - tickets scheduled for today (own date OR inherited from parent LOG), OR
 *  - active tickets with no schedule at all.
 */
export function isTicketForToday(t: TestTicket, today = localTodayString()): boolean {
  const schedule = getEffectiveSchedule(t);
  const isScheduledToday =
    !!schedule.scheduled_date && schedule.scheduled_date.slice(0, 10) === today;
  const isUnscheduledActive =
    !schedule.scheduled_date &&
    ["assegnato", "in_lavorazione", "in_attesa_ricambi"].includes(t.status);
  return isScheduledToday || isUnscheduledActive;
}

/**
 * End-to-end pipeline equivalent to what the hook returns + what the list filters.
 * Useful for integration-style tests.
 */
export function buildTodayList<T extends TestTicket>(
  rawTickets: T[],
  parents: Map<string, ParentInfo>,
  today = localTodayString(),
): T[] {
  const enriched = applyParentScheduleInheritance(rawTickets, parents);
  const deduped = deduplicateLogAndActivities(enriched, parents);
  return deduped.filter((t) => isTicketForToday(t, today));
}