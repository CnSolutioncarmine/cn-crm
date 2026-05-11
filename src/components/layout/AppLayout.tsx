import { ReactNode } from "react";
import { CRMBottomNav } from "./CRMBottomNav";
import { AppSidebar } from "./AppSidebar";
import { OfflineBanner } from "./OfflineIndicator";
import { AppBreadcrumbs } from "./AppBreadcrumbs";
import { Search, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation, useNavigate } from "react-router-dom";
import { useIsCompact } from "@/hooks/use-tablet";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { JarvisFloatingWidget } from "@/components/jarvis/JarvisFloatingWidget";
import { cn } from "@/lib/utils";
interface AppLayoutProps {
  children: ReactNode;
}

const pageTitles: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Dashboard", subtitle: "Panoramica delle attività" },
  "/clienti": { title: "Clienti", subtitle: "Gestione anagrafica clienti" },
  "/preventivi": { title: "Preventivi", subtitle: "Gestione preventivi" },
  "/preventivi/noleggio": { title: "Preventivi Noleggio", subtitle: "Gestione noleggio stampanti" },
  "/preventivi/vendita": { title: "Preventivi Vendita", subtitle: "Gestione vendite prodotti" },
  "/contratti": { title: "Contratti", subtitle: "Gestione contratti attivi" },
  "/macchine": { title: "Macchine", subtitle: "Parco macchine installate" },
  "/spedizioni": { title: "Spedizioni", subtitle: "Gestione consegne e spedizioni" },
  "/spedizioni/zone": { title: "Zone Spedizione", subtitle: "Gestione zone di consegna" },
  "/spedizioni/citta": { title: "Città-Zone", subtitle: "Associazione città alle zone" },
  "/spedizioni/storico": { title: "Storico Spedizioni", subtitle: "Archivio consegne completate" },
  "/hr/dashboard": { title: "Dashboard HR", subtitle: "Statistiche e panoramica personale" },
  "/hr/dipendenti": { title: "Dipendenti", subtitle: "Gestione anagrafica personale" },
  "/hr/presenze": { title: "Presenze Mensili", subtitle: "Calendario presenze e assenze" },
  "/hr/timbrature": { title: "Timbrature", subtitle: "Registra entrate e uscite" },
  "/hr/ferie": { title: "Ferie e Permessi", subtitle: "Richieste e approvazioni" },
  "/hr/spese": { title: "Note Spese", subtitle: "Gestione rimborsi e trasferte" },
  "/impostazioni": { title: "Impostazioni", subtitle: "Configurazione sistema e orari" },
  "/aziende": { title: "Aziende", subtitle: "Gestione aziende e membri" },
  "/report": { title: "Report", subtitle: "Analisi e statistiche" },
  "/notifiche": { title: "Notifiche", subtitle: "Centro notifiche e avvisi" },
  "/install": { title: "Installa App", subtitle: "Aggiungi alla schermata home" },
  "/chat": { title: "Chat", subtitle: "Messaggistica aziendale e assistenza" },
  "/pipeline": { title: "Pipeline Vendite", subtitle: "Gestione opportunità commerciali" },
  "/pipeline/settings": { title: "Impostazioni Pipeline", subtitle: "Configura pipeline e stati" },
  "/marketing": { title: "Marketing", subtitle: "Campagne, template e automazioni" },
  "/commissioni": { title: "Commissioni", subtitle: "Gestione commissioni vendita" },
  "/commissioni/nuova": { title: "Nuova Commissione", subtitle: "Compila una nuova commissione" },
  "/segnalatori": { title: "Elenco Segnalatori", subtitle: "Gestione segnalatori e commissioni" },
  "/documenti-erp": { title: "Documenti ERP", subtitle: "Fatture, DDT e note di credito da Business Cube" },
};

export function AppLayout({ children }: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const pageInfo = pageTitles[location.pathname] || { title: "CRM", subtitle: "" };
  const isMobile = useIsCompact();
  const isChatPage = location.pathname === '/chat';
  // Show back button on sub-pages (not root "/")
  const isSubPage = location.pathname !== "/" && location.pathname !== "/auth";
  const showBackButton = isMobile && isSubPage && !isChatPage;

  return (
    <div className="h-[100dvh] overflow-hidden bg-background flex">
      {/* Offline Banner */}
      <OfflineBanner />
      
      {/* Desktop Sidebar - hidden below xl */}
      <AppSidebar />

      {/* Bottom Nav - visible only below xl */}
      <div className="xl:hidden">
        <CRMBottomNav />
      </div>
      
      {/* Main Content Area */}
      <main className="h-[100dvh] flex flex-col flex-1 min-w-0 w-full">
        {/* Top Header - only on mobile/tablet, hidden on desktop where sidebar provides context */}
        <header className="flex-shrink-0 bg-background/80 backdrop-blur-md border-b border-border safe-area-top z-20 xl:hidden">
          <div className={cn(
            "flex items-center justify-between py-3",
            isMobile ? "px-4" : "px-4 md:px-8 md:py-4"
          )}>
            <div className="min-w-0 flex items-center gap-2">
              {showBackButton && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 -ml-2"
                  onClick={() => window.history.length > 2 ? navigate(-1) : navigate("/")}
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              )}
              <div className="min-w-0">
                <h1 className={cn(
                  "font-heading font-bold text-foreground truncate",
                  isMobile ? "text-lg" : "text-lg md:text-2xl"
                )}>
                  {pageInfo.title}
                </h1>
                {!isMobile && (
                  <p className="text-xs md:text-sm text-muted-foreground hidden sm:block">{pageInfo.subtitle}</p>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2 md:gap-4">
              {!isMobile && (
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Cerca clienti, preventivi..."
                    className="w-72 pl-10 pr-4 py-2 bg-muted rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                  />
                </div>
              )}
              <NotificationCenter />
            </div>
          </div>
        </header>

        {/* Scrollable Page Content */}
        <div className="flex-1 overflow-y-auto">
          <div className={cn(
            isChatPage 
              ? "h-full" 
              : "p-4 md:p-6 xl:px-5 xl:py-5",
            !isChatPage && "pb-[calc(5rem+env(safe-area-inset-bottom))] xl:pb-5"
          )}>
            {/* Breadcrumbs - Desktop only */}
            {!isMobile && !isChatPage && <AppBreadcrumbs />}
            {children}
          </div>
        </div>
      </main>
      <JarvisFloatingWidget />
    </div>
  );
}
