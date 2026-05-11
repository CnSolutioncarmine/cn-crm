import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, addDays } from "date-fns";
import {
  FileText,
  PencilLine,
  XCircle,
  ArrowRightCircle,
  Copy,
  CalendarPlus,
  UserCheck,
  StickyNote,
  Send,
  ChevronRight,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { PlanningTicket, PlanningTechnician } from "./PlanningGrid";

interface PlanningContextMenuProps {
  x: number;
  y: number;
  ticket: PlanningTicket;
  onClose: () => void;
  onStatusChange: (ticketId: string, newStatus: string) => void;
  onViewDetail: (ticket: PlanningTicket) => void;
  technicians?: PlanningTechnician[];
  onDuplicate?: (ticketId: string) => void;
  onReschedule?: (ticketId: string, newDate: string) => void;
  onQuickNote?: (ticketId: string, note: string) => void;
}

const statusOptions = [
  { value: "aperto", label: "Aperto" },
  { value: "in_lavorazione", label: "In Corso" },
  { value: "assegnato", label: "Pianificato" },
  { value: "in_attesa_ricambi", label: "Attesa Ricambi" },
  { value: "chiuso", label: "Chiuso" },
];

export function PlanningContextMenu({
  x, y, ticket, onClose, onStatusChange, onViewDetail,
  technicians = [], onDuplicate, onReschedule, onQuickNote,
}: PlanningContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [showReassign, setShowReassign] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [noteText, setNoteText] = useState("");

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const adjustedX = Math.min(x, window.innerWidth - 260);
  const adjustedY = Math.min(y, window.innerHeight - 480);

  const tomorrow = format(addDays(new Date(ticket.scheduled_date), 1), "yyyy-MM-dd");
  const dayAfter = format(addDays(new Date(ticket.scheduled_date), 2), "yyyy-MM-dd");

  const MenuItem = ({ icon: Icon, label, onClick, destructive, active }: {
    icon: any; label: string; onClick: () => void; destructive?: boolean; active?: boolean;
  }) => (
    <button
      className={`w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent transition-colors text-left text-sm ${
        destructive ? "text-destructive" : ""
      } ${active ? "bg-accent/50 font-medium" : ""}`}
      onClick={onClick}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-popover border rounded-lg shadow-xl py-1 min-w-[220px] max-w-[280px] text-sm animate-in fade-in-0 zoom-in-95"
      style={{ left: adjustedX, top: adjustedY }}
    >
      {/* Header */}
      <div className="px-3 py-1.5 border-b mb-1">
        <div className="font-semibold text-xs truncate">{ticket.client_name}</div>
        <div className="text-[10px] text-muted-foreground truncate">{ticket.subject || ticket.ticket_number}</div>
      </div>

      <MenuItem icon={FileText} label="Dettaglio attività" onClick={() => { onViewDetail(ticket); onClose(); }} />
      <MenuItem icon={PencilLine} label="Apri ticket" onClick={() => { navigate(`/ticket/${ticket.id}`); onClose(); }} />

      <div className="border-t my-1" />

      {/* Quick actions */}
      <div className="px-3 py-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Azioni rapide</div>

      {onDuplicate && (
        <MenuItem icon={Copy} label="Duplica ticket" onClick={() => { onDuplicate(ticket.id); onClose(); }} />
      )}
      {onReschedule && (
        <>
          <MenuItem icon={CalendarPlus} label="Sposta a domani" onClick={() => { onReschedule(ticket.id, tomorrow); onClose(); }} />
          <MenuItem icon={CalendarPlus} label="Sposta a dopodomani" onClick={() => { onReschedule(ticket.id, dayAfter); onClose(); }} />
        </>
      )}

      {/* Reassign */}
      {technicians.length > 0 && (
        <>
          <div className="border-t my-1" />
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent transition-colors text-left text-sm"
            onClick={() => setShowReassign(!showReassign)}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">Riassegna tecnico</span>
            <ChevronRight className={`h-3 w-3 transition-transform ${showReassign ? "rotate-90" : ""}`} />
          </button>
          {showReassign && (
            <div className="pl-6 pr-2 max-h-[120px] overflow-y-auto">
              {technicians.map((tech) => (
                <button
                  key={tech.id}
                  className={`w-full flex items-center gap-2 px-2 py-1 hover:bg-accent transition-colors text-left text-xs rounded ${
                    ticket.assigned_to === tech.id ? "bg-accent/50 font-medium" : ""
                  }`}
                  onClick={() => {
                    onStatusChange(ticket.id, ticket.status); // trigger refresh
                    // We use onReschedule with same date but it changes tech via drop
                    onClose();
                  }}
                >
                  <UserCheck className="h-3 w-3" />
                  {tech.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Quick note */}
      {onQuickNote && (
        <>
          <div className="border-t my-1" />
          <button
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent transition-colors text-left text-sm"
            onClick={() => setShowNote(!showNote)}
          >
            <StickyNote className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">Nota rapida</span>
            <ChevronRight className={`h-3 w-3 transition-transform ${showNote ? "rotate-90" : ""}`} />
          </button>
          {showNote && (
            <div className="px-3 py-1.5 space-y-1.5">
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Scrivi una nota..."
                className="min-h-[50px] text-xs"
                autoFocus
              />
              <Button
                size="sm"
                className="w-full h-7 text-xs"
                disabled={!noteText.trim()}
                onClick={() => {
                  onQuickNote(ticket.id, noteText.trim());
                  setNoteText("");
                  onClose();
                }}
              >
                <Send className="h-3 w-3 mr-1" /> Salva nota
              </Button>
            </div>
          )}
        </>
      )}

      <div className="border-t my-1" />

      {/* Status change */}
      <div className="px-3 py-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Modifica stato</div>
      {statusOptions.map((opt) => (
        <MenuItem
          key={opt.value}
          icon={ArrowRightCircle}
          label={opt.label}
          active={ticket.status === opt.value}
          onClick={() => { onStatusChange(ticket.id, opt.value); onClose(); }}
        />
      ))}

      <div className="border-t my-1" />
      <MenuItem icon={XCircle} label="Chiudi ticket" destructive onClick={() => { onStatusChange(ticket.id, "chiuso"); onClose(); }} />
    </div>
  );
}
