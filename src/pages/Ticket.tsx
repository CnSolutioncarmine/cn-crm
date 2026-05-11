import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TicketFormDialog } from "@/components/ticket/TicketFormDialog";

import { LogDetailDialog } from "@/components/ticket/LogDetailDialog";
import { TicketQuickEditDialog } from "@/components/ticket/TicketQuickEditDialog";
import { SwipeableTicketCard } from "@/components/ticket/SwipeableTicketCard";
import { TicketQuickViewSheet } from "@/components/ticket/TicketQuickViewSheet";
import { CreateActivityDialog } from "@/components/ticket/CreateActivityDialog";
import { ExpandedActivitiesRow } from "@/components/ticket/ExpandedActivitiesRow";
import { PullToRefreshContainer } from "@/components/ui/PullToRefreshContainer";
import { LogWizardDialog } from "@/components/ticket/LogWizardDialog";
import { CloseTicketOTPDialog } from "@/components/ticket/CloseTicketOTPDialog";
import { ManagerTodayDashboard } from "@/components/ticket/ManagerTodayDashboard";
import { 
  useUpdateTicket, 
  useAssignTicket, 
  useCloseTicket, 
  useDeleteTicket, 
  type Ticket, 
  type TicketStatus, 
  type TicketPriority 
} from "@/hooks/useTickets";
import { useLogs, type LogTicket } from "@/hooks/useLogs";
import { useEmployees } from "@/hooks/useEmployees";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  User, 
  CheckCircle, 
  Clock, 
  AlertTriangle, 
  Wrench,
  Phone,
  Mail,
  Building,
  Printer,
  UserPlus,
  BarChart3,
  Calendar,
  MapPin,
  ExternalLink,
  ListTodo,
  ChevronDown,
  ChevronRight,
  Wand2,
  FileEdit,
  Loader2,
  Download,
  Route,
  Timer
} from "lucide-react";

import { downloadBlankRapportino } from "@/lib/blankRapportinoGenerator";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { MachineAccessoriesBadge } from "@/components/machine/MachineAccessoriesBadge";

const priorityConfig: Record<TicketPriority, { label: string; color: string; bgColor: string; icon: React.ElementType }> = {
  bassa: { label: "Bassa", color: "text-slate-700", bgColor: "bg-slate-100", icon: Clock },
  normale: { label: "Normale", color: "text-blue-700", bgColor: "bg-blue-100", icon: Clock },
  alta: { label: "Alta", color: "text-orange-700", bgColor: "bg-orange-100", icon: AlertTriangle },
  fermo_macchina: { label: "Fermo Macchina", color: "text-red-700", bgColor: "bg-red-100", icon: AlertTriangle },
};

const statusConfig: Record<TicketStatus, { label: string; color: string; bgColor: string }> = {
  aperto: { label: "Aperto", color: "text-yellow-700", bgColor: "bg-yellow-100" },
  assegnato: { label: "Assegnato", color: "text-blue-700", bgColor: "bg-blue-100" },
  in_lavorazione: { label: "In Lavorazione", color: "text-purple-700", bgColor: "bg-purple-100" },
  in_attesa_ricambi: { label: "Attesa Ricambi", color: "text-orange-700", bgColor: "bg-orange-100" },
  risolto: { label: "Risolto", color: "text-green-700", bgColor: "bg-green-100" },
  chiuso: { label: "Chiuso", color: "text-slate-700", bgColor: "bg-slate-100" },
};

const typeLabels: Record<string, string> = {
  guasto: "Guasto",
  manutenzione: "Manutenzione",
  installazione: "Installazione",
  ritiro: "Ritiro",
  formazione: "Formazione",
  altro: "Altro",
};

const typeConfig: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  guasto: { label: "Guasto", icon: AlertTriangle },
  manutenzione: { label: "Manutenzione", icon: Wrench },
  installazione: { label: "Installazione", icon: Printer },
  ritiro: { label: "Ritiro", icon: Building },
  formazione: { label: "Formazione", icon: User },
  altro: { label: "Altro", icon: Clock },
};




export default function TicketPage() {

  const navigate = useNavigate();
  const { data: logs = [], isLoading, refetch } = useLogs();
  const { data: employees = [] } = useEmployees();
  const updateTicket = useUpdateTicket();
  const assignTicket = useAssignTicket();
  const closeTicket = useCloseTicket();
  const deleteTicket = useDeleteTicket();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [clientFilter, setClientFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [formOpen, setFormOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [detailTicket, setDetailTicket] = useState<LogTicket | null>(null);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [closeNotes, setCloseNotes] = useState("");
  const [otpSignatureOpen, setOtpSignatureOpen] = useState(false);
  const [otpTicketRef, setOtpTicketRef] = useState<LogTicket | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState("");
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [quickViewTicket, setQuickViewTicket] = useState<Ticket | null>(null);
  const [quickEditOpen, setQuickEditOpen] = useState(false);
  const [quickEditTicket, setQuickEditTicket] = useState<Ticket | null>(null);
  
  // New state for LOG/Activity management
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);
  const [selectedLogForActivity, setSelectedLogForActivity] = useState<LogTicket | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());
  const [wizardOpen, setWizardOpen] = useState(false);

  const technicians = employees.filter(
    e => (e.is_technician === true || e.company_role === "tecnico") && e.status === "attivo"
  );

  const clientOptions = Array.from(
    new Map(
      logs
        .filter(l => l.client?.id)
        .map(l => [
          l.client!.id,
          (l.client as any)?.business_sign || l.client?.company_name || "—",
        ])
    ).entries()
  ).sort((a, b) => a[1].localeCompare(b[1]));

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.ticket_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.client?.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (log.client as any)?.business_sign?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.machine?.serial_number?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || log.status === statusFilter;
    const matchesPriority = priorityFilter === "all" || log.priority === priorityFilter;
    const matchesClient = clientFilter === "all" || log.client?.id === clientFilter;

    const ref = log.opened_at || (log as any).created_at;
    const refTime = ref ? new Date(ref).getTime() : 0;
    const fromOk = !dateFrom || refTime >= new Date(dateFrom + "T00:00:00").getTime();
    const toOk = !dateTo || refTime <= new Date(dateTo + "T23:59:59").getTime();

    return matchesSearch && matchesStatus && matchesPriority && matchesClient && fromOk && toOk;
  });

  const activeFiltersCount =
    (statusFilter !== "all" ? 1 : 0) +
    (priorityFilter !== "all" ? 1 : 0) +
    (clientFilter !== "all" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const clearFilters = () => {
    setStatusFilter("all");
    setPriorityFilter("all");
    setClientFilter("all");
    setDateFrom("");
    setDateTo("");
    setSearchTerm("");
  };

  const openLogsCount = logs.filter(t => !["risolto", "chiuso"].includes(t.status)).length;
  const urgentLogsCount = logs.filter(t => t.priority === "fermo_macchina" && !["risolto", "chiuso"].includes(t.status)).length;
  
  const toggleLogExpanded = (logId: string) => {
    setExpandedLogs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(logId)) {
        newSet.delete(logId);
      } else {
        newSet.add(logId);
      }
      return newSet;
    });
  };
  
  const handleCreateActivity = (log: LogTicket) => {
    setSelectedLogForActivity(log);
    setActivityDialogOpen(true);
  };

  const handleEdit = (ticket: Ticket) => {
    setQuickEditTicket(ticket);
    setQuickEditOpen(true);
  };

  const handleElabora = (ticket: Ticket) => {
    navigate(`/ticket/${ticket.id}`);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo ticket?")) {
      await deleteTicket.mutateAsync(id);
    }
  };

  const handleStatusChange = async (ticket: Ticket, newStatus: TicketStatus) => {
    const isLog = (ticket as any).ticket_category === 'log';
    // Block direct closure of LOG tickets - must use the wizard
    if (isLog && (newStatus === 'chiuso' || newStatus === 'risolto')) {
      toast.error("I LOG possono essere chiusi solo tramite il wizard di chiusura intervento");
      return;
    }
    // Block reopening a closed LOG - prevents undoing OTP-validated closures
    if (isLog && (ticket.status === 'chiuso' || ticket.status === 'risolto')) {
      toast.error("Non è possibile riaprire un LOG già chiuso");
      return;
    }
    await updateTicket.mutateAsync({ id: ticket.id, status: newStatus });
  };

  const handleAssign = async () => {
    if (detailTicket && selectedTechId) {
      await assignTicket.mutateAsync({ ticketId: detailTicket.id, employeeId: selectedTechId });
      setAssignDialogOpen(false);
      setSelectedTechId("");
    }
  };

  const handleClose = async () => {
    if (detailTicket) {
      await closeTicket.mutateAsync({ ticketId: detailTicket.id, interventionNotes: closeNotes });
      setCloseDialogOpen(false);
      setCloseNotes("");
      // After closing, open OTP signature dialog
      setOtpTicketRef(detailTicket);
      setDetailTicket(null);
      setOtpSignatureOpen(true);
    }
  };

  // Pull-to-refresh handler
  const handleRefresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  // Swipe action handlers
  const handleSwipeAssign = useCallback((ticket: Ticket) => {
    setDetailTicket(ticket as LogTicket);
    setAssignDialogOpen(true);
  }, []);

  const handleSwipeClose = useCallback((ticket: Ticket) => {
    setDetailTicket(ticket as LogTicket);
    setCloseDialogOpen(true);
  }, []);

  const handleCardTap = useCallback((ticket: Ticket) => {
    if (isMobile) {
      setQuickViewTicket(ticket);
      setQuickViewOpen(true);
    } else {
      setDetailTicket(ticket as LogTicket);
    }
  }, [isMobile]);

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Manager Today Dashboard (A) */}
      <ManagerTodayDashboard />

      {/* Header - Hidden on compact since AppLayout handles it */}
      {!isCompact && (
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Ticket Assistenza</h1>
            <p className="text-muted-foreground mt-1">Gestisci le richieste di assistenza tecnica</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/ticket/calendario')}>
              <Calendar className="mr-2 h-4 w-4" />
              Calendario
            </Button>
            <Button variant="outline" onClick={() => navigate('/ticket/mappa')}>
              <MapPin className="mr-2 h-4 w-4" />
              Mappa
            </Button>
            <Button variant="outline" onClick={() => navigate('/ticket/kpi')}>
              <BarChart3 className="mr-2 h-4 w-4" />
              KPI
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Nuovo LOG
                  <ChevronDown className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => setWizardOpen(true)} className="gap-2">
                  <Wand2 className="h-4 w-4" />
                  <div>
                    <div className="font-medium">Wizard Guidato</div>
                    <div className="text-xs text-muted-foreground">Passaggi step-by-step con template</div>
                  </div>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => { setSelectedTicket(null); setFormOpen(true); }} className="gap-2">
                  <FileEdit className="h-4 w-4" />
                  <div>
                    <div className="font-medium">Form Veloce</div>
                    <div className="text-xs text-muted-foreground">Inserimento rapido manuale</div>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}

      {/* Stats Cards - Horizontal scroll on mobile */}
      <div className={cn(
        "grid gap-3 md:gap-4",
        isCompact 
          ? "grid-cols-2" 
          : "grid-cols-4"
      )}>
        <Card>
          <CardContent className="p-4 md:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Totale LOG</p>
                <p className="text-xl md:text-2xl font-bold">{logs.length}</p>
              </div>
              <Wrench className="h-6 w-6 md:h-8 md:w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 md:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Aperti</p>
                <p className="text-xl md:text-2xl font-bold text-yellow-600">{openLogsCount}</p>
              </div>
              <Clock className="h-6 w-6 md:h-8 md:w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card className={cn(urgentLogsCount > 0 && "border-red-200 bg-red-50/50")}>
          <CardContent className="p-4 md:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Fermo Macchina</p>
                <p className="text-xl md:text-2xl font-bold text-red-600">{urgentLogsCount}</p>
              </div>
              <AlertTriangle className="h-6 w-6 md:h-8 md:w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 md:pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Risolti</p>
                <p className="text-xl md:text-2xl font-bold text-green-600">
                  {logs.filter(t => t.status === "chiuso" || t.status === "risolto").length}
                </p>
              </div>
              <CheckCircle className="h-6 w-6 md:h-8 md:w-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mobile: FABs for new ticket, calendar, map and KPI */}
      {isMobile && (
        <>
          <Button 
            onClick={() => navigate('/ticket/calendario')}
            variant="outline"
            className="fixed bottom-6 right-36 z-50 h-10 w-10 rounded-full shadow-lg safe-area-bottom bg-background"
            size="icon"
          >
            <Calendar className="h-4 w-4" />
          </Button>
          <Button 
            onClick={() => navigate('/ticket/mappa')}
            variant="outline"
            className="fixed bottom-6 right-[88px] z-50 h-10 w-10 rounded-full shadow-lg safe-area-bottom bg-background"
            size="icon"
          >
            <MapPin className="h-4 w-4" />
          </Button>
          <Button 
            onClick={() => navigate('/ticket/kpi')}
            variant="outline"
            className="fixed bottom-6 right-12 z-50 h-10 w-10 rounded-full shadow-lg safe-area-bottom bg-background"
            size="icon"
          >
            <BarChart3 className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                className="fixed bottom-6 right-4 z-50 h-14 w-14 rounded-full shadow-lg safe-area-bottom"
                size="icon"
              >
                <Plus className="h-6 w-6" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="w-56 mb-2">
              <DropdownMenuItem onClick={() => setWizardOpen(true)} className="gap-3 py-3">
                <Wand2 className="h-5 w-5" />
                <div>
                  <div className="font-medium">Wizard Guidato</div>
                  <div className="text-xs text-muted-foreground">Step-by-step con template</div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSelectedTicket(null); setFormOpen(true); }} className="gap-3 py-3">
                <FileEdit className="h-5 w-5" />
                <div>
                  <div className="font-medium">Form Veloce</div>
                  <div className="text-xs text-muted-foreground">Inserimento rapido</div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca per numero, oggetto, cliente..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] md:w-[180px] shrink-0">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">Tutti gli stati</SelectItem>
              {Object.entries(statusConfig).map(([key, config]) => (
                <SelectItem key={key} value={key}>{config.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[140px] md:w-[180px] shrink-0">
              <SelectValue placeholder="Priorità" />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              <SelectItem value="all">Tutte le priorità</SelectItem>
              {Object.entries(priorityConfig).map(([key, config]) => (
                <SelectItem key={key} value={key}>{config.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={clientFilter} onValueChange={setClientFilter}>
            <SelectTrigger className="w-[180px] md:w-[220px] shrink-0">
              <SelectValue placeholder="Cliente / Azienda" />
            </SelectTrigger>
            <SelectContent className="bg-popover max-h-[300px]">
              <SelectItem value="all">Tutti i clienti</SelectItem>
              {clientOptions.map(([id, label]) => (
                <SelectItem key={id} value={id}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1 shrink-0">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-[150px]"
              aria-label="Data da"
            />
            <span className="text-muted-foreground text-xs">→</span>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-[150px]"
              aria-label="Data a"
            />
          </div>
          {activeFiltersCount > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="shrink-0">
              Pulisci ({activeFiltersCount})
            </Button>
          )}
        </div>
      </div>

      {/* LOG List/Table */}
      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Caricamento...</div>
      ) : filteredLogs.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">Nessun LOG trovato</div>
      ) : isCompact ? (
        /* Mobile/Tablet Card List with Pull-to-Refresh and Swipeable Cards */
        <PullToRefreshContainer onRefresh={handleRefresh} className="pb-20">
          <div className="space-y-1">
            {filteredLogs.map((log) => (
              <SwipeableTicketCard
                key={log.id}
                ticket={log}
                onAssign={handleSwipeAssign}
                onClose={handleSwipeClose}
                onTap={handleCardTap}
                priorityConfig={priorityConfig}
                statusConfig={statusConfig}
              />
            ))}
          </div>
        </PullToRefreshContainer>
      ) : (
        /* Desktop Table */
        <Card>
          <CardHeader>
            <CardTitle>Lista LOG ({filteredLogs.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[30px]"></TableHead>
                  <TableHead>Numero</TableHead>
                  <TableHead>Priorità</TableHead>
                  <TableHead>Cliente / Macchina</TableHead>
                  <TableHead>Oggetto</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Attività</TableHead>
                  <TableHead>Assegnato a</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => {
                  const priority = priorityConfig[log.priority];
                  const status = statusConfig[log.status];
                  const PriorityIcon = priority.icon;
                  const isExpanded = expandedLogs.has(log.id);
                  
                  return (
                    <>
                      <TableRow 
                        key={log.id} 
                        className={cn(
                          "cursor-pointer hover:bg-muted/50",
                          log.priority === "fermo_macchina" && "bg-red-50"
                        )}
                        onClick={() => setDetailTicket(log)}
                      >
                        <TableCell className="px-2" onClick={(e) => e.stopPropagation()}>
                          {(log.activity_count ?? 0) > 0 && (
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="h-6 w-6"
                              onClick={() => toggleLogExpanded(log.id)}
                            >
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm font-semibold">
                          {log.ticket_number}
                        </TableCell>
                        <TableCell>
                          <Badge className={cn("gap-1", priority.bgColor, priority.color)}>
                            <PriorityIcon className="h-3 w-3" />
                            {priority.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">{log.client?.company_name || "-"}</span>
                            {log.machine && (
                              <span className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                                <span>{log.machine.brand} {log.machine.model}</span>
                                <MachineAccessoriesBadge machineId={log.machine.id} />
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          <div className="flex items-center gap-2">
                            <span>{log.subject}</span>
                            {(log as any).channel === 'ai_chat' && (
                              <Badge variant="outline" className="text-xs gap-1 shrink-0">
                                💬 Chat AI
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{typeLabels[log.ticket_type]}</TableCell>
                        <TableCell>
                          <Badge className={cn(status.bgColor, status.color)}>{status.label}</Badge>
                        </TableCell>
                        <TableCell>
                          {(log.activity_count ?? 0) > 0 ? (
                            <Badge variant="outline" className="gap-1">
                              <ListTodo className="h-3 w-3" />
                              {log.activity_count}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {log.assignee 
                            ? `${log.assignee.first_name} ${log.assignee.last_name}`
                            : <span className="text-muted-foreground">Non assegnato</span>
                          }
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(log.opened_at), "dd/MM/yyyy HH:mm", { locale: it })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              onClick={() => handleCreateActivity(log)} 
                              title="Nuova Attività"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => handleEdit(log)} title="Modifica">
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => handleElabora(log)} title={log.ticket_category === 'attivita' ? "Elabora Attività" : "Elabora LOG"}>
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              onClick={async () => {
                                try {
                                  await downloadBlankRapportino(log.id);
                                  toast.success('Rapportino scaricato');
                                } catch (e) {
                                  toast.error('Errore nel download del rapportino');
                                }
                              }} 
                              title="Scarica Rapportino"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            {["chiuso", "risolto"].includes(log.status) && (
                              <Button 
                                size="icon" 
                                variant="ghost" 
                                onClick={() => {
                                  setOtpTicketRef(log);
                                  setOtpSignatureOpen(true);
                                }} 
                                title="Richiedi Firma OTP"
                              >
                                <Mail className="h-4 w-4" />
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" onClick={() => handleDelete(log.id)} title="Elimina">
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      {/* Expanded Activities Row */}
                      {isExpanded && (
                        <TableRow key={`${log.id}-activities`} className="bg-muted/30">
                          <TableCell colSpan={11} className="p-0">
                            <ExpandedActivitiesRow logId={log.id} onActivityClick={(act) => setDetailTicket(act)} />
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Form Dialog */}
      <TicketFormDialog 
        open={formOpen} 
        onOpenChange={setFormOpen} 
        ticket={selectedTicket} 
      />

      {/* Ticket Detail Dialog */}
      <LogDetailDialog
        ticket={detailTicket}
        open={!!detailTicket && !closeDialogOpen && !assignDialogOpen}
        onClose={() => setDetailTicket(null)}
        onStatusChange={handleStatusChange}
        onEdit={(t) => {
          setQuickEditTicket(t);
          setQuickEditOpen(true);
          setDetailTicket(null);
        }}
        onAssign={() => setAssignDialogOpen(true)}
        onCloseLog={() => setCloseDialogOpen(true)}
        onRequestOTP={(t) => {
          setOtpTicketRef(t);
          setDetailTicket(null);
          setOtpSignatureOpen(true);
        }}
        onElabora={handleElabora}
        onAddActivity={(t) => {
          setSelectedLogForActivity(t);
          setActivityDialogOpen(true);
        }}
        onActivityClick={(act) => setDetailTicket(act)}
      />
      {/* Assign Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assegna Tecnico</DialogTitle>
          </DialogHeader>
          <Select value={selectedTechId} onValueChange={setSelectedTechId}>
            <SelectTrigger>
              <SelectValue placeholder="Seleziona tecnico..." />
            </SelectTrigger>
            <SelectContent className="bg-popover">
              {technicians.map(tech => (
                <SelectItem key={tech.id} value={tech.id}>
                  {tech.first_name} {tech.last_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter className="flex-col md:flex-row gap-2">
            <Button variant="outline" onClick={() => setAssignDialogOpen(false)} className="w-full md:w-auto">
              Annulla
            </Button>
            <Button onClick={handleAssign} disabled={!selectedTechId} className="w-full md:w-auto">
              Assegna
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Dialog - Simple confirmation with notes */}
      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chiudi LOG</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Il LOG verrà chiuso e successivamente si aprirà il dialog per la firma OTP via email.
            </p>
            <div>
              <label className="text-sm font-medium">Note Intervento</label>
              <Textarea
                value={closeNotes}
                onChange={(e) => setCloseNotes(e.target.value)}
                placeholder="Descrivi l'intervento effettuato..."
                className="mt-1"
                rows={4}
              />
            </div>
          </div>
          <DialogFooter className="flex-col md:flex-row gap-2">
            <Button variant="outline" onClick={() => setCloseDialogOpen(false)} className="w-full md:w-auto">
              Annulla
            </Button>
            <Button onClick={handleClose} disabled={closeTicket.isPending} className="w-full md:w-auto">
              {closeTicket.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Chiudi LOG
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* OTP Signature Dialog - opens after LOG is closed */}
      {otpTicketRef && (
        <CloseTicketOTPDialog
          open={otpSignatureOpen}
          onOpenChange={(open) => {
            setOtpSignatureOpen(open);
            if (!open) setOtpTicketRef(null);
          }}
          ticketId={otpTicketRef.id}
          clientName={otpTicketRef.client?.company_name || "Cliente"}
          clientId={otpTicketRef.client_id}
          adminContactEmail={(otpTicketRef.client as any)?.admin_contact_email}
          adminContactName={(otpTicketRef.client as any)?.admin_contact_name}
          closeNotes=""
          onCloseNotesChange={() => {}}
          onConfirmClose={() => {
            setOtpSignatureOpen(false);
            setOtpTicketRef(null);
          }}
          isClosing={false}
        />
      )}

      {/* Mobile Quick View Sheet */}
      <TicketQuickViewSheet
        ticket={quickViewTicket}
        open={quickViewOpen}
        onOpenChange={setQuickViewOpen}
        onAssign={handleSwipeAssign}
        onClose={handleSwipeClose}
        onEdit={(ticket) => {
          setQuickEditTicket(ticket);
          setQuickEditOpen(true);
          setQuickViewOpen(false);
        }}
        priorityConfig={priorityConfig}
        statusConfig={statusConfig}
        typeConfig={typeConfig}
      />

      {/* Quick Edit Dialog */}
      <TicketQuickEditDialog
        open={quickEditOpen}
        onOpenChange={setQuickEditOpen}
        ticket={quickEditTicket}
      />

      {/* Create Activity Dialog */}
      <CreateActivityDialog
        open={activityDialogOpen}
        onOpenChange={setActivityDialogOpen}
        parentLog={selectedLogForActivity}
      />

      {/* Log Wizard Dialog */}
      <LogWizardDialog
        open={wizardOpen}
        onOpenChange={setWizardOpen}
      />
    </div>
  );
}
