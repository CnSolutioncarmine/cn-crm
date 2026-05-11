import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { AlertTriangle, AlertCircle } from "lucide-react";
import { PlanningTicketTooltip } from "./PlanningTicketTooltip";
import { PlanningTimerButton } from "./PlanningTimerButton";
import { PlanningConflictIndicator } from "./PlanningConflictIndicator";
import type { PlanningTicket } from "./PlanningGrid";

interface PlanningTicketBlockProps {
  ticket: PlanningTicket;
  topPx: number;
  heightPx: number;
  colorClass: string;
  overlapOffset?: number;
  onContextMenu: (e: React.MouseEvent) => void;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onResizeStart?: (e: React.MouseEvent) => void;
  isSelected?: boolean;
  isJustDropped?: boolean;
  hasConflict?: boolean;
  conflictDetails?: string;
  suggestedSlot?: string;
  onAutoMoveToSlot?: () => void;
}

const priorityIndicator: Record<string, { color: string; icon?: boolean }> = {
  bassa: { color: "bg-green-400" },
  normale: { color: "bg-blue-400" },
  alta: { color: "bg-orange-400" },
  fermo_macchina: { color: "bg-red-500", icon: true },
};

const priorityDotColors: Record<string, string> = {
  bassa: "#4ade80",
  normale: "#60a5fa",
  alta: "#fb923c",
  fermo_macchina: "#ef4444",
};

export function PlanningTicketBlock({
  ticket,
  topPx,
  heightPx,
  colorClass,
  overlapOffset = 0,
  onContextMenu,
  onClick,
  onDragStart,
  onDragEnd,
  onResizeStart,
  isSelected,
  isJustDropped,
  hasConflict,
  conflictDetails,
  suggestedSlot,
  onAutoMoveToSlot,
}: PlanningTicketBlockProps) {
  const [isDragging, setIsDragging] = useState(false);
  const ghostRef = useRef<HTMLDivElement | null>(null);

  const startTime = ticket.scheduled_time?.slice(0, 5) || "—";
  const endTime = ticket.scheduled_end_time?.slice(0, 5) || "";
  const isCompact = heightPx < 40;
  const slaAtRisk = ticket.sla_breached || ticket.sla_response_breached;
  const prio = priorityIndicator[ticket.priority];

  // Cleanup ghost element on unmount
  useEffect(() => {
    return () => {
      if (ghostRef.current) {
        document.body.removeChild(ghostRef.current);
        ghostRef.current = null;
      }
    };
  }, []);

  const handleDragStart = (e: React.DragEvent) => {
    setIsDragging(true);

    // Create custom drag ghost
    const ghost = document.createElement("div");
    ghost.style.cssText = "position:fixed;top:-1000px;left:-1000px;padding:6px 10px;border-radius:6px;background:#1e293b;color:#fff;font-size:11px;font-family:sans-serif;white-space:nowrap;display:flex;align-items:center;gap:6px;box-shadow:0 4px 12px rgba(0,0,0,0.3);z-index:9999;pointer-events:none;";
    
    // Priority dot
    const dot = document.createElement("div");
    dot.style.cssText = `width:8px;height:8px;border-radius:50%;background:${priorityDotColors[ticket.priority] || "#9ca3af"};flex-shrink:0;`;
    ghost.appendChild(dot);

    // Client name
    const name = document.createElement("span");
    name.style.fontWeight = "700";
    name.textContent = ticket.client_name;
    ghost.appendChild(name);

    // Time
    const time = document.createElement("span");
    time.style.opacity = "0.7";
    time.textContent = startTime !== "—" ? ` ${startTime}` : "";
    ghost.appendChild(time);

    document.body.appendChild(ghost);
    ghostRef.current = ghost;

    e.dataTransfer.setDragImage(ghost, 12, 12);

    // Forward to parent handler
    onDragStart(e);

    // Remove ghost after a frame (browser has captured it)
    requestAnimationFrame(() => {
      if (ghostRef.current) {
        document.body.removeChild(ghostRef.current);
        ghostRef.current = null;
      }
    });
  };

  const handleDragEnd = () => {
    setIsDragging(false);
    onDragEnd?.();
  };

  return (
    <PlanningTicketTooltip ticket={ticket}>
      <div
        draggable
        tabIndex={-1}
        onMouseDown={(e) => {
          // Prevent scroll jump when clicking absolute-positioned elements in overflow container
          e.stopPropagation();
        }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onContextMenu={(e) => { e.stopPropagation(); onContextMenu(e); }}
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); onClick(); }}
        className={cn(
          "absolute rounded-sm border-l-[3px] cursor-grab",
          "text-white text-[10px] leading-tight overflow-hidden",
          "hover:brightness-110 hover:shadow-md transition-all",
          "select-none z-10 group",
          overlapOffset > 0 && "border border-dashed border-red-400",
          hasConflict && "ring-1 ring-red-500/60",
          isSelected && "ring-2 ring-primary ring-offset-1",
          isDragging && "opacity-40 cursor-grabbing",
          isJustDropped && "animate-in zoom-in-95 fade-in duration-300",
          colorClass
        )}
        style={{
          top: topPx,
          height: heightPx,
          left: `${2 + overlapOffset * 8}px`,
          right: `${2 + overlapOffset * 4}px`,
        }}
        title={`${ticket.client_name}\n${ticket.subject}\n${startTime}${endTime ? `-${endTime}` : ""}`}
      >
        <div className="px-1 py-0.5 h-full flex flex-col justify-start relative">
          {/* Conflict indicator */}
          {hasConflict && conflictDetails && (
            <PlanningConflictIndicator
              conflictDetails={conflictDetails}
              suggestedSlot={suggestedSlot}
              onAutoMove={onAutoMoveToSlot}
            />
          )}
          <div className="flex items-center gap-0.5">
            {prio && (
              prio.icon
                ? <AlertCircle className="h-3 w-3 text-red-200 shrink-0" />
                : <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", prio.color)} />
            )}
            <div className="font-bold truncate flex-1">{ticket.client_name}</div>
            {slaAtRisk && <AlertTriangle className="h-3 w-3 text-yellow-300 shrink-0" />}
            <PlanningTimerButton ticketId={ticket.id} employeeId={ticket.assigned_to} compact={isCompact} />
          </div>
          {!isCompact && (
            <>
              <div className="truncate opacity-90">
                {startTime}{endTime ? `-${endTime}` : ""}
              </div>
              {heightPx > 50 && (
                <div className="truncate opacity-80">
                  {ticket.ticket_type === "on_site" ? "★ ON-S" :
                   ticket.ticket_type === "laboratory" ? "★ LAB" :
                   ticket.ticket_type === "remote" ? "★ REM" : ""}
                  {ticket.installation_address && (
                    <span className="ml-1">{ticket.installation_address.split(",")[0]}</span>
                  )}
                </div>
              )}
              {heightPx > 70 && ticket.subject && (
                <div className="truncate opacity-70 mt-auto">
                  {ticket.subject}
                </div>
              )}
            </>
          )}
        </div>
        {/* Resize handle */}
        {onResizeStart && heightPx >= 30 && (
          <div
            className="absolute bottom-0 left-0 right-0 h-2 cursor-s-resize opacity-0 group-hover:opacity-100 bg-black/20 rounded-b-sm"
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onResizeStart(e);
            }}
          />
        )}
      </div>
    </PlanningTicketTooltip>
  );
}
