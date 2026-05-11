import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Wrench, QrCode, Plus, WifiOff, Bell, BellOff, Car, BarChart3, Receipt, Route, Star, HardDrive, ClipboardCheck, Map, Wrench as WrenchIcon, History, ImagePlus, BellRing, Users, Zap, Calendar, Clock, CalendarCheck, FileText, LogOut, Tags, MapPin, Briefcase, ListChecks, Settings, Package, Megaphone, ClipboardList, Gauge, ArrowLeft, Droplets } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { TecnicoTab } from "@/components/tecnico/TecnicoBottomNav";
import { TecnicoTicketList } from "@/components/tecnico/TecnicoTicketList";
import { TecnicoHistory } from "@/components/tecnico/TecnicoHistory";
import { TecnicoChat } from "@/components/tecnico/TecnicoChat";
import { TecnicoDayPlanner } from "@/components/tecnico/TecnicoDayPlanner";
import { TecnicoDashboard } from "@/components/tecnico/TecnicoDashboard";
import { TecnicoKnowledgeBase } from "@/components/tecnico/TecnicoKnowledgeBase";
import { OfflineKnowledgeBase } from "@/components/tecnico/OfflineKnowledgeBase";
import { OfflineBanner } from "@/components/tecnico/OfflineBanner";
import { QRScanner } from "@/components/tecnico/QRScanner";
import { ProximityAlertDialog } from "@/components/tecnico/ProximityAlertDialog";
import { LeavingAlertDialog } from "@/components/tecnico/LeavingAlertDialog";
import { MissedStartBanner } from "@/components/tecnico/MissedStartBanner";
import { ActiveSessionBanner } from "@/components/tecnico/ActiveSessionBanner";
import { ClosureQueueBanner } from "@/components/tecnico/ClosureQueueBanner";
import { NextBestActionCard } from "@/components/tecnico/NextBestActionCard";
import { TecnicoDiagnosticsDialog } from "@/components/tecnico/TecnicoDiagnosticsDialog";
import { CreateOfflineTicketDialog } from "@/components/tecnico/CreateOfflineTicketDialog";
import { StorageManager } from "@/components/tecnico/StorageManager";
import { TecnicoInkStatus } from "@/components/tecnico/TecnicoInkStatus";
import { TecnicoVehicle } from "@/components/tecnico/TecnicoVehicle";
import { TecnicoStats } from "@/components/tecnico/TecnicoStats";
import { TecnicoExpenses } from "@/components/tecnico/TecnicoExpenses";
import { TecnicoRouteOptimizer } from "@/components/tecnico/TecnicoRouteOptimizer";
import { TecnicoFeedbackRequest } from "@/components/tecnico/TecnicoFeedbackRequest";
import { TecnicoDailySummary } from "@/components/tecnico/TecnicoDailySummary";
import { TecnicoMapView } from "@/components/tecnico/TecnicoMapView";
import { TecnicoToolsCheck } from "@/components/tecnico/TecnicoToolsCheck";
import { TecnicoAdvancedHistory } from "@/components/tecnico/TecnicoAdvancedHistory";
import { TecnicoBeforeAfterReport } from "@/components/tecnico/TecnicoBeforeAfterReport";
import { TecnicoNotificationCenter } from "@/components/tecnico/TecnicoNotificationCenter";
import { TecnicoTeamBenchmark } from "@/components/tecnico/TecnicoTeamBenchmark";
import { TecnicoQuickNotes } from "@/components/tecnico/TecnicoQuickNotes";
import { LeaveRequestsList } from "@/components/hr/LeaveRequestsList";
import { TimbraturaMobile } from "@/components/hr/TimbraturaMobile";
import { AttendanceCalendar } from "@/components/hr/AttendanceCalendar";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { TecnicoPriceLists } from "@/components/tecnico/TecnicoPriceLists";
import { TecnicoSettings } from "@/components/tecnico/TecnicoSettings";
import { TecnicoVanInventory } from "@/components/tecnico/TecnicoVanInventory";
import { TecnicoBulletinBoard } from "@/components/tecnico/TecnicoBulletinBoard";
import { TecnicoFleetStats } from "@/components/tecnico/TecnicoFleetStats";
import { TecnicoMaintenanceChecklist } from "@/components/tecnico/TecnicoMaintenanceChecklist";
import { UpdatePrompt } from "@/components/pwa/UpdatePrompt";
import { PullToRefreshContainer } from "@/components/ui/PullToRefreshContainer";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useActiveSession, useStartIntervention } from "@/hooks/useInterventionSession";
import { supabase } from "@/integrations/supabase/client";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";
import { useTechnicianTickets, TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { useMachine } from "@/hooks/useMachines";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { usePreCacheTickets } from "@/hooks/usePreCacheTickets";
import { useBackgroundSync } from "@/hooks/useBackgroundSync";
import { useProximityDetection, clearGeofenceArrival } from "@/hooks/useProximityDetection";
import { usePWA } from "@/hooks/usePWA";
import { useCreateFleetAlert } from "@/hooks/useFleetAlerts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDuration } from "@/lib/geoUtils";
import { useToast } from "@/hooks/use-toast";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useAuthContext } from "@/contexts/AuthContext";

const MORE_SECTIONS = [
  {
    title: 'Attività & Percorsi',
    icon: MapPin,
    items: [
      { id: 'day-planner' as TecnicoTab, label: 'Pianificazione', icon: Calendar, color: 'text-primary' },
      { id: 'map' as TecnicoTab, label: 'Mappa', icon: Map, color: 'text-sky-500' },
      { id: 'route' as TecnicoTab, label: 'Percorso', icon: Route, color: 'text-purple-500' },
      { id: 'history-advanced' as TecnicoTab, label: 'Storico', icon: History, color: 'text-indigo-500' },
    ],
  },
  {
    title: 'Report & Statistiche',
    icon: BarChart3,
    items: [
      { id: 'stats' as TecnicoTab, label: 'Statistiche', icon: BarChart3, color: 'text-green-500' },
      { id: 'fleet-stats' as TecnicoTab, label: 'Veicolo Stats', icon: Gauge, color: 'text-blue-600' },
      { id: 'summary' as TecnicoTab, label: 'Riepilogo', icon: ClipboardCheck, color: 'text-teal-500' },
      { id: 'team-benchmark' as TecnicoTab, label: 'Team', icon: Users, color: 'text-cyan-500' },
      { id: 'feedback' as TecnicoTab, label: 'Feedback', icon: Star, color: 'text-yellow-500' },
    ],
  },
  {
    title: 'Strumenti',
    icon: WrenchIcon,
    items: [
      { id: 'vehicle' as TecnicoTab, label: 'Veicolo', icon: Car, color: 'text-blue-500' },
      { id: 'van-inventory' as TecnicoTab, label: 'Inv. Furgone', icon: Package, color: 'text-emerald-600' },
      { id: 'tools-check' as TecnicoTab, label: 'Attrezzi', icon: WrenchIcon, color: 'text-amber-500' },
      { id: 'maintenance-checklist' as TecnicoTab, label: 'Check Manut.', icon: ClipboardList, color: 'text-violet-500' },
      { id: 'before-after' as TecnicoTab, label: 'Prima/Dopo', icon: ImagePlus, color: 'text-pink-500' },
      { id: 'quick-notes' as TecnicoTab, label: 'Note Rapide', icon: Zap, color: 'text-lime-500' },
      { id: 'storage' as TecnicoTab, label: 'Storage', icon: HardDrive, color: 'text-muted-foreground' },
      { id: 'ink-status' as TecnicoTab, label: 'Stato Inchiostri', icon: Droplets, color: 'text-blue-600' },
    ],
  },
  {
    title: 'HR & Amministrazione',
    icon: Briefcase,
    items: [
      { id: 'hr-ferie' as TecnicoTab, label: 'Ferie/Permessi', icon: Calendar, color: 'text-emerald-500' },
      { id: 'hr-timbrature' as TecnicoTab, label: 'Timbrature', icon: Clock, color: 'text-violet-500' },
      { id: 'hr-presenze' as TecnicoTab, label: 'Presenze', icon: CalendarCheck, color: 'text-rose-500' },
      { id: 'hr-buste-paga' as TecnicoTab, label: 'Buste Paga', icon: FileText, color: 'text-slate-500' },
      { id: 'expenses' as TecnicoTab, label: 'Note Spese', icon: Receipt, color: 'text-orange-500' },
    ],
  },
  {
    title: 'Comunicazioni & Notifiche',
    icon: ListChecks,
    items: [
      { id: 'bulletin' as TecnicoTab, label: 'Bacheca', icon: Megaphone, color: 'text-orange-500' },
      { id: 'price-lists' as TecnicoTab, label: 'Listini', icon: Tags, color: 'text-primary' },
      { id: 'notifications' as TecnicoTab, label: 'Notifiche', icon: BellRing, color: 'text-red-500' },
    ],
  },
  {
    title: 'Impostazioni',
    icon: Settings,
    items: [
      { id: 'settings' as TecnicoTab, label: 'Impostazioni', icon: Settings, color: 'text-muted-foreground' },
    ],
  },
];

export default function TecnicoMobile() {
  const [activeTab, setActiveTab] = useState<TecnicoTab>('tickets');
  const [searchParams, setSearchParams] = useSearchParams();
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showOfflineTicketDialog, setShowOfflineTicketDialog] = useState(false);
  const [showInstallPrompt, setShowInstallPrompt] = useState(true);
  const [scannedMachineId, setScannedMachineId] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { signOut } = useAuthContext();
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const { data: tickets } = useTechnicianTickets();
  const { data: scannedMachine } = useMachine(scannedMachineId || '');
  const { 
    isOnline, 
    isSyncing, 
    syncProgress, 
    pendingCount, 
    syncPendingActions,
    cacheTickets 
  } = useOfflineSync();
  const { 
    preCacheTomorrowTickets, 
    isPreCaching, 
    preCacheProgress 
  } = usePreCacheTickets(employee?.id);
  const startIntervention = useStartIntervention();
  const gps = useTechnicianGPS();
  const { isSupported: pushSupported, isSubscribed: pushSubscribed, isLoading: pushLoading, subscribe: subscribePush } = usePushNotifications();
  
  const { isInstalled } = usePWA();
  useBackgroundSync();

  // Get active ticket info for leaving detection
  const activeTicket = activeSession ? tickets?.find(t => t.id === activeSession.ticket_id) : null;
  const activeTicketClientAddress = activeTicket?.client?.installation_address || null;

  const createFleetAlert = useCreateFleetAlert();

  const handleGeofenceEvent = useCallback((event: { type: 'arrival' | 'departure'; ticketId: string; ticketSubject: string; clientName: string; distance: number }) => {
    // Find the vehicle assigned to this technician
    // We'll use the active ticket's info to create a fleet alert
    const vehicleId = activeTicket?.id; // We need to find actual vehicle - for now log
    if (!vehicleId) return;
    createFleetAlert.mutate({
      vehicle_id: vehicleId,
      alert_type: event.type === 'arrival' ? 'geofence_arrival' : 'geofence_departure',
      title: `${event.type === 'arrival' ? 'Arrivo' : 'Partenza'}: ${event.clientName}`,
      message: `Ticket: ${event.ticketSubject} - Distanza: ${event.distance}m`,
      severity: 'info',
      metadata: { ticketId: event.ticketId, distance: event.distance },
    });
  }, [activeTicket, createFleetAlert]);

  const { 
    proximityAlert, 
    leavingAlert,
    dismissAlert, 
    dismissLeavingAlert,
    clearDismissed,
    missedStartInfo,
    gpsQuality,
  } = useProximityDetection({
    tickets,
    enabled: !activeSession && isOnline,
    radiusMeters: 100,
    activeTicketId: activeSession?.ticket_id || null,
    activeTicketClientAddress,
    activeTicketSubject: activeTicket?.subject || null,
    activeTicketClientName: activeTicket?.client?.company_name || null,
    leavingRadiusMeters: 50,
    onGeofenceEvent: handleGeofenceEvent,
  });

  // Sync tab from query param (when navigated from layout)
  useEffect(() => {
    const tabParam = searchParams.get('tab') as TecnicoTab | null;
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (tickets && tickets.length > 0) {
      cacheTickets(tickets);
    }
  }, [tickets, cacheTickets]);

  const handleRefresh = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
    await queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
  }, [queryClient]);

  const handleSelectTicket = (ticket: TechnicianTicket) => {
    navigate(`/tecnico/ticket/${ticket.id}`);
  };

  const handleTabChange = (tab: TecnicoTab) => {
    if (tab === 'active' && activeSession) {
      navigate(`/tecnico/ticket/${activeSession.ticket_id}`);
      return;
    }
    setActiveTab(tab);
  };

  const getElapsedMinutes = () => {
    if (!activeSession?.started_at) return 0;
    const start = new Date(activeSession.started_at).getTime();
    return Math.floor((Date.now() - start) / 1000 / 60);
  };

  const handleQRScan = useCallback((machineId: string) => {
    setShowQRScanner(false);
    setScannedMachineId(machineId);
  }, []);

  // Auto-start intervention when proximity alert fires (no confirmation needed)
  const autoStartInProgressRef = useRef(false);
  useEffect(() => {
    if (!proximityAlert || !employee?.id || autoStartInProgressRef.current) return;
    
    autoStartInProgressRef.current = true;
    
    (async () => {
      try {
        const fix = await gps.requestFreshFix(10000);
        if (!fix) throw new Error("no_fix");
        // Use the geofence arrival timestamp as started_at so the
        // technician doesn't lose the minutes between arrival and auto-start.
        const arrivalIso = missedStartInfo?.ticket.id === proximityAlert.ticket.id
          ? new Date(missedStartInfo.arrivalTimestamp).toISOString()
          : undefined;
        await startIntervention.mutateAsync({
          ticket_id: proximityAlert.ticket.id,
          latitude: fix.latitude,
          longitude: fix.longitude,
          started_at_override: arrivalIso,
          geofence_arrival_at: arrivalIso,
        });
        clearGeofenceArrival(proximityAlert.ticket.id);
        toast({
          title: "Intervento avviato automaticamente",
          description: arrivalIso
            ? `Orario arrivo registrato: ${new Date(arrivalIso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
            : `Sei arrivato da ${proximityAlert.ticket.client?.company_name}`,
        });
        clearDismissed(proximityAlert.ticket.id);
        dismissAlert();
        navigate(`/tecnico/ticket/${proximityAlert.ticket.id}`);
      } catch {
        toast({ title: "Errore", description: "Impossibile avviare l'intervento automaticamente.", variant: "destructive" });
        dismissAlert();
      } finally {
        autoStartInProgressRef.current = false;
      }
    })();
  }, [proximityAlert, employee?.id, startIntervention, toast, clearDismissed, dismissAlert, navigate, gps, missedStartInfo]);

  // Banner: manual start handlers
  const startFromBanner = useCallback(async (useArrivalTime: boolean) => {
    if (!missedStartInfo) return;
    try {
      const fix = await gps.requestFreshFix(10000).catch(() => null);
      const arrivalIso = new Date(missedStartInfo.arrivalTimestamp).toISOString();
      await startIntervention.mutateAsync({
        ticket_id: missedStartInfo.ticket.id,
        latitude: fix?.latitude,
        longitude: fix?.longitude,
        started_at_override: useArrivalTime ? arrivalIso : undefined,
        geofence_arrival_at: arrivalIso,
      });
      clearGeofenceArrival(missedStartInfo.ticket.id);
      toast({
        title: "Intervento avviato",
        description: useArrivalTime
          ? `Orario di inizio: ${new Date(arrivalIso).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} (arrivo)`
          : "Orario di inizio: adesso",
      });
      navigate(`/tecnico/ticket/${missedStartInfo.ticket.id}`);
    } catch (err) {
      toast({ title: "Errore", description: "Impossibile avviare l'intervento.", variant: "destructive" });
    }
  }, [missedStartInfo, gps, startIntervention, toast, navigate]);

  const dismissBanner = useCallback(() => {
    if (!missedStartInfo) return;
    clearGeofenceArrival(missedStartInfo.ticket.id);
    clearDismissed(missedStartInfo.ticket.id);
    // Also mark as dismissed in proximity detection
    dismissAlert();
  }, [missedStartInfo, clearDismissed, dismissAlert]);

  // Manager alert when technician forgets >10 min
  const managerAlertedRef = useRef<Set<string>>(new Set());
  const onManagerAlert = useCallback(() => {
    if (!missedStartInfo) return;
    const tid = missedStartInfo.ticket.id;
    if (managerAlertedRef.current.has(tid)) return;
    managerAlertedRef.current.add(tid);
    createFleetAlert.mutate({
      vehicle_id: tid, // reuse ticket id as correlation key
      alert_type: 'missed_intervention_start',
      title: `Intervento non avviato: ${missedStartInfo.ticket.client?.company_name || ''}`,
      message: `${employee?.first_name || 'Tecnico'} è presso il cliente da ${missedStartInfo.minutesInside} min senza aver avviato l'intervento (ticket: ${missedStartInfo.ticket.subject || tid}).`,
      severity: 'warning',
      metadata: {
        ticketId: tid,
        employeeId: employee?.id,
        minutesInside: missedStartInfo.minutesInside,
        arrivalAt: new Date(missedStartInfo.arrivalTimestamp).toISOString(),
      },
    });
    // Send email notification to Responsabili Tecnici (best-effort, non-blocking)
    supabase.functions.invoke('send-missed-start-alert', {
      body: {
        ticketId: tid,
        employeeId: employee?.id,
        technicianName: employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : null,
        clientName: missedStartInfo.ticket.client?.company_name || null,
        ticketSubject: missedStartInfo.ticket.subject || null,
        ticketNumber: missedStartInfo.ticket.ticket_number || null,
        minutesInside: missedStartInfo.minutesInside,
        arrivalAt: new Date(missedStartInfo.arrivalTimestamp).toISOString(),
        companyId: employee?.company_id || null,
      },
    }).catch((err) => console.warn('[missed-start email] failed:', err));
  }, [missedStartInfo, createFleetAlert, employee]);

  const handleLeavingGoToTicket = useCallback(() => {
    if (leavingAlert) {
      dismissLeavingAlert();
      navigate(`/tecnico/ticket/${leavingAlert.ticketId}`);
    }
  }, [leavingAlert, dismissLeavingAlert, navigate]);

  useEffect(() => {
    if (scannedMachine && scannedMachineId) {
      navigate(`/tecnico/macchina/${scannedMachineId}`);
      toast({ title: "Macchina identificata", description: `${scannedMachine.brand} ${scannedMachine.model}` });
      setScannedMachineId(null);
    } else if (scannedMachineId && !scannedMachine && !isLoading) {
      toast({ title: "Macchina non trovata", description: "Il codice QR non corrisponde a nessuna macchina registrata", variant: "destructive" });
      setScannedMachineId(null);
    }
  }, [scannedMachine, scannedMachineId, navigate, toast]);
  
  const isLoading = scannedMachineId !== null && !scannedMachine;

  return (
    <div className="flex flex-col">
      {/* Persistent active-session banner: keeps the technician aware
          of the running intervention so it never gets forgotten */}
      <ActiveSessionBanner session={activeSession as any} />
      <ClosureQueueBanner />
      {/* Missed-start banner (level A): persistent reminder when technician
          is inside the client geofence for >2 minutes without starting */}
      {missedStartInfo && missedStartInfo.minutesInside >= 2 && !activeSession && (
        <MissedStartBanner
          info={missedStartInfo}
          onStartWithArrivalTime={() => startFromBanner(true)}
          onStartNow={() => startFromBanner(false)}
          onDismiss={dismissBanner}
          onManagerAlertThreshold={onManagerAlert}
          alertManagerAfterMinutes={10}
          gpsQuality={gpsQuality}
        />
      )}
      {/* Header */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm border-b shadow-sm">
        <div className="flex items-center justify-between px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeTab !== 'tickets' && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  // Se la cronologia del browser ha una pagina precedente la usiamo,
                  // altrimenti torniamo alla home dei ticket dell'app tecnico.
                  if (window.history.length > 1) {
                    navigate(-1);
                  } else {
                    handleTabChange('tickets');
                  }
                }}
                className="h-10 w-10 rounded-full flex-shrink-0 -ml-1"
                aria-label="Indietro"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="h-10 w-32 sm:h-12 sm:w-36 rounded-lg overflow-hidden bg-white shadow-sm border px-1.5 py-0.5 flex-shrink-0">
              <img src="/logo-cn-solution.png" alt="CN Solution" className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0">
              <h1 className="font-semibold text-sm sm:text-base leading-tight truncate">Tecnico</h1>
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                {employee?.first_name} {employee?.last_name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {pushSupported && (
              <Button
                variant="ghost"
                size="icon"
                onClick={async () => {
                  if (!pushSubscribed) {
                    const ok = await subscribePush();
                    toast({
                      title: ok ? "Notifiche attivate" : "Errore",
                      description: ok ? "Riceverai notifiche per nuovi ticket" : "Non è stato possibile attivare le notifiche",
                      variant: ok ? "default" : "destructive",
                    });
                  }
                }}
                className="h-10 w-10 rounded-full"
                disabled={pushLoading}
              >
                {pushSubscribed ? (
                  <Bell className="h-5 w-5 text-green-500" />
                ) : (
                  <BellOff className="h-5 w-5 text-muted-foreground" />
                )}
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={() => setShowQRScanner(true)} className="h-10 w-10 rounded-full">
              <QrCode className="h-5 w-5" />
            </Button>
            {isOnline ? (
              <Button variant="ghost" size="icon" onClick={() => navigate("/tecnico/nuovo")} className="h-10 w-10 rounded-full">
                <Plus className="h-5 w-5" />
              </Button>
            ) : (
              <Button variant="ghost" size="icon" onClick={() => setShowOfflineTicketDialog(true)} className="h-10 w-10 rounded-full text-amber-500">
                <WifiOff className="h-5 w-5" />
              </Button>
            )}
            {activeSession && (
              <Badge variant="default" className="bg-green-500 animate-pulse text-[10px] px-1.5">Attivo</Badge>
            )}
          </div>
        </div>

        {activeSession && activeTab !== 'active' && (
          <Card 
            className="mx-4 mb-4 border-green-500 bg-green-50 dark:bg-green-950/20 cursor-pointer"
            onClick={() => navigate(`/tecnico/ticket/${activeSession.ticket_id}`)}
          >
            <CardContent className="py-3 px-4">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium line-clamp-1">
                    {activeSession.ticket?.subject || 'Intervento in corso'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeSession.ticket?.client?.company_name}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-green-600 dark:text-green-400">
                    {formatDuration(getElapsedMinutes())}
                  </p>
                  <p className="text-xs text-muted-foreground">Tempo</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </header>

      {/* Content */}
      <main>
        <PullToRefreshContainer onRefresh={handleRefresh} className="min-h-[calc(100dvh-180px)]">
          {activeTab === 'tickets' && (
            <div className="space-y-3">
              <NextBestActionCard />
              <TecnicoTicketList onSelectTicket={handleSelectTicket} />
            </div>
          )}
          {activeTab === 'chat' && <TecnicoChat />}
          {activeTab === 'planning' && <TecnicoDashboard />}
          <div className={activeTab === 'kb' ? '' : 'hidden'}>
            {isOnline ? <TecnicoKnowledgeBase /> : <OfflineKnowledgeBase />}
          </div>
          {activeTab === 'active' && !activeSession && (
            <div className="p-4 text-center py-20 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="mb-4">Nessun intervento in corso</p>
              <Button variant="outline" onClick={() => setActiveTab('tickets')}>Vedi ticket assegnati</Button>
            </div>
          )}
          {activeTab === 'history' && <TecnicoHistory />}
          {activeTab === 'storage' && <div className="p-4"><StorageManager /></div>}
          {activeTab === 'ink-status' && <TecnicoInkStatus onBack={() => setActiveTab('more')} />}
          {activeTab === 'vehicle' && <TecnicoVehicle />}
          {activeTab === 'fleet-stats' && <TecnicoFleetStats />}
          {activeTab === 'stats' && <TecnicoStats />}
          {activeTab === 'expenses' && <TecnicoExpenses />}
          {activeTab === 'route' && <TecnicoRouteOptimizer />}
          {activeTab === 'feedback' && <TecnicoFeedbackRequest />}
          {activeTab === 'summary' && <TecnicoDailySummary onBack={() => setActiveTab('more')} />}
          {activeTab === 'day-planner' && <TecnicoDayPlanner />}
          {activeTab === 'map' && <TecnicoMapView onBack={() => setActiveTab('more')} />}
          {activeTab === 'tools-check' && <TecnicoToolsCheck onBack={() => setActiveTab('more')} />}
          {activeTab === 'history-advanced' && <TecnicoAdvancedHistory onBack={() => setActiveTab('more')} />}
          {activeTab === 'before-after' && <TecnicoBeforeAfterReport onBack={() => setActiveTab('more')} />}
          {activeTab === 'notifications' && <TecnicoNotificationCenter onBack={() => setActiveTab('more')} />}
          {activeTab === 'team-benchmark' && <TecnicoTeamBenchmark onBack={() => setActiveTab('more')} />}
          {activeTab === 'quick-notes' && <TecnicoQuickNotes onBack={() => setActiveTab('more')} />}
          {activeTab === 'price-lists' && <TecnicoPriceLists onBack={() => setActiveTab('more')} />}
          {activeTab === 'settings' && <TecnicoSettings onBack={() => setActiveTab('more')} />}
          {activeTab === 'van-inventory' && <TecnicoVanInventory onBack={() => setActiveTab('more')} />}
          {activeTab === 'bulletin' && <TecnicoBulletinBoard onBack={() => setActiveTab('more')} />}
          {activeTab === 'maintenance-checklist' && <TecnicoMaintenanceChecklist onBack={() => setActiveTab('more')} />}
          {activeTab === 'hr-ferie' && <div className="p-4"><LeaveRequestsList /></div>}
          {activeTab === 'hr-timbrature' && <div className="p-4"><TimbraturaMobile /></div>}
          {activeTab === 'hr-presenze' && <div className="p-4"><AttendanceCalendar /></div>}
          {activeTab === 'hr-buste-paga' && (
            <div className="p-4 text-center py-20 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Buste paga - Prossimamente</p>
            </div>
          )}
          {activeTab === 'more' && (
            <div className="p-4">
              <h2 className="text-lg font-semibold mb-3">Altre Funzionalità</h2>
              <Accordion type="single" collapsible defaultValue="section-0" className="space-y-2">
                {MORE_SECTIONS.map((section, sIdx) => {
                  const SectionIcon = section.icon;
                  return (
                    <AccordionItem key={sIdx} value={`section-${sIdx}`} className="border rounded-lg overflow-hidden bg-card">
                      <AccordionTrigger className="px-4 py-3 hover:no-underline">
                        <div className="flex items-center gap-2.5">
                          <SectionIcon className="h-4.5 w-4.5 text-primary" />
                          <span className="text-sm font-semibold">{section.title}</span>
                          <span className="text-[10px] text-muted-foreground ml-1">({section.items.length})</span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-3 pb-3">
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {section.items.map(item => {
                            const Icon = item.icon;
                            return (
                              <Card 
                                key={item.id} 
                                className="cursor-pointer hover:bg-accent active:scale-95 transition-all duration-150 border-0 shadow-sm"
                                onClick={() => setActiveTab(item.id)}
                              >
                                <CardContent className="p-3 flex flex-col items-center gap-1.5">
                                  <div className="h-10 w-10 rounded-xl bg-muted/50 flex items-center justify-center">
                                    <Icon className={`h-5 w-5 ${item.color}`} />
                                  </div>
                                  <span className="text-[11px] sm:text-xs font-medium text-center leading-tight">{item.label}</span>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
              
              <div className="mt-6 pt-4 border-t space-y-2">
                <TecnicoDiagnosticsDialog />
                <Button
                  variant="outline"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={() => signOut()}
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Esci
                </Button>
              </div>
            </div>
          )}
        </PullToRefreshContainer>
      </main>

      {showQRScanner && <QRScanner onScan={handleQRScan} onClose={() => setShowQRScanner(false)} />}
      <CreateOfflineTicketDialog open={showOfflineTicketDialog} onOpenChange={setShowOfflineTicketDialog} />
      <LeavingAlertDialog
        open={!!leavingAlert}
        ticketSubject={leavingAlert?.ticketSubject ?? ""}
        clientName={leavingAlert?.clientName ?? ""}
        distance={leavingAlert?.distance ?? 0}
        onGoToTicket={handleLeavingGoToTicket}
        onDismiss={dismissLeavingAlert}
      />
      {showInstallPrompt && !isInstalled && <InstallPrompt variant="banner" onDismiss={() => setShowInstallPrompt(false)} />}
      <UpdatePrompt />
      
    </div>
  );
}
