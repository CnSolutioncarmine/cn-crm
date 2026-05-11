import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Search, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface PlanningUnassignedSidebarProps {
  companyId: string;
  open: boolean;
  onToggle: () => void;
  onUnschedule?: (ticketId: string) => void;
}

const priorityColors: Record<string, string> = {
  bassa: "border-l-green-500",
  normale: "border-l-blue-500",
  alta: "border-l-orange-500",
  fermo_macchina: "border-l-red-500",
};

const priorityOrder: Record<string, number> = {
  fermo_macchina: 0,
  alta: 1,
  normale: 2,
  bassa: 3,
};

export function PlanningUnassignedSidebar({ companyId, open, onToggle, onUnschedule }: PlanningUnassignedSidebarProps) {
  const [search, setSearch] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggingTicketId, setDraggingTicketId] = useState<string | null>(null);

  const { data: tickets = [] } = useQuery({
    queryKey: ["unassigned-tickets", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id, ticket_number, subject, priority, status, clients!inner(company_name)")
        .is("assigned_to", null)
        .in("status", ["aperto", "assegnato", "in_lavorazione"] as any)
        .eq("company_id", companyId)
        .limit(50);
      return (data || []).map((t: any) => ({
        id: t.id,
        ticket_number: t.ticket_number,
        subject: t.subject,
        priority: t.priority,
        status: t.status,
        client_name: t.clients?.company_name || "N/A",
      }));
    },
    enabled: !!companyId,
  });

  // Sort by priority (fermo_macchina first)
  const sorted = useMemo(() => {
    return [...tickets].sort((a, b) =>
      (priorityOrder[a.priority] ?? 99) - (priorityOrder[b.priority] ?? 99)
    );
  }, [tickets]);

  // Filter by search
  const filtered = useMemo(() => {
    if (!search) return sorted;
    const q = search.toLowerCase();
    return sorted.filter(
      (t) =>
        t.client_name.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.ticket_number?.toLowerCase().includes(q)
    );
  }, [sorted, search]);

  // Priority counts
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    tickets.forEach((t) => { c[t.priority] = (c[t.priority] || 0) + 1; });
    return c;
  }, [tickets]);

  const handleSidebarDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  };

  const handleSidebarDragLeave = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (related && (e.currentTarget as HTMLElement).contains(related)) return;
    setIsDragOver(false);
  };

  const handleSidebarDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const ticketId = e.dataTransfer.getData("text/plain");
    if (ticketId && onUnschedule) {
      onUnschedule(ticketId);
    }
  };

  return (
    <div
      className={cn(
        "shrink-0 border-r bg-muted/30 transition-all duration-200 flex flex-col",
        open ? "w-64" : "w-8",
        isDragOver && "bg-destructive/10 border-destructive/30 ring-2 ring-destructive/20"
      )}
      onDragOver={handleSidebarDragOver}
      onDragLeave={handleSidebarDragLeave}
      onDrop={handleSidebarDrop}
    >
      <div className="flex items-center justify-between p-1 border-b">
        {open && <span className="text-xs font-semibold px-1">Non assegnati ({tickets.length})</span>}
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onToggle}>
          {open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </Button>
      </div>

      {open && (
        <>
          {/* Priority badges */}
          <div className="flex flex-wrap gap-1 px-1.5 py-1 border-b">
            {(counts.fermo_macchina ?? 0) > 0 && (
              <Badge variant="destructive" className="text-[10px] px-1 py-0 gap-0.5">
                <AlertTriangle className="h-2.5 w-2.5" />
                {counts.fermo_macchina} FM
              </Badge>
            )}
            {(counts.alta ?? 0) > 0 && (
              <Badge className="bg-orange-500 text-white text-[10px] px-1 py-0 border-0">
                {counts.alta} Alta
              </Badge>
            )}
            {(counts.normale ?? 0) > 0 && (
              <Badge variant="outline" className="text-[10px] px-1 py-0">
                {counts.normale} Norm.
              </Badge>
            )}
            {(counts.bassa ?? 0) > 0 && (
              <Badge variant="outline" className="text-[10px] px-1 py-0">
                {counts.bassa} Bassa
              </Badge>
            )}
          </div>

          {/* Search */}
          <div className="px-1.5 py-1 border-b">
            <div className="relative">
              <Search className="absolute left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca..."
                className="h-6 text-[10px] pl-5 pr-1"
              />
            </div>
          </div>

          {/* Ticket list */}
          <div className="flex-1 overflow-auto p-1 space-y-1">
            {filtered.map((t) => (
              <div
                key={t.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", t.id);
                  e.dataTransfer.setData("source", "sidebar");
                  setDraggingTicketId(t.id);
                }}
                onDragEnd={() => setDraggingTicketId(null)}
                className={cn(
                  "rounded-sm border border-l-[3px] bg-card p-1.5 text-[10px] cursor-grab hover:shadow-sm transition-all",
                  priorityColors[t.priority] || "border-l-gray-400",
                  draggingTicketId === t.id && "opacity-40 scale-95"
                )}
              >
                <div className="flex items-center gap-1">
                  <div className="font-bold truncate flex-1">{t.client_name}</div>
                  {t.priority === "fermo_macchina" && <AlertTriangle className="h-3 w-3 text-red-500 shrink-0" />}
                </div>
                <div className="truncate text-muted-foreground">{t.subject}</div>
                <div className="text-muted-foreground">#{t.ticket_number}</div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-xs text-muted-foreground text-center py-4">
                {search ? "Nessun risultato" : "Nessun ticket"}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
