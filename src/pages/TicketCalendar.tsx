import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format, startOfWeek, addDays, startOfMonth, endOfMonth } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useNavigate } from "react-router-dom";
import { LogWizardDialog } from "@/components/ticket/LogWizardDialog";
import { toast } from "sonner";
import { PlanningHeader } from "@/components/ticket/planning/PlanningHeader";
import { PlanningGrid, type PlanningTicket, type PlanningTechnician } from "@/components/ticket/planning/PlanningGrid";
import { PlanningMonthGrid } from "@/components/ticket/planning/PlanningMonthGrid";
import { PlanningFilters, type PlanningFilterState } from "@/components/ticket/planning/PlanningFilters";
import { PlanningUnassignedSidebar } from "@/components/ticket/planning/PlanningUnassignedSidebar";
import { PlanningQuickCreateDialog } from "@/components/ticket/planning/PlanningQuickCreateDialog";
import { PlanningTechStats } from "@/components/ticket/planning/PlanningTechStats";
import { PlanningDayMap } from "@/components/ticket/planning/PlanningDayMap";
import { PlanningRecurringDialog } from "@/components/ticket/planning/PlanningRecurringDialog";
import { usePlanningPdfExport } from "@/hooks/usePlanningPdfExport";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { EmptySlotPreset } from "@/components/ticket/planning/PlanningEmptySlotMenu";

export default function TicketCalendar() {
  const { currentCompany } = useCompanyContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<"day" | "week" | "month">("week");
  const [zoomLevel, setZoomLevel] = useState(60);
  const [showSidebar, setShowSidebar] = useState(false);
  const [viewDensity, setViewDensity] = useState<"compact" | "normal" | "expanded">("normal");
  const [selectedTicketIds, setSelectedTicketIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<PlanningFilterState>({ statuses: [], types: [], priorities: [] });
  const [showMap, setShowMap] = useState(false);
  const [showRecurring, setShowRecurring] = useState(false);
  const [quickCreate, setQuickCreate] = useState<{
    open: boolean;
    techId: string;
    techName: string;
    date: string;
    time: string;
    preset: EmptySlotPreset | null;
  }>({ open: false, techId: "", techName: "", date: "", time: "", preset: null });
  const [logWizard, setLogWizard] = useState<{
    open: boolean;
    techId: string;
    date: string;
    time: string;
    initialStatus: string;
  }>({ open: false, techId: "", date: "", time: "", initialStatus: "aperto" });

  const dateRange = useMemo(() => {
    if (viewMode === "month") {
      return { start: startOfMonth(currentDate), end: endOfMonth(currentDate) };
    }
    if (viewMode === "day") {
      return { start: currentDate, end: currentDate };
    }
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    return { start: weekStart, end: addDays(weekStart, 4) };
  }, [currentDate, viewMode]);

  const dayCount = viewMode === "day" ? 1 : viewMode === "month" ? 30 : 5;

  // Fetch technicians (include user_id for push notifications)
  const { data: technicians = [] } = useQuery({
    queryKey: ["planning-technicians", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name, user_id")
        .or("is_technician.eq.true,company_role.eq.tecnico")
        .eq("status", "attivo");
      if (error) throw error;
      return (data || []).map((e: any) => ({
        id: e.id,
        name: `${e.first_name} ${e.last_name}`,
        userId: e.user_id || undefined,
      })) as (PlanningTechnician & { userId?: string })[];
    },
    enabled: !!currentCompany?.id,
  });

  // Fetch tickets
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ["planning-tickets", currentCompany?.id, format(dateRange.start, "yyyy-MM-dd"), format(dateRange.end, "yyyy-MM-dd")],
    queryFn: async () => {
      const startStr = format(dateRange.start, "yyyy-MM-dd");
      const endStr = format(dateRange.end, "yyyy-MM-dd");

      const { data, error } = await supabase
        .from("tickets")
        .select(`
          id, ticket_number, subject, status, priority,
          scheduled_date, scheduled_time, scheduled_end_time,
          estimated_duration_minutes, assigned_to,
          ticket_type, ticket_category, channel, description, notes,
          requester_name, requester_phone, billable, billing_status,
          machine_id, contract_id, client_location_id,
          sla_due_at, sla_response_due_at, sla_breached, sla_response_breached,
          clients!inner(company_name, phone, installation_address),
          client_locations(address, city, province, latitude, longitude),
          machines(model, serial_number, brand),
          contracts(contract_number, contract_type)
        `)
        .gte("scheduled_date", startStr)
        .lte("scheduled_date", endStr)
        .not("scheduled_date", "is", null);

      if (error) throw error;

      return (data || []).map((t: any) => ({
        id: t.id,
        ticket_number: t.ticket_number,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        scheduled_date: t.scheduled_date,
        scheduled_time: t.scheduled_time,
        scheduled_end_time: t.scheduled_end_time,
        estimated_duration_minutes: t.estimated_duration_minutes || 60,
        assigned_to: t.assigned_to,
        client_name: t.clients?.company_name || "N/A",
        client_phone: t.clients?.phone || null,
        machine_model: t.machines?.model || null,
        machine_serial: t.machines?.serial_number || null,
        machine_id: t.machine_id || null,
        machine_brand: t.machines?.brand || null,
        ticket_type: t.ticket_type,
        ticket_category: t.ticket_category,
        installation_address: t.clients?.installation_address || 
          (t.client_locations ? `${t.client_locations.address || ""}${t.client_locations.city ? `, ${t.client_locations.city}` : ""}${t.client_locations.province ? ` (${t.client_locations.province})` : ""}`.trim() || null : null),
        client_latitude: t.client_locations?.latitude || null,
        client_longitude: t.client_locations?.longitude || null,
        resolution_notes: null,
        description: t.description || null,
        notes: t.notes || null,
        requester_name: t.requester_name || null,
        requester_phone: t.requester_phone || null,
        billable: t.billable ?? null,
        billing_status: t.billing_status || null,
        contract_id: t.contract_id || null,
        contract_number: t.contracts?.contract_number || null,
        contract_type: t.contracts?.contract_type || null,
        channel: t.channel,
        sla_due_at: t.sla_due_at,
        sla_response_due_at: t.sla_response_due_at,
        sla_breached: t.sla_breached,
        sla_response_breached: t.sla_response_breached,
      })) as PlanningTicket[];
    },
    enabled: !!currentCompany?.id,
  });

  // PDF Export
  const { exportWeeklyPdf, exportDailyPdf } = usePlanningPdfExport({
    technicians,
    tickets,
    currentDate,
    viewMode,
    companyId: currentCompany?.id,
  });

  // Send push notification helper
  const sendPushToTech = useCallback(async (techId: string, title: string, body: string) => {
    const tech = technicians.find(t => t.id === techId) as (PlanningTechnician & { userId?: string }) | undefined;
    if (!tech?.userId) return;
    try {
      await supabase.functions.invoke("send-push-notification", {
        body: { userId: tech.userId, title, body },
      });
    } catch (e) {
      console.error("Push notification failed:", e);
    }
  }, [technicians]);

  // Update ticket mutation
  const updateTicket = useMutation({
    mutationFn: async (params: { id: string; updates: Record<string, any> }) => {
      const { error } = await supabase
        .from("tickets")
        .update(params.updates)
        .eq("id", params.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["planning-tickets"] });
      queryClient.invalidateQueries({ queryKey: ["unassigned-tickets"] });
      toast.success("Ticket aggiornato");
    },
    onError: () => toast.error("Errore nell'aggiornamento"),
  });

  const handleTicketClick = useCallback((ticket: PlanningTicket) => {
    navigate(`/ticket/${ticket.id}`);
  }, [navigate]);

  const handleTicketDrop = useCallback((ticketId: string, techId: string, date: string, time: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    const duration = ticket?.estimated_duration_minutes || 60;
    const [h, m] = time.split(":").map(Number);
    const endMinutes = h * 60 + m + duration;
    const endH = Math.floor(endMinutes / 60);
    const endM = endMinutes % 60;
    const endTime = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;

    updateTicket.mutate({
      id: ticketId,
      updates: {
        assigned_to: techId,
        scheduled_date: date,
        scheduled_time: time,
        scheduled_end_time: endTime,
      },
    });

    // Send push notification
    const tech = technicians.find(t => t.id === techId);
    sendPushToTech(techId, "Nuovo intervento assegnato", `${ticket?.client_name || "Ticket"} - ${date} ore ${time}`);
  }, [tickets, updateTicket, technicians, sendPushToTech]);

  const handleStatusChange = useCallback((ticketId: string, newStatus: string) => {
    updateTicket.mutate({ id: ticketId, updates: { status: newStatus } });
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket?.assigned_to) {
      sendPushToTech(ticket.assigned_to, "Stato ticket aggiornato", `${ticket.client_name}: ${newStatus}`);
    }
  }, [updateTicket, tickets, sendPushToTech]);

  const handleEmptySlotAction = useCallback((techId: string, date: string, time: string, preset: EmptySlotPreset) => {
    if (preset.type === "log_processare" || preset.type === "log_evadere") {
      setLogWizard({
        open: true,
        techId,
        date,
        time,
        initialStatus: preset.type === "log_evadere" ? "assegnato" : "aperto",
      });
      return;
    }
    const tech = technicians.find(t => t.id === techId);
    setQuickCreate({ open: true, techId, techName: tech?.name || "", date, time, preset });
  }, [technicians]);

  const handleEmptySlotClick = useCallback((techId: string, date: string, time: string) => {
    setLogWizard({
      open: true,
      techId,
      date,
      time,
      initialStatus: "aperto",
    });
  }, []);

  const handleResizeTicket = useCallback((ticketId: string, newEndTime: string) => {
    updateTicket.mutate({ id: ticketId, updates: { scheduled_end_time: newEndTime } });
  }, [updateTicket]);

  const handleDuplicate = useCallback((ticketId: string) => {
    const ticket = tickets.find(t => t.id === ticketId);
    if (!ticket || !currentCompany?.id) return;
    const createDuplicate = async () => {
      const { data: orig } = await supabase.from("tickets").select("*").eq("id", ticketId).single();
      if (!orig) { toast.error("Ticket non trovato"); return; }
      const { error } = await supabase.from("tickets").insert({
        subject: `${orig.subject} (copia)`,
        client_id: orig.client_id,
        ticket_number: `DUP-${Date.now().toString(36).toUpperCase()}`,
        ticket_type: orig.ticket_type,
        priority: orig.priority,
        status: "aperto" as any,
        scheduled_date: orig.scheduled_date,
        scheduled_time: orig.scheduled_time,
        scheduled_end_time: orig.scheduled_end_time,
        estimated_duration_minutes: orig.estimated_duration_minutes,
        assigned_to: orig.assigned_to,
        ticket_category: orig.ticket_category,
        company_id: currentCompany.id,
      });
      if (error) { toast.error("Errore duplicazione"); return; }
      queryClient.invalidateQueries({ queryKey: ["planning-tickets"] });
      toast.success("Ticket duplicato");
    };
    createDuplicate();
  }, [tickets, currentCompany, queryClient]);

  const handleReschedule = useCallback((ticketId: string, newDate: string) => {
    updateTicket.mutate({ id: ticketId, updates: { scheduled_date: newDate } });
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket?.assigned_to) {
      sendPushToTech(ticket.assigned_to, "Intervento ripianificato", `${ticket.client_name} spostato al ${newDate}`);
    }
  }, [updateTicket, tickets, sendPushToTech]);

  const handleQuickNote = useCallback(async (ticketId: string, note: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !currentCompany?.id) { toast.error("Non autenticato"); return; }
    const { error } = await supabase.from("ticket_notes").insert({
      ticket_id: ticketId,
      note_text: note,
      is_internal: true,
      company_id: currentCompany.id,
      user_id: user.id,
    });
    if (error) { toast.error("Errore salvataggio nota"); return; }
    toast.success("Nota aggiunta");
  }, [currentCompany]);

  const handleUnschedule = useCallback((ticketId: string) => {
    updateTicket.mutate({
      id: ticketId,
      updates: {
        scheduled_date: null,
        scheduled_time: null,
        scheduled_end_time: null,
        assigned_to: null,
      },
    });
    toast.success("Ticket rimosso dal calendario");
  }, [updateTicket]);

  const handleTicketSelect = useCallback((ticketId: string, ctrlKey: boolean) => {
    setSelectedTicketIds(prev => {
      const next = new Set(prev);
      if (ctrlKey) {
        if (next.has(ticketId)) next.delete(ticketId); else next.add(ticketId);
      } else {
        next.clear();
        next.add(ticketId);
      }
      return next;
    });
  }, []);

  const handleMassStatusChange = useCallback((newStatus: string) => {
    selectedTicketIds.forEach(id => {
      updateTicket.mutate({ id, updates: { status: newStatus } });
    });
    setSelectedTicketIds(new Set());
  }, [selectedTicketIds, updateTicket]);

  // Month view day click -> switch to day view
  const handleMonthDayClick = useCallback((day: Date) => {
    setCurrentDate(day);
    setViewMode("day");
  }, []);

  return (
    <div className="container mx-auto px-2 py-3 sm:p-4 md:p-6">
      <PlanningHeader
        currentDate={currentDate}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onDateChange={setCurrentDate}
        zoomLevel={zoomLevel}
        onZoomChange={setZoomLevel}
        showSidebar={showSidebar}
        onToggleSidebar={() => setShowSidebar(!showSidebar)}
        viewDensity={viewDensity}
        onViewDensityChange={setViewDensity}
        onExportWeeklyPdf={exportWeeklyPdf}
        onExportDailyPdf={() => exportDailyPdf()}
        onShowMap={() => setShowMap(!showMap)}
        showMap={showMap}
        onShowRecurring={() => setShowRecurring(true)}
      />

      <PlanningFilters filters={filters} onChange={setFilters} />

      {/* Stats bar */}
      {!isLoading && tickets.length > 0 && viewMode !== "month" && (
        <PlanningTechStats
          technicians={technicians}
          tickets={tickets}
          dayCount={dayCount}
          hourStart={7}
          hourEnd={19}
        />
      )}

      {/* Day Map */}
      {showMap && viewMode === "day" && (
        <PlanningDayMap
          tickets={tickets}
          technicians={technicians}
          hqLat={currentCompany?.sede_logistica_lat ?? undefined}
          hqLon={currentCompany?.sede_logistica_lon ?? undefined}
          onClose={() => setShowMap(false)}
        />
      )}

      {isLoading ? (
        <Skeleton className="h-[600px] rounded-lg" />
      ) : viewMode === "month" ? (
        <PlanningMonthGrid
          currentDate={currentDate}
          technicians={technicians}
          tickets={tickets}
          onDayClick={handleMonthDayClick}
        />
      ) : (
        <div className="flex">
          {showSidebar && currentCompany?.id && (
            <PlanningUnassignedSidebar
              companyId={currentCompany.id}
              open={showSidebar}
              onToggle={() => setShowSidebar(!showSidebar)}
              onUnschedule={handleUnschedule}
            />
          )}
          <div className="flex-1 min-w-0">
            <PlanningGrid
              currentDate={currentDate}
              viewMode={viewMode}
              technicians={technicians}
              tickets={tickets}
              onTicketClick={handleTicketClick}
              onTicketDrop={handleTicketDrop}
              onStatusChange={handleStatusChange}
              onEmptySlotAction={handleEmptySlotAction}
              onEmptySlotClick={handleEmptySlotClick}
              onResizeTicket={handleResizeTicket}
              onDuplicate={handleDuplicate}
              onReschedule={handleReschedule}
              onQuickNote={handleQuickNote}
              zoomLevel={zoomLevel}
              filters={filters}
              companyId={currentCompany?.id}
              viewDensity={viewDensity}
              selectedTicketIds={selectedTicketIds}
              onTicketSelect={handleTicketSelect}
            />
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-4 text-[10px] sm:text-xs text-muted-foreground">
        <span className="font-medium hidden sm:inline">Legenda:</span>
        <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-blue-500/80" />Aperto</div>
        <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-amber-500/80" />In Corso</div>
        <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-indigo-500/80" />Pianificato</div>
        <div className="flex items-center gap-1 hidden sm:flex"><div className="w-3 h-3 rounded-sm bg-orange-400/80" />Attesa Ricambi</div>
        <div className="flex items-center gap-1"><div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm bg-emerald-500/80" />Chiuso</div>
        <span className="ml-auto text-[9px] sm:text-[10px] hidden sm:inline">Shortcuts: ←→ naviga | T oggi | 1-2-3 zoom</span>
      </div>

      <PlanningQuickCreateDialog
        open={quickCreate.open}
        onOpenChange={(open) => setQuickCreate(prev => ({ ...prev, open }))}
        techId={quickCreate.techId}
        techName={quickCreate.techName}
        date={quickCreate.date}
        time={quickCreate.time}
        preset={quickCreate.preset}
        companyId={currentCompany?.id || ""}
        onCreated={() => {
          queryClient.invalidateQueries({ queryKey: ["planning-tickets"] });
          queryClient.invalidateQueries({ queryKey: ["unassigned-tickets"] });
          toast.success("Ticket creato");
        }}
      />

      {/* Recurring Dialog */}
      {currentCompany?.id && (
        <PlanningRecurringDialog
          open={showRecurring}
          onOpenChange={setShowRecurring}
          companyId={currentCompany.id}
        />
      )}

      <LogWizardDialog
        open={logWizard.open}
        onOpenChange={(open) => {
          setLogWizard(prev => ({ ...prev, open }));
          if (!open) {
            queryClient.invalidateQueries({ queryKey: ["planning-tickets"] });
            queryClient.invalidateQueries({ queryKey: ["unassigned-tickets"] });
          }
        }}
        preselectedTechId={logWizard.techId}
        preselectedDate={logWizard.date}
        preselectedTime={logWizard.time}
        initialStatus={logWizard.initialStatus}
      />

      {selectedTicketIds.size > 0 && (
        <div className="fixed bottom-4 sm:bottom-6 left-2 right-2 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto z-50 bg-popover border rounded-lg shadow-xl px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3 animate-in slide-in-from-bottom-4 safe-area-bottom">
          <span className="text-xs sm:text-sm font-medium">{selectedTicketIds.size} sel.</span>
          <div className="h-4 w-px bg-border" />
          <Button size="sm" variant="outline" onClick={() => handleMassStatusChange("assegnato")} className="text-xs h-7 sm:h-8">Pianifica</Button>
          <Button size="sm" variant="outline" onClick={() => handleMassStatusChange("in_lavorazione")} className="text-xs h-7 sm:h-8">In Corso</Button>
          <Button size="sm" variant="outline" onClick={() => handleMassStatusChange("chiuso")} className="text-xs h-7 sm:h-8">Chiudi</Button>
          <div className="h-4 w-px bg-border" />
          <Button size="sm" variant="ghost" onClick={() => setSelectedTicketIds(new Set())} className="text-xs h-7 sm:h-8">✕</Button>
        </div>
      )}
    </div>
  );
}
