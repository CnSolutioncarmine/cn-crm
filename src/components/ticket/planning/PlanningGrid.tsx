import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import { format, startOfWeek, addDays, isToday } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { PlanningTicketBlock } from "./PlanningTicketBlock";
import { PlanningContextMenu } from "./PlanningContextMenu";
import { PlanningTicketPopup } from "./PlanningTicketPopup";
import { PlanningEmptySlotMenu, type EmptySlotPreset } from "./PlanningEmptySlotMenu";
import { PlanningCurrentTimeLine } from "./PlanningCurrentTimeLine";
import type { PlanningFilterState } from "./PlanningFilters";

export interface PlanningTechnician {
  id: string;
  name: string;
}

export interface PlanningTicket {
  id: string;
  ticket_number: string;
  subject: string;
  status: string;
  priority: string;
  scheduled_date: string;
  scheduled_time: string | null;
  scheduled_end_time: string | null;
  estimated_duration_minutes: number;
  assigned_to: string | null;
  client_name: string;
  client_phone: string | null;
  machine_model: string | null;
  machine_serial: string | null;
  machine_id: string | null;
  machine_brand: string | null;
  ticket_type: string | null;
  ticket_category: string | null;
  installation_address: string | null;
  resolution_notes: string | null;
  description: string | null;
  notes: string | null;
  requester_name: string | null;
  requester_phone: string | null;
  billable: boolean | null;
  billing_status: string | null;
  contract_id: string | null;
  contract_number: string | null;
  contract_type: string | null;
  channel: string | null;
  sla_due_at: string | null;
  sla_response_due_at: string | null;
  sla_breached: boolean | null;
  sla_response_breached: boolean | null;
}

interface PlanningGridProps {
  currentDate: Date;
  viewMode: "day" | "week";
  technicians: PlanningTechnician[];
  tickets: PlanningTicket[];
  onTicketClick: (ticket: PlanningTicket) => void;
  onTicketDrop: (ticketId: string, techId: string, date: string, time: string) => void;
  onStatusChange: (ticketId: string, newStatus: string) => void;
  onEmptySlotAction?: (techId: string, date: string, time: string, preset: EmptySlotPreset) => void;
  onEmptySlotClick?: (techId: string, date: string, time: string) => void;
  onResizeTicket?: (ticketId: string, newEndTime: string) => void;
  onDuplicate?: (ticketId: string) => void;
  onReschedule?: (ticketId: string, newDate: string) => void;
  onQuickNote?: (ticketId: string, note: string) => void;
  zoomLevel?: number;
  filters?: PlanningFilterState;
  companyId?: string;
  viewDensity?: "compact" | "normal" | "expanded";
  selectedTicketIds?: Set<string>;
  onTicketSelect?: (ticketId: string, ctrlKey: boolean) => void;
}

const HOUR_START = 7;
const HOUR_END = 19;
const COL_MIN_WIDTH = 140;
const COL_MIN_WIDTH_MOBILE = 110;

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function roundTo15(mins: number): number {
  return Math.round(mins / 15) * 15;
}

export function PlanningGrid({
  currentDate,
  viewMode,
  technicians,
  tickets,
  onTicketClick,
  onTicketDrop,
  onStatusChange,
  onEmptySlotAction,
  onEmptySlotClick,
  onResizeTicket,
  onDuplicate,
  onReschedule,
  onQuickNote,
  zoomLevel = 60,
  filters,
  companyId,
  viewDensity = "normal",
  selectedTicketIds,
  onTicketSelect,
}: PlanningGridProps) {
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; ticket: PlanningTicket } | null>(null);
  const [emptySlotMenu, setEmptySlotMenu] = useState<{ x: number; y: number; techId: string; date: string; time: string } | null>(null);
  const [popupTicket, setPopupTicket] = useState<PlanningTicket | null>(null);
  const [dragTicketId, setDragTicketId] = useState<string | null>(null);
  const [dragHover, setDragHover] = useState<{ colIndex: number; snapMinute: number } | null>(null);
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  // Detect mobile
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const colWidth = isMobile ? COL_MIN_WIDTH_MOBILE : COL_MIN_WIDTH;
  const densityMultiplier = viewDensity === "compact" ? 0.6 : viewDensity === "expanded" ? 1.5 : 1;
  const slotHeight = Math.round((zoomLevel === 15 ? 30 : zoomLevel === 30 ? 40 : 60) * densityMultiplier);

  const days = useMemo(() => {
    if (viewMode === "day") return [currentDate];
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    return Array.from({ length: 5 }, (_, i) => addDays(weekStart, i));
  }, [currentDate, viewMode]);

  const hours = useMemo(() =>
    Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i),
    []
  );

  // Sub-slot labels for zoom
  const subSlotLabels = useMemo(() => {
    if (zoomLevel >= 60) return [];
    const labels: string[] = [];
    for (let h = HOUR_START; h < HOUR_END; h++) {
      if (zoomLevel === 30) {
        labels.push(`${String(h).padStart(2, "0")}:30`);
      } else if (zoomLevel === 15) {
        labels.push(`${String(h).padStart(2, "0")}:15`);
        labels.push(`${String(h).padStart(2, "0")}:30`);
        labels.push(`${String(h).padStart(2, "0")}:45`);
      }
    }
    return labels;
  }, [zoomLevel]);

  const columns = useMemo(() => {
    const cols: { day: Date; tech: PlanningTechnician; dayIndex: number; techIndex: number }[] = [];
    days.forEach((day, di) => {
      technicians.forEach((tech, ti) => {
        cols.push({ day, tech, dayIndex: di, techIndex: ti });
      });
    });
    return cols;
  }, [days, technicians]);

  // Filter tickets
  const filteredTickets = useMemo(() => {
    if (!filters) return tickets;
    return tickets.filter((t) => {
      if (filters.statuses.length > 0 && !filters.statuses.includes(t.status)) return false;
      if (filters.types.length > 0 && !filters.types.includes(t.ticket_type || "")) return false;
      if (filters.priorities.length > 0 && !filters.priorities.includes(t.priority)) return false;
      return true;
    });
  }, [tickets, filters]);

  const getTicketsForSlot = useCallback((day: Date, techId: string) => {
    const dayStr = format(day, "yyyy-MM-dd");
    return filteredTickets.filter(
      (t) => t.scheduled_date === dayStr && t.assigned_to === techId
    );
  }, [filteredTickets]);

  // Overlap detection for a set of tickets
  const getOverlapIndex = useCallback((ticketList: PlanningTicket[], ticket: PlanningTicket): number => {
    const tStart = ticket.scheduled_time ? timeToMinutes(ticket.scheduled_time) : HOUR_START * 60;
    const tEnd = ticket.scheduled_end_time ? timeToMinutes(ticket.scheduled_end_time) : tStart + 60;
    let overlapIdx = 0;
    for (const other of ticketList) {
      if (other.id === ticket.id) break;
      const oStart = other.scheduled_time ? timeToMinutes(other.scheduled_time) : HOUR_START * 60;
      const oEnd = other.scheduled_end_time ? timeToMinutes(other.scheduled_end_time) : oStart + 60;
      if (tStart < oEnd && tEnd > oStart) overlapIdx++;
    }
    return overlapIdx;
  }, []);

  // Conflict detection: check if a ticket overlaps with any other ticket for the same tech/day
  const getConflictInfo = useCallback((ticketList: PlanningTicket[], ticket: PlanningTicket): { hasConflict: boolean; details: string; suggestedSlot?: string } => {
    const tStart = ticket.scheduled_time ? timeToMinutes(ticket.scheduled_time) : HOUR_START * 60;
    const tEnd = ticket.scheduled_end_time ? timeToMinutes(ticket.scheduled_end_time) : tStart + 60;
    const conflicts: string[] = [];

    for (const other of ticketList) {
      if (other.id === ticket.id) continue;
      const oStart = other.scheduled_time ? timeToMinutes(other.scheduled_time) : HOUR_START * 60;
      const oEnd = other.scheduled_end_time ? timeToMinutes(other.scheduled_end_time) : oStart + 60;
      if (tStart < oEnd && tEnd > oStart) {
        conflicts.push(`${minutesToTime(oStart)}-${minutesToTime(oEnd)} (${other.client_name})`);
      }
    }

    if (conflicts.length === 0) return { hasConflict: false, details: "" };

    // Find a free slot
    const sorted = ticketList
      .filter(t => t.id !== ticket.id)
      .map(t => ({
        start: t.scheduled_time ? timeToMinutes(t.scheduled_time) : HOUR_START * 60,
        end: t.scheduled_end_time ? timeToMinutes(t.scheduled_end_time) : (t.scheduled_time ? timeToMinutes(t.scheduled_time) + 60 : HOUR_START * 60 + 60),
      }))
      .sort((a, b) => a.start - b.start);

    const duration = tEnd - tStart;
    let suggestedSlot: string | undefined;

    // Check gap before first ticket
    if (sorted.length > 0 && sorted[0].start - HOUR_START * 60 >= duration) {
      suggestedSlot = `${minutesToTime(HOUR_START * 60)}-${minutesToTime(HOUR_START * 60 + duration)}`;
    } else {
      // Check gaps between tickets
      for (let i = 0; i < sorted.length - 1; i++) {
        const gapStart = sorted[i].end;
        const gapEnd = sorted[i + 1].start;
        if (gapEnd - gapStart >= duration) {
          suggestedSlot = `${minutesToTime(gapStart)}-${minutesToTime(gapStart + duration)}`;
          break;
        }
      }
      // Check after last ticket
      if (!suggestedSlot && sorted.length > 0) {
        const afterLast = sorted[sorted.length - 1].end;
        if (HOUR_END * 60 - afterLast >= duration) {
          suggestedSlot = `${minutesToTime(afterLast)}-${minutesToTime(afterLast + duration)}`;
        }
      }
    }

    return {
      hasConflict: true,
      details: `Sovrapposto con: ${conflicts.join(", ")}`,
      suggestedSlot,
    };
  }, []);

  const handleContextMenu = (e: React.MouseEvent, ticket: PlanningTicket) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, ticket });
  };

  const handleEmptyContextMenu = (e: React.MouseEvent, day: Date, techId: string, hour: number) => {
    e.preventDefault();
    setEmptySlotMenu({
      x: e.clientX,
      y: e.clientY,
      techId,
      date: format(day, "yyyy-MM-dd"),
      time: `${String(hour).padStart(2, "0")}:00`,
    });
  };

  // Left-click on empty cell
  const handleEmptySlotLeftClick = (e: React.MouseEvent, day: Date, techId: string, hour: number) => {
    // Calculate precise time from Y offset
    const cell = e.currentTarget as HTMLElement;
    const rect = cell.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const minuteOffset = (offsetY / slotHeight) * 60;
    const totalMin = roundTo15(hour * 60 + minuteOffset);
    const time = minutesToTime(totalMin);

    if (onEmptySlotClick) {
      onEmptySlotClick(techId, format(day, "yyyy-MM-dd"), time);
    }
  };

  const handleDragStart = (e: React.DragEvent, ticketId: string) => {
    setDragTicketId(ticketId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", ticketId);
  };

  const calcSnapMinute = (e: React.DragEvent, hour: number): number => {
    const cell = e.currentTarget as HTMLElement;
    const rect = cell.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const minuteOffset = (offsetY / slotHeight) * 60;
    return roundTo15(hour * 60 + minuteOffset);
  };

  // Precise drop with Y offset
  const handleDrop = (e: React.DragEvent, day: Date, techId: string, hour: number) => {
    e.preventDefault();
    const ticketId = e.dataTransfer.getData("text/plain") || dragTicketId;
    if (ticketId) {
      const totalMin = calcSnapMinute(e, hour);
      const timeStr = minutesToTime(totalMin);
      onTicketDrop(ticketId, techId, format(day, "yyyy-MM-dd"), timeStr);
      setJustDroppedId(ticketId);
      setTimeout(() => setJustDroppedId(null), 600);
    }
    setDragTicketId(null);
    setDragHover(null);
  };

  const handleDragOver = (e: React.DragEvent, colIndex: number, hour: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragTicketId || e.dataTransfer.types.includes("text/plain")) {
      const snapMinute = calcSnapMinute(e, hour);
      setDragHover((prev) =>
        prev?.colIndex === colIndex && prev?.snapMinute === snapMinute ? prev : { colIndex, snapMinute }
      );
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    // Only clear if actually leaving the cell (not entering a child)
    const related = e.relatedTarget as Node | null;
    if (related && (e.currentTarget as HTMLElement).contains(related)) return;
    setDragHover(null);
  };

  // Resize handler
  const handleResizeStart = (ticket: PlanningTicket) => (e: React.MouseEvent) => {
    if (!onResizeTicket) return;
    const startY = e.clientY;
    const startEnd = ticket.scheduled_end_time ? timeToMinutes(ticket.scheduled_end_time)
      : (ticket.scheduled_time ? timeToMinutes(ticket.scheduled_time) + 60 : HOUR_START * 60 + 60);

    const onMouseMove = (ev: MouseEvent) => {
      const deltaY = ev.clientY - startY;
      const deltaMin = (deltaY / slotHeight) * 60;
      const newEnd = roundTo15(Math.max(startEnd + deltaMin, (ticket.scheduled_time ? timeToMinutes(ticket.scheduled_time) : HOUR_START * 60) + 15));
      // Update visually via a data attribute (we'll commit on mouseUp)
      document.body.style.cursor = "s-resize";
      (e.target as HTMLElement).closest("[data-ticket-id]")?.setAttribute("data-resize-end", String(newEnd));
    };

    const onMouseUp = (ev: MouseEvent) => {
      document.body.style.cursor = "";
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
      const deltaY = ev.clientY - startY;
      const deltaMin = (deltaY / slotHeight) * 60;
      const newEnd = roundTo15(Math.max(startEnd + deltaMin, (ticket.scheduled_time ? timeToMinutes(ticket.scheduled_time) : HOUR_START * 60) + 15));
      onResizeTicket(ticket.id, minutesToTime(newEnd));
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  };

  const statusColors: Record<string, string> = {
    aperto: "bg-blue-500/80 border-blue-600",
    open: "bg-blue-500/80 border-blue-600",
    in_lavorazione: "bg-amber-500/80 border-amber-600",
    in_progress: "bg-amber-500/80 border-amber-600",
    in_attesa_ricambi: "bg-orange-400/80 border-orange-500",
    waiting_parts: "bg-orange-400/80 border-orange-500",
    assegnato: "bg-indigo-500/80 border-indigo-600",
    scheduled: "bg-indigo-500/80 border-indigo-600",
    chiuso: "bg-emerald-500/80 border-emerald-600",
    closed: "bg-emerald-500/80 border-emerald-600",
    risolto: "bg-green-500/80 border-green-600",
    resolved: "bg-green-500/80 border-green-600",
  };

  return (
    <div className="relative border rounded-lg bg-card overflow-hidden">
      <div className="overflow-auto w-full" style={{ maxHeight: "calc(100vh - 300px)" }}>
        <div ref={gridRef} className="relative min-w-fit">
          {/* Header */}
          <div className="sticky top-0 z-20 bg-card border-b">
            <div className="flex">
              <div className="w-10 sm:w-16 shrink-0 border-r bg-muted/50 sticky left-0 z-30" />
              {days.map((day, di) => (
                <div
                  key={di}
                  className={cn(
                    "flex-1 text-center py-1.5 border-r font-semibold text-sm",
                    isToday(day) && "bg-primary/10 text-primary"
                  )}
                  style={{ minWidth: technicians.length * colWidth }}
                >
                  {format(day, "EEE d MMM", { locale: it })}
                </div>
              ))}
            </div>
            <div className="flex">
              <div className="w-10 sm:w-16 shrink-0 border-r bg-muted/50 sticky left-0 z-30" />
              {columns.map((col, ci) => (
                <div
                  key={ci}
                  className={cn(
                    "text-center py-1 border-r text-[10px] sm:text-xs font-medium truncate text-muted-foreground px-0.5",
                    isToday(col.day) && "bg-primary/5"
                  )}
                  style={{ minWidth: colWidth, width: colWidth }}
                >
                  {col.tech.name.split(" ")[0]}
                </div>
              ))}
            </div>
          </div>

          {/* Body */}
          <div className="relative">
            <PlanningCurrentTimeLine
              days={days}
              techCount={technicians.length}
              hourStart={HOUR_START}
              hourEnd={HOUR_END}
              slotHeight={slotHeight}
              colMinWidth={colWidth}
            />

            {hours.map((hour) => (
              <div key={hour} className="flex" style={{ height: slotHeight }}>
                <div className="w-10 sm:w-16 shrink-0 border-r bg-muted/30 flex flex-col items-end pr-1 sm:pr-2 pt-0.5 sticky left-0 z-10">
                  <span className="text-[10px] sm:text-xs text-muted-foreground font-mono">
                    {String(hour).padStart(2, "0")}:00
                  </span>
                  {/* Sub-slot labels */}
                  {zoomLevel === 30 && (
                    <span className="text-[9px] text-muted-foreground/60 font-mono mt-auto mb-0.5">
                      {String(hour).padStart(2, "0")}:30
                    </span>
                  )}
                </div>
                {columns.map((col, ci) => {
                  const slotTickets = hour === HOUR_START ? getTicketsForSlot(col.day, col.tech.id) : [];

                  return (
                    <div
                      key={ci}
                      className={cn(
                        "border-r border-b relative group/cell cursor-pointer",
                        isToday(col.day) && "bg-primary/[0.02]",
                        hour % 2 === 0 ? "bg-transparent" : "bg-muted/10"
                      )}
                      style={{ minWidth: colWidth, width: colWidth }}
                      onDragOver={(e) => handleDragOver(e, ci, hour)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, col.day, col.tech.id, hour)}
                      data-empty-cell="true"
                      onClick={(e) => {
                        const cellTickets = getTicketsForSlot(col.day, col.tech.id);
                        const hasTicketHere = cellTickets.some((t) => {
                          const startMin = t.scheduled_time ? timeToMinutes(t.scheduled_time) : HOUR_START * 60;
                          const endMin = t.scheduled_end_time ? timeToMinutes(t.scheduled_end_time) : startMin + 60;
                          return hour * 60 >= startMin && hour * 60 < endMin;
                        });
                        if (!hasTicketHere) handleEmptySlotLeftClick(e, col.day, col.tech.id, hour);
                      }}
                      onContextMenu={(e) => {
                        const cellTickets = getTicketsForSlot(col.day, col.tech.id);
                        const hasTicketHere = cellTickets.some((t) => {
                          const startMin = t.scheduled_time ? timeToMinutes(t.scheduled_time) : HOUR_START * 60;
                          const endMin = t.scheduled_end_time ? timeToMinutes(t.scheduled_end_time) : startMin + 60;
                          return hour * 60 >= startMin && hour * 60 < endMin;
                        });
                        if (!hasTicketHere) handleEmptyContextMenu(e, col.day, col.tech.id, hour);
                      }}
                    >
                      {/* Hover "+" indicator on empty area */}
                      {!dragHover && (
                        <div className="absolute inset-0 z-0 opacity-0 group-hover/cell:opacity-100 transition-opacity pointer-events-none flex items-center justify-center">
                          <div className="w-6 h-6 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
                            <span className="text-primary text-xs font-bold leading-none">+</span>
                          </div>
                        </div>
                      )}

                      {/* Drag hover snap line + preview */}
                      {dragHover && dragHover.colIndex === ci && dragHover.snapMinute >= hour * 60 && dragHover.snapMinute < (hour + 1) * 60 && (
                        (() => {
                          const offsetInSlot = ((dragHover.snapMinute - hour * 60) / 60) * slotHeight;
                          const draggedTicket = dragTicketId ? filteredTickets.find(t => t.id === dragTicketId) : null;
                          const previewDuration = draggedTicket?.estimated_duration_minutes || 60;
                          const previewH = Math.max((previewDuration / 60) * slotHeight, 24);
                          return (
                            <>
                              {/* Snap line */}
                              <div
                                className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                                style={{ top: offsetInSlot }}
                              >
                                <div className="flex-1 border-t-2 border-primary" />
                                <span className="text-[9px] font-bold text-primary bg-primary/10 rounded px-1 ml-0.5 whitespace-nowrap">
                                  {minutesToTime(dragHover.snapMinute)}
                                </span>
                              </div>
                              {/* Preview ghost */}
                              <div
                                className="absolute left-1 right-1 z-10 rounded-sm bg-primary/15 border border-primary/30 pointer-events-none"
                                style={{ top: offsetInSlot, height: previewH }}
                              >
                                {draggedTicket && (
                                  <div className="px-1 py-0.5 text-[9px] font-medium text-primary truncate">
                                    {draggedTicket.client_name}
                                  </div>
                                )}
                              </div>
                            </>
                          );
                        })()
                      )}

                      {/* Cell highlight during drag */}
                      {dragHover && dragHover.colIndex === ci && (
                        <div className="absolute inset-0 bg-primary/5 border border-dashed border-primary/20 pointer-events-none z-0" />
                      )}

                      {/* Sub-slot dividers */}
                      {zoomLevel <= 30 && (
                        <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-muted-foreground/10" />
                      )}
                      {zoomLevel === 15 && (
                        <>
                          <div className="absolute left-0 right-0 top-1/4 border-t border-dashed border-muted-foreground/5" />
                          <div className="absolute left-0 right-0 top-3/4 border-t border-dashed border-muted-foreground/5" />
                        </>
                      )}

                      {hour === HOUR_START && slotTickets.map((ticket) => {
                        const startMin = ticket.scheduled_time
                          ? timeToMinutes(ticket.scheduled_time)
                          : HOUR_START * 60;
                        const endMin = ticket.scheduled_end_time
                          ? timeToMinutes(ticket.scheduled_end_time)
                          : startMin + (ticket.estimated_duration_minutes || 60);
                        const topPx = ((startMin - HOUR_START * 60) / 60) * slotHeight;
                        const heightPx = Math.max(((endMin - startMin) / 60) * slotHeight, 24);
                        const colorClass = statusColors[ticket.status] || "bg-gray-400/80 border-gray-500";
                        const overlapIdx = getOverlapIndex(slotTickets, ticket);

                        const conflictInfo = getConflictInfo(slotTickets, ticket);

                        return (
                          <PlanningTicketBlock
                            key={ticket.id}
                            ticket={ticket}
                            topPx={topPx}
                            heightPx={heightPx}
                            colorClass={colorClass}
                            overlapOffset={overlapIdx}
                            onContextMenu={(e) => handleContextMenu(e, ticket)}
                            onClick={() => {
                              if (onTicketSelect) {
                                // Always handle click — multi-select on ctrl
                              }
                              setPopupTicket(ticket);
                            }}
                            isSelected={selectedTicketIds?.has(ticket.id)}
                            onDragStart={(e) => handleDragStart(e, ticket.id)}
                            onDragEnd={() => setDragTicketId(null)}
                            onResizeStart={onResizeTicket ? handleResizeStart(ticket) : undefined}
                            isJustDropped={justDroppedId === ticket.id}
                            hasConflict={conflictInfo.hasConflict}
                            conflictDetails={conflictInfo.details}
                            suggestedSlot={conflictInfo.suggestedSlot}
                            onAutoMoveToSlot={conflictInfo.suggestedSlot ? () => {
                              const newTime = conflictInfo.suggestedSlot!.split("-")[0];
                              const newEndTime = conflictInfo.suggestedSlot!.split("-")[1];
                              if (onResizeTicket && newEndTime) {
                                onTicketDrop(ticket.id, ticket.assigned_to || "", ticket.scheduled_date, newTime);
                              }
                            } : undefined}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {contextMenu && (
        <PlanningContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          ticket={contextMenu.ticket}
          onClose={() => setContextMenu(null)}
          onStatusChange={onStatusChange}
          onViewDetail={(ticket) => setPopupTicket(ticket)}
          technicians={technicians}
          onDuplicate={onDuplicate}
          onReschedule={onReschedule}
          onQuickNote={onQuickNote}
        />
      )}

      {emptySlotMenu && (
        <PlanningEmptySlotMenu
          x={emptySlotMenu.x}
          y={emptySlotMenu.y}
          techId={emptySlotMenu.techId}
          date={emptySlotMenu.date}
          time={emptySlotMenu.time}
          onClose={() => setEmptySlotMenu(null)}
          onSelect={(preset) => {
            if (onEmptySlotAction) {
              onEmptySlotAction(emptySlotMenu.techId, emptySlotMenu.date, emptySlotMenu.time, preset);
            }
          }}
        />
      )}

      {popupTicket && (
        <PlanningTicketPopup
          ticket={popupTicket}
          onClose={() => setPopupTicket(null)}
          onViewDetail={onTicketClick}
          companyId={companyId || ""}
          technicians={technicians}
        />
      )}
    </div>
  );
}
