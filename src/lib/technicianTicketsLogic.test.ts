import { describe, it, expect } from "vitest";
import {
  applyParentScheduleInheritance,
  deduplicateLogAndActivities,
  isTicketForToday,
  buildTodayList,
  localTodayString,
  type ParentInfo,
  type TestTicket,
} from "./technicianTicketsLogic";

const TODAY = localTodayString();

function parentsMap(parents: Partial<ParentInfo>[]): Map<string, ParentInfo> {
  const m = new Map<string, ParentInfo>();
  parents.forEach((p) => {
    m.set(p.id!, {
      id: p.id!,
      ticket_number: p.ticket_number,
      subject: p.subject,
      status: p.status,
      scheduled_date: p.scheduled_date ?? null,
      scheduled_time: p.scheduled_time ?? null,
      appointment_confirmed: p.appointment_confirmed ?? null,
      appointment_notes: p.appointment_notes ?? null,
    });
  });
  return m;
}

describe("applyParentScheduleInheritance", () => {
  it("inherits parent LOG schedule onto unscheduled child activity", () => {
    const parents = parentsMap([
      { id: "log-1", ticket_number: "L00068/2026", scheduled_date: TODAY, scheduled_time: "09:00" },
    ]);
    const tickets: TestTicket[] = [
      { id: "act-1", ticket_category: "attivita", parent_ticket_id: "log-1", status: "assegnato" },
    ];
    const out = applyParentScheduleInheritance(tickets, parents);
    expect(out[0].scheduled_date).toBe(TODAY);
    expect(out[0].scheduled_time).toBe("09:00");
    expect(out[0].schedule_inherited_from_parent).toBe(true);
    expect(out[0].parent_log?.id).toBe("log-1");
  });

  it("keeps own activity schedule and does not flag inherited", () => {
    const parents = parentsMap([
      { id: "log-1", scheduled_date: "2026-01-01" },
    ]);
    const tickets: TestTicket[] = [
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "assegnato",
        scheduled_date: TODAY,
      },
    ];
    const out = applyParentScheduleInheritance(tickets, parents);
    expect(out[0].scheduled_date).toBe(TODAY);
    expect(out[0].schedule_inherited_from_parent).toBe(false);
  });

  it("leaves LOGs untouched", () => {
    const parents = parentsMap([]);
    const tickets: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
    ];
    const out = applyParentScheduleInheritance(tickets, parents);
    expect(out[0]).toEqual(tickets[0]);
  });
});

describe("deduplicateLogAndActivities", () => {
  it("keeps the LOG and hides the activity when only the LOG has the schedule", () => {
    // Real-world case: L00068/2026 scheduled today + child activity with no own schedule.
    const parents = parentsMap([{ id: "log-1", scheduled_date: TODAY }]);
    const tickets: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "assegnato",
        scheduled_date: TODAY, // inherited
        schedule_inherited_from_parent: true,
      },
    ];
    const out = deduplicateLogAndActivities(tickets, parents);
    const ids = out.map((t) => t.id).sort();
    expect(ids).toEqual(["log-1"]);
  });

  it("keeps the activity and hides the LOG when the activity has its OWN schedule", () => {
    const parents = parentsMap([{ id: "log-1", scheduled_date: TODAY }]);
    const tickets: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "in_lavorazione",
        scheduled_date: TODAY,
        schedule_inherited_from_parent: false,
      },
    ];
    const out = deduplicateLogAndActivities(tickets, parents);
    expect(out.map((t) => t.id)).toEqual(["act-1"]);
  });

  it("keeps both standalone LOGs and standalone activities without parents", () => {
    const parents = parentsMap([]);
    const tickets: TestTicket[] = [
      { id: "log-solo", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      { id: "act-solo", ticket_category: "attivita", status: "assegnato" },
    ];
    const out = deduplicateLogAndActivities(tickets, parents);
    expect(out.map((t) => t.id).sort()).toEqual(["act-solo", "log-solo"]);
  });

  it("never returns an empty list when at least one record carries the schedule", () => {
    // Regression: previous bug filtered everything out.
    const parents = parentsMap([{ id: "log-1", scheduled_date: TODAY }]);
    const tickets: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "assegnato",
        scheduled_date: TODAY,
        schedule_inherited_from_parent: true,
      },
    ];
    const out = deduplicateLogAndActivities(tickets, parents);
    expect(out.length).toBeGreaterThan(0);
  });
});

describe("isTicketForToday", () => {
  it("includes tickets scheduled today (own date)", () => {
    expect(
      isTicketForToday({
        id: "x",
        ticket_category: "log",
        status: "assegnato",
        scheduled_date: TODAY,
      }),
    ).toBe(true);
  });

  it("includes activities whose parent_log is scheduled today (effective schedule)", () => {
    expect(
      isTicketForToday({
        id: "x",
        ticket_category: "attivita",
        status: "assegnato",
        parent_log: { id: "log-1", scheduled_date: TODAY },
      }),
    ).toBe(true);
  });

  it("includes unscheduled but active tickets", () => {
    expect(
      isTicketForToday({
        id: "x",
        ticket_category: "attivita",
        status: "in_lavorazione",
      }),
    ).toBe(true);
  });

  it("excludes only-aperto tickets without any schedule", () => {
    expect(
      isTicketForToday({
        id: "x",
        ticket_category: "attivita",
        status: "aperto",
      }),
    ).toBe(false);
  });

  it("excludes tickets scheduled on a different day", () => {
    expect(
      isTicketForToday(
        {
          id: "x",
          ticket_category: "log",
          status: "assegnato",
          scheduled_date: "2020-01-01",
        },
        TODAY,
      ),
    ).toBe(false);
  });
});

describe("buildTodayList (integration)", () => {
  it("L00068/2026 scenario: shows the LOG when the child activity has no own schedule", () => {
    const parents = parentsMap([
      { id: "log-68", ticket_number: "L00068/2026", scheduled_date: TODAY, scheduled_time: "09:00" },
    ]);
    const raw: TestTicket[] = [
      {
        id: "log-68",
        ticket_number: "L00068/2026",
        ticket_category: "log",
        status: "assegnato",
        scheduled_date: TODAY,
        scheduled_time: "09:00",
      },
      {
        id: "act-68",
        ticket_number: "A00068/2026",
        ticket_category: "attivita",
        parent_ticket_id: "log-68",
        status: "assegnato",
      },
    ];
    const out = buildTodayList(raw, parents);
    expect(out.map((t) => t.id)).toEqual(["log-68"]);
    expect(out[0].ticket_number).toBe("L00068/2026");
  });

  it("Activity-led scenario: activity scheduled today wins over its parent LOG", () => {
    const parents = parentsMap([{ id: "log-1", scheduled_date: TODAY }]);
    const raw: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "in_lavorazione",
        scheduled_date: TODAY,
      },
    ];
    const out = buildTodayList(raw, parents);
    expect(out.map((t) => t.id)).toEqual(["act-1"]);
  });

  it("never returns an empty 'Oggi' list when something is scheduled today", () => {
    const parents = parentsMap([{ id: "log-1", scheduled_date: TODAY }]);
    const raw: TestTicket[] = [
      { id: "log-1", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-1",
        ticket_category: "attivita",
        parent_ticket_id: "log-1",
        status: "assegnato",
      },
    ];
    const out = buildTodayList(raw, parents);
    expect(out.length).toBeGreaterThan(0);
  });

  it("mixed list: keeps standalone activities + scheduled LOGs + filters out yesterday's tickets", () => {
    const parents = parentsMap([
      { id: "log-today", scheduled_date: TODAY },
      { id: "log-yesterday", scheduled_date: "2020-01-01" },
    ]);
    const raw: TestTicket[] = [
      { id: "log-today", ticket_category: "log", status: "assegnato", scheduled_date: TODAY },
      {
        id: "act-of-today-log",
        ticket_category: "attivita",
        parent_ticket_id: "log-today",
        status: "assegnato",
      },
      { id: "log-yesterday", ticket_category: "log", status: "assegnato", scheduled_date: "2020-01-01" },
      {
        id: "act-of-yesterday-log",
        ticket_category: "attivita",
        parent_ticket_id: "log-yesterday",
        status: "assegnato",
      },
      { id: "act-active-no-schedule", ticket_category: "attivita", status: "in_lavorazione" },
      { id: "act-aperto-no-schedule", ticket_category: "attivita", status: "aperto" },
    ];
    const out = buildTodayList(raw, parents);
    const ids = out.map((t) => t.id).sort();
    expect(ids).toContain("log-today");
    expect(ids).toContain("act-active-no-schedule");
    expect(ids).not.toContain("act-of-today-log"); // hidden because LOG holds the schedule
    expect(ids).not.toContain("log-yesterday");
    expect(ids).not.toContain("act-of-yesterday-log");
    expect(ids).not.toContain("act-aperto-no-schedule");
  });
});