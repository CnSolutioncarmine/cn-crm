import { Outlet, useLocation, useNavigate, useSearchParams, Navigate } from "react-router-dom";
import { TecnicoBottomNav, TecnicoTab } from "./TecnicoBottomNav";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { useTecnicoChatNotifications } from "@/hooks/useTecnicoChatNotifications";
import { useOffline } from "@/hooks/useOffline";
import { syncOfflineMutations } from "@/lib/offlineSync";
import { checkRateLimit, formatRetryAfter } from "@/lib/clientRateLimit";
import { toast } from "sonner";
import { OfflineBanner } from "./OfflineBanner";
import { SessionConflictDialog } from "./SessionConflictDialog";
import { TecnicoSOSButton } from "./TecnicoSOSButton";
import { useSessionConflictDetector } from "@/hooks/useSessionConflictDetector";
import { useTecnicoPushAlerts } from "@/hooks/useTecnicoPushAlerts";
import { useTecnicoEditAlerts } from "@/hooks/useTecnicoEditAlerts";
import { useTecnicoTelemetry } from "@/hooks/useTecnicoTelemetry";
import { useGlobalErrorTracker } from "@/hooks/useGlobalErrorTracker";
import { useGeofenceManager } from "@/hooks/useGeofenceManager";
import { useNativePushRegistration } from "@/hooks/useNativePushRegistration";
import { TecnicoErrorBoundary } from "./TecnicoErrorBoundary";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { TecnicoGuidedTour } from "./TecnicoGuidedTour";
import { PWAUpdatePrompt } from "./PWAUpdatePrompt";
import { TecnicoMorningBriefing } from "./TecnicoMorningBriefing";
import { TecnicoDrivingMode } from "./TecnicoDrivingMode";
import { useDrivingMode } from "@/hooks/useDrivingMode";
import { Loader2, AlertTriangle, RefreshCw, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthContext } from "@/contexts/AuthContext";
import { TechnicianGPSProvider } from "@/contexts/TechnicianGPSContext";

/**
 * Outer layout wrapper. Its single responsibility is to safely resolve the
 * current employee and route the user to the correct sub-state:
 *   - loading => spinner
 *   - employee not found => human-readable error screen
 *   - employee ok => mount the real layout
 *
 * The whole tree is wrapped in `TecnicoErrorBoundary` so any crash inside
 * `TecnicoLayoutInner` (or any child component / hook) renders a recovery
 * UI instead of a blank page.
 */
export function TecnicoLayout() {
  return (
    <TecnicoErrorBoundary scope="App tecnico">
      <TecnicoLayoutBootstrap />
    </TecnicoErrorBoundary>
  );
}

function TecnicoLayoutBootstrap() {
  const { session, loading: authLoading, isAdmin, isTecnico } = useAuthContext();
  const {
    data: employee,
    isLoading: employeeLoading,
    error: employeeError,
    refetch: refetchEmployee,
  } = useCurrentEmployee();
  const { signOut } = useAuthContext();

  // Not logged in at all → kick to login (RoleProtectedRoute already covers
  // this, but keep a defensive fallback so this layout never renders without
  // a session).
  if (!authLoading && !session) {
    return <Navigate to="/auth" replace />;
  }

  // Auth or employee fetch still resolving → spinner.
  if (authLoading || employeeLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          Caricamento profilo tecnico…
        </p>
      </div>
    );
  }

  // Employee fetch failed (network / RLS) → readable error.
  if (employeeError) {
    return (
      <BootstrapError
        title="Impossibile caricare il profilo"
        description="Si è verificato un errore nel recupero del tuo profilo dipendente. Verifica la connessione e riprova."
        details={(employeeError as Error)?.message}
        primaryLabel="Riprova"
        onPrimary={async () => {
          await refetchEmployee();
        }}
        onSignOut={async () => {
          await signOut();
          window.location.href = "/auth";
        }}
      />
    );
  }

  // Account loggato ma senza riga in employees, o non flaggato come tecnico.
  // Gli admin possono comunque entrare nella vista tecnico per supervisione.
  if (!employee && !isAdmin) {
    return (
      <BootstrapError
        title="Profilo tecnico non disponibile"
        description="Il tuo account non risulta collegato a un dipendente attivo. Contatta l'amministratore."
        primaryLabel="Riprova"
        onPrimary={async () => {
          await refetchEmployee();
        }}
        onSignOut={async () => {
          await signOut();
          window.location.href = "/auth";
        }}
      />
    );
  }

  if (employee && !isTecnico && !isAdmin) {
    return (
      <BootstrapError
        title="Accesso non autorizzato"
        description="Il tuo account non ha il flag di tecnico attivo. Contatta l'amministratore se ritieni sia un errore."
        onSignOut={async () => {
          await signOut();
          window.location.href = "/auth";
        }}
      />
    );
  }

  // All checks passed: mount the real layout. We pass the resolved
  // employeeId so downstream hooks that need it never see `undefined`
  // during the first render.
  return (
    <TechnicianGPSProvider>
      <TecnicoLayoutInner employeeId={employee?.id ?? null} />
    </TechnicianGPSProvider>
  );
}

interface TecnicoLayoutInnerProps {
  employeeId: string | null;
}

function TecnicoLayoutInner({ employeeId }: TecnicoLayoutInnerProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: activeSession, isLoading: isLoadingSession } = useActiveSession(
    employeeId ?? undefined,
  );
  const { unreadCount } = useTecnicoChatNotifications();
  const { isOnline, pendingCount, isSyncing, refreshPendingCount } = useOffline();
  const [syncProgress, setSyncProgress] = useState(0);

  // Server-first session resume: rileva conflitti tra cache locale e stato server
  const { conflict, closeWithDiscard, closeWithKeep } = useSessionConflictDetector(
    activeSession,
    isLoadingSession,
  );

  // Push alerts: assigned tickets, SLA warnings (best-effort)
  useTecnicoPushAlerts(!!employeeId);
  // Notify on ticket edits done by responsabile tecnico (or anyone else)
  useTecnicoEditAlerts(!!employeeId);

  // Telemetria globale + flush eventi offline
  useTecnicoTelemetry();
  // Tracking errori globali (window.error, unhandledrejection)
  useGlobalErrorTracker();

  // App nativa (Capacitor): geofence 50m in background + push token FCM/APNs
  useGeofenceManager();
  useNativePushRegistration();

  // Driving Mode (opt-in da impostazioni)
  const driving = useDrivingMode();

  const handleManualSync = async () => {
    const rl = checkRateLimit("manual-sync", 5, 60 * 1000);
    if (!rl.allowed) {
      toast.error(`Sync già attivo. Riprova tra ${formatRetryAfter(rl.retryAfterMs)}.`);
      return;
    }
    setSyncProgress(10);
    await syncOfflineMutations();
    setSyncProgress(100);
    await refreshPendingCount();
    setTimeout(() => setSyncProgress(0), 500);
  };

  // Determine active tab from current route or query param
  const getActiveTab = (): TecnicoTab => {
    const path = location.pathname;
    if (path.startsWith('/tecnico/ticket/')) return 'active';
    if (path.startsWith('/tecnico/nuovo')) return 'tickets';
    if (path.startsWith('/tecnico/macchina/')) return 'tickets';
    // Check query param for tab
    const tabParam = searchParams.get('tab') as TecnicoTab | null;
    if (tabParam) return tabParam;
    return 'tickets';
  };

  const handleTabChange = (tab: TecnicoTab) => {
    if (tab === 'active' && activeSession) {
      navigate(`/tecnico/ticket/${activeSession.ticket_id}`);
      return;
    }
    // For main tabs, navigate to the tecnico root and let TecnicoMobile handle the tab state
    // We use a query param to communicate which tab to open
    navigate(`/tecnico?tab=${tab}`);
  };

  return (
    <div className="tecnico-app h-[100dvh] bg-background flex flex-col overflow-hidden">
      <OfflineBanner
        isOnline={isOnline}
        pendingCount={pendingCount}
        isSyncing={isSyncing}
        syncProgress={syncProgress}
        onSync={handleManualSync}
      />
      <SessionConflictDialog
        open={conflict.open}
        onOpenChange={(o) => { if (!o) closeWithKeep(); }}
        conflictReason={conflict.reason}
        localTicketSubject={conflict.localTicketSubject}
        onDiscardLocal={() => {
          closeWithDiscard();
          queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
        }}
        onKeepLocal={closeWithKeep}
      />
      <div className="flex-1 pb-16 overflow-y-auto">
        <TecnicoErrorBoundary scope="Vista tecnico">
          <Outlet />
        </TecnicoErrorBoundary>
      </div>
      <TecnicoSOSButton />
      <TecnicoBottomNav
        activeTab={getActiveTab()}
        onTabChange={handleTabChange}
        hasActiveSession={!!activeSession}
        unreadMessages={unreadCount}
      />
      <TecnicoGuidedTour />
      <TecnicoMorningBriefing />
      <PWAUpdatePrompt />
      {driving.isDriving && (
        <TecnicoDrivingMode
          speedKmh={driving.speedKmh}
          onDismiss={() => driving.setEnabled(false)}
        />
      )}
    </div>
  );
}

interface BootstrapErrorProps {
  title: string;
  description: string;
  details?: string;
  primaryLabel?: string;
  onPrimary?: () => void | Promise<void>;
  onSignOut?: () => void | Promise<void>;
}

function BootstrapError({
  title,
  description,
  details,
  primaryLabel,
  onPrimary,
  onSignOut,
}: BootstrapErrorProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="mx-auto w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertTriangle className="h-7 w-7 text-destructive" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
          {details && (
            <details className="text-left">
              <summary className="text-[11px] text-muted-foreground/80 cursor-pointer mt-2">
                Dettagli tecnici
              </summary>
              <pre className="text-[11px] text-muted-foreground/80 font-mono mt-2 px-2 py-1.5 bg-muted/40 rounded text-left break-all whitespace-pre-wrap">
                {details}
              </pre>
            </details>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {onPrimary && (
            <Button onClick={() => void onPrimary()} className="w-full">
              <RefreshCw className="h-4 w-4 mr-2" />
              {primaryLabel ?? "Riprova"}
            </Button>
          )}
          {onSignOut && (
            <Button
              onClick={() => void onSignOut()}
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Esci e torna al login
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
