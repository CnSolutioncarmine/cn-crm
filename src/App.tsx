// App.tsx - Main application entry point - v5 (offline-first)
import { Suspense, useEffect, useState } from "react";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { CompanyProvider } from "@/contexts/CompanyContext";
import { ChatNotificationProvider } from "@/contexts/ChatNotificationContext";
import { OfflineIndicator } from "@/components/offline/OfflineIndicator";
import { AppUpdateNotifier } from "@/components/AppUpdateNotifier";
import { AppLayout } from "@/components/layout/AppLayout";
import { RoleProtectedRoute } from "@/components/auth/RoleProtectedRoute";
import { Loader2 } from "lucide-react";
import { useMPSAutoSync } from "@/hooks/useMPSAutoSync";
import { createOfflineQueryClient, hydrateQueryClient } from "@/lib/offlineQueryClient";
import Index from "./pages/Index";
import { isDottoreHostname } from "@/lib/dottore/hostname";
import { DottoreApp } from "@/DottoreApp";

// Lazy load all pages for code-splitting
const Catalogo = lazy(() => import("./pages/Catalogo"));
const StorefrontProductDetail = lazy(() => import("./pages/StorefrontProductDetail"));
const Auth = lazy(() => import("./pages/Auth"));
const PublicARDevice = lazy(() => import("./pages/PublicARDevice"));
const PrinterWebConsole = lazy(() => import("./pages/PrinterWebConsole"));
const Clienti = lazy(() => import("./pages/Clienti"));
const ClienteDettaglio = lazy(() => import("./pages/ClienteDettaglio"));
const ClienteNuovo = lazy(() => import("./pages/ClienteNuovo"));
const EcommerceOrderManage = lazy(() => import("./pages/EcommerceOrderManage"));
const Preventivi = lazy(() => import("./pages/Preventivi"));
const PreventiviNoleggio = lazy(() => import("./pages/PreventiviNoleggio"));
const PreventiviVendita = lazy(() => import("./pages/PreventiviVendita"));
const Contratti = lazy(() => import("./pages/Contratti"));
const ContrattoForm = lazy(() => import("./pages/ContrattoForm"));
const ContractWizard = lazy(() => import("./components/contratti/wizard/ContractWizard"));
const ContrattoDettaglio = lazy(() => import("./pages/ContrattoDettaglio"));
const GruppiContratto = lazy(() => import("./pages/GruppiContratto"));
const GruppoContrattoDetail = lazy(() => import("./pages/GruppoContrattoDetail"));
const RentalDDTs = lazy(() => import("./pages/RentalDDTs"));
const Macchine = lazy(() => import("./pages/Macchine"));
const MIFDettaglio = lazy(() => import("./pages/MIFDettaglio"));
const Ticket = lazy(() => import("./pages/Ticket"));
const MyTickets = lazy(() => import("./pages/MyTickets"));
const TicketDettaglio = lazy(() => import("./pages/TicketDettaglio"));
const TicketKPI = lazy(() => import("./pages/TicketKPI"));
const TicketCalendar = lazy(() => import("./pages/TicketCalendar"));
const TicketMap = lazy(() => import("./pages/TicketMap"));
const TicketNotificationsHistory = lazy(() => import("./pages/TicketNotificationsHistory"));
const Dipendenti = lazy(() => import("./pages/Dipendenti"));
const Timbrature = lazy(() => import("./pages/Timbrature"));
const FeriePermessi = lazy(() => import("./pages/FeriePermessi"));
const DashboardHR = lazy(() => import("./pages/DashboardHR"));
const NoteSpese = lazy(() => import("./pages/NoteSpese"));
const Presenze = lazy(() => import("./pages/Presenze"));
const MioBustePaga = lazy(() => import("./pages/MioBustePaga"));
const DPIManagement = lazy(() => import("./pages/DPIManagement"));
const DPIMieDotazioni = lazy(() => import("./pages/DPIMieDotazioni"));
const Report = lazy(() => import("./pages/Report"));
const Notifiche = lazy(() => import("./pages/Notifiche"));
const Impostazioni = lazy(() => import("./pages/Impostazioni"));
const Spedizioni = lazy(() => import("./pages/Spedizioni"));
const SpedizioniZone = lazy(() => import("./pages/SpedizioniZone"));
const SpedizioniCitta = lazy(() => import("./pages/SpedizioniCitta"));
const SpedizioniStorico = lazy(() => import("./pages/SpedizioniStorico"));
const Prodotti = lazy(() => import("./pages/Prodotti"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const GuideIntervento = lazy(() => import("./pages/GuideIntervento"));
const Materiali = lazy(() => import("./pages/Materiali"));
const Automezzi = lazy(() => import("./pages/Automezzi"));
const VeicoloForm = lazy(() => import("./pages/VeicoloForm"));
const ListiniAssistenza = lazy(() => import("./pages/ListiniAssistenza"));
const ListinoForm = lazy(() => import("./pages/ListinoForm"));
const ListiniProdotti = lazy(() => import("./pages/ListiniProdotti"));
const Aziende = lazy(() => import("./pages/Aziende"));
const Install = lazy(() => import("./pages/Install"));
const AgentInstallDocs = lazy(() => import("./pages/AgentInstallDocs"));
const AdminTecnicoErrors = lazy(() => import("./pages/admin/AdminTecnicoErrors"));
const AdminTecnicoUx = lazy(() => import("./pages/admin/AdminTecnicoUx"));
const AdminPartsRequests = lazy(() => import("./pages/admin/AdminPartsRequests"));
const AdminKbReview = lazy(() => import("./pages/admin/AdminKbReview"));
const AdminKpi = lazy(() => import("./pages/admin/AdminKpi"));
const AdminTicketRouting = lazy(() => import("./pages/admin/AdminTicketRouting"));
const AdminEmailLog = lazy(() => import("./pages/admin/AdminEmailLog"));
const AdminNotificationsAudit = lazy(() => import("./pages/admin/AdminNotificationsAudit"));
const Chat = lazy(() => import("./pages/Chat"));
const ChatWidget = lazy(() => import("./pages/ChatWidget"));
const CustomerAuth = lazy(() => import("./pages/CustomerAuth"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const CustomerChatPage = lazy(() => import("./pages/CustomerChatPage"));
const InstallationPhotoUpload = lazy(() => import("./pages/portale/InstallationPhotoUpload"));
const NotFound = lazy(() => import("./pages/NotFound"));
const ImportDati = lazy(() => import("./pages/ImportDati"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Pipeline = lazy(() => import("./pages/Pipeline"));
const PipelineSettings = lazy(() => import("./pages/PipelineSettings"));
const PipelineAutomations = lazy(() => import("./pages/PipelineAutomations"));
const ReportCommerciale = lazy(() => import("./pages/ReportCommerciale"));
const CRMDashboard = lazy(() => import("./pages/CRMDashboard"));
const Formazione = lazy(() => import("./pages/Formazione"));
const CorsoDettaglio = lazy(() => import("./pages/CorsoDettaglio"));
const LezionePlayer = lazy(() => import("./pages/LezionePlayer"));
const GestioneFormazione = lazy(() => import("./pages/GestioneFormazione"));
const CorsoDettaglioAdmin = lazy(() => import("./pages/CorsoDettaglioAdmin"));
const PreventiviWeb = lazy(() => import("./pages/PreventiviWeb"));
const ProgettiWeb = lazy(() => import("./pages/ProgettiWeb"));
const ProgettoWebDettaglio = lazy(() => import("./pages/ProgettoWebDettaglio"));
const CatalogoServiziWeb = lazy(() => import("./pages/CatalogoServiziWeb"));
const ContrattiWeb = lazy(() => import("./pages/ContrattiWeb"));
const Fatturazione = lazy(() => import("./pages/Fatturazione"));
const FatturazioneGenera = lazy(() => import("./pages/FatturazioneGenera"));
const BillingDashboardUnified = lazy(() => import("./pages/BillingDashboardUnified"));
const ContractSignaturePage = lazy(() => import("./pages/ContractSignaturePage"));
const AutomationDashboard = lazy(() => import("./pages/AutomationDashboard"));
const TecnicoLayout = lazy(() => import("./components/tecnico/TecnicoLayout").then(m => ({ default: m.TecnicoLayout })));
const TecnicoMobile = lazy(() => import("./pages/TecnicoMobile"));
const TecnicoTicketDetail = lazy(() => import("./components/tecnico/TecnicoTicketDetail").then(m => ({ default: m.TecnicoTicketDetail })));
const TecnicoNewTicket = lazy(() => import("./components/tecnico/TecnicoNewTicket").then(m => ({ default: m.TecnicoNewTicket })));
const TecnicoMacchina = lazy(() => import("./pages/TecnicoMacchina"));
const MPSMonitor = lazy(() => import("./pages/MPSMonitor"));
const MPSFleetDashboard = lazy(() => import("./pages/MPSFleetDashboard"));
const MPSClientDashboard = lazy(() => import("./pages/MPSClientDashboard"));
const MPSTechnicalDashboard = lazy(() => import("./pages/MPSTechnicalDashboard"));
const MPSCommercialDashboard = lazy(() => import("./pages/MPSCommercialDashboard"));
const MPSLogisticsDashboard = lazy(() => import("./pages/MPSLogisticsDashboard"));
const MPSKpiAnalytics = lazy(() => import("./pages/MPSKpiAnalytics"));
const Magazzino = lazy(() => import("./pages/Magazzino"));
const Fornitori = lazy(() => import("./pages/Fornitori"));
const OrdiniAcquisto = lazy(() => import("./pages/OrdiniAcquisto"));
const Scadenziario = lazy(() => import("./pages/Scadenziario"));
const Incassi = lazy(() => import("./pages/Incassi"));
const Vendite = lazy(() => import("./pages/Vendite"));
const ServiziVendita = lazy(() => import("./pages/ServiziVendita"));
const GaranzieVendita = lazy(() => import("./pages/GaranzieVendita"));
const TrasferimentiMIF = lazy(() => import("./pages/TrasferimentiMIF"));
const VenditaDettaglio = lazy(() => import("./pages/VenditaDettaglio"));
const Acquisti = lazy(() => import("./pages/Acquisti"));
const AcquistoDettaglio = lazy(() => import("./pages/AcquistoDettaglio"));
const InvoiceTemplates = lazy(() => import("./pages/InvoiceTemplates"));
const AuditLog = lazy(() => import("./pages/AuditLog"));
const ManagerDashboard = lazy(() => import("./pages/ManagerDashboard"));
const Modelli = lazy(() => import("./pages/Modelli"));
const ModelloDettaglio = lazy(() => import("./pages/ModelloDettaglio"));
const ModelliConfronto = lazy(() => import("./pages/ModelliConfronto"));
const Consumabili = lazy(() => import("./pages/Consumabili"));
const AcceptInvitation = lazy(() => import("./pages/AcceptInvitation"));
const CustomerSupportChat = lazy(() => import("./pages/CustomerSupportChat"));
const AIConversationMonitor = lazy(() => import("./pages/AIConversationMonitor"));
const Marketing = lazy(() => import("./pages/Marketing"));
const MarketingQrCode = lazy(() => import("./pages/MarketingQrCode"));
const QrRedirect = lazy(() => import("./pages/QrRedirect"));
const PrinterQrLabels = lazy(() => import("./pages/PrinterQrLabels"));
const PrinterAssistancePublic = lazy(() => import("./pages/PrinterAssistancePublic"));
const AITrainingCenter = lazy(() => import("./pages/AITrainingCenter"));
const AIAnalyticsDashboard = lazy(() => import("./pages/AIAnalyticsDashboard"));
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const OrderSuccess = lazy(() => import("./pages/OrderSuccess"));
const QuoteAcceptancePage = lazy(() => import("./pages/QuoteAcceptancePage"));
const ListiniVendita = lazy(() => import("./pages/ListiniVendita"));
const EcommerceImpostazioni = lazy(() => import("./pages/EcommerceImpostazioni"));
const EcommercePricingIntelligence = lazy(() => import("./pages/EcommercePricingIntelligence"));
const EcommercePagineSito = lazy(() => import("./pages/EcommercePagineSito"));
const SegnalazioniCommerciali = lazy(() => import("./pages/SegnalazioniCommerciali"));
const Commissioni = lazy(() => import("./pages/Commissioni"));
const CommissioneForm = lazy(() => import("./pages/CommissioneForm"));
const CommissioneUploadPage = lazy(() => import("./pages/CommissioneUploadPage"));
const CommissioneSignPage = lazy(() => import("./pages/CommissioneSignPage"));
const PreventivoNoleggioForm = lazy(() => import("./pages/PreventivoNoleggioForm"));
const PreventivoVenditaForm = lazy(() => import("./pages/PreventivoVenditaForm"));
const Segnalatori = lazy(() => import("./pages/Segnalatori"));
const Leads = lazy(() => import("./pages/Leads"));
const VenditeTarget = lazy(() => import("./pages/VenditeTarget"));
const DocumentiERP = lazy(() => import("./pages/DocumentiERP"));
const ZyxelNebula = lazy(() => import("./pages/ZyxelNebula"));
const PdfVisualEditorList = lazy(() => import("./pages/PdfVisualEditorList"));
const PdfVisualEditor = lazy(() => import("./pages/PdfVisualEditor"));
const PdfVisualEditorCompile = lazy(() => import("./pages/PdfVisualEditorCompile"));
const AgentManagement = lazy(() => import("./pages/AgentManagement"));
const MPSCoverageReport = lazy(() => import("./pages/MPSCoverageReport"));
const DownloadAgent = lazy(() => import("./pages/DownloadAgent"));
const AgentReleases = lazy(() => import("./pages/admin/AgentReleases"));
const AgentControlCenterShell = lazy(() => import("./components/agent/control-center/AgentControlCenterShell").then(m => ({ default: m.AgentControlCenterShell })));
const AgentCenterHome = lazy(() => import("./pages/agent-center/AgentCenterHome"));
const AgentCenterNetwork = lazy(() => import("./pages/agent-center/AgentCenterNetwork"));
const AgentCenterDeviceDetail = lazy(() => import("./pages/agent-center/AgentCenterDeviceDetail"));
const AgentCenterLogs = lazy(() => import("./pages/agent-center/AgentCenterLogs"));
const AgentCenterAI = lazy(() => import("./pages/agent-center/AgentCenterAI"));
const AgentCenterEnergy = lazy(() => import("./pages/agent-center/AgentCenterEnergy"));
const AgentCenterBenchmarks = lazy(() => import("./pages/agent-center/AgentCenterBenchmarks"));
const AgentCenterConfig = lazy(() => import("./pages/agent-center/AgentCenterConfig"));
const AgentCenterPrinters = lazy(() => import("./pages/agent-center/AgentCenterPrinters"));
const AgentCenterPlaceholder = lazy(() => import("./pages/agent-center/AgentCenterEnergy").then(m => ({ default: m.AgentCenterPlaceholderPage })));
const TeamMappaLive = lazy(() => import("./pages/TeamMappaLive"));
const TeamAttivitaLive = lazy(() => import("./pages/TeamAttivitaLive"));
const CrmDottorePratiche = lazy(() => import("./pages/CrmDottorePratiche"));
const CrmVenditoriEsterni = lazy(() => import("./pages/CrmVenditoriEsterni"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Jarvis = lazy(() => import("./pages/Jarvis"));
const JarvisTraining = lazy(() => import("./pages/jarvis/JarvisTraining"));

const queryClient = createOfflineQueryClient();

// Hydrate cache from IndexedDB on startup
hydrateQueryClient(queryClient).catch(() => {});


// Loading fallback component
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

// Component to run background MPS sync
const MPSBackgroundSync = () => {
  useMPSAutoSync();
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <OfflineIndicator />
      <AppUpdateNotifier />
      <BrowserRouter>
        <AuthProvider>
          {isDottoreHostname() ? (
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/*" element={<DottoreApp />} />
              </Routes>
            </Suspense>
          ) : (
          <CompanyProvider>
            <ChatNotificationProvider>
            <MPSBackgroundSync />
            <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              {/* Dottore delle Stampanti — accessibile anche da crm.cnsolution.it/dottore */}
              <Route path="/dottore/*" element={<DottoreApp />} />
              <Route path="/ar/device/:id" element={<PublicARDevice />} />
              <Route path="/printer-console" element={<PrinterWebConsole />} />
              <Route path="/q/:slug" element={<QrRedirect />} />
              <Route path="/p/:shortCode/*" element={<PrinterAssistancePublic />} />
              <Route path="/" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Index />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/clienti" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Clienti />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/clienti/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ClienteDettaglio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/clienti/:clientId/ordine/:orderId" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <EcommerceOrderManage />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/clienti/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ClienteNuovo />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/crm-dashboard" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <CRMDashboard />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Preventivi />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/noleggio" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventiviNoleggio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/noleggio/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventivoNoleggioForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/noleggio/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventivoNoleggioForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/vendita" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventiviVendita />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/vendita/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventivoVenditaForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/preventivi/vendita/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <PreventivoVenditaForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/contratti" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Contratti />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/contratti/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ContractWizard />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/contratti/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ContrattoDettaglio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/contratti/:id/modifica" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ContrattoForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/gruppi-contratto" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <GruppiContratto />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ddt-noleggio" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <RentalDDTs />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/gruppi-contratto/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <GruppoContrattoDetail />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/macchine" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Macchine />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/macchine/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <MIFDettaglio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/zyxel-nebula" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ZyxelNebula />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Ticket />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/miei" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <MyTickets />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/automazioni" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <AutomationDashboard />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/kpi" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketKPI />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/calendario" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketCalendar />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/notifiche" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketNotificationsHistory />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/guide" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <GuideIntervento />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/materiali" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Materiali />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/automezzi" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Automezzi />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/automezzi/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <VeicoloForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/automezzi/:id/modifica" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <VeicoloForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/listini" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ListiniAssistenza />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/listini/nuovo" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ListinoForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/listini/:id/modifica" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ListinoForm />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/assistenza/listini-prodotti" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ListiniProdotti />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/mappa" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketMap />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/:id" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketDettaglio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ticket/:id/modifica" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <TicketDettaglio />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/report" element={
                <RoleProtectedRoute requireHRAccess>
                  <AppLayout>
                    <Report />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/notifiche" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Notifiche />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* HR Routes - require HR or Admin access */}
              <Route path="/hr/dipendenti" element={
                <RoleProtectedRoute requireHRAccess>
                  <AppLayout>
                    <Dipendenti />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/presenze" element={
                <RoleProtectedRoute requireHRAccess>
                  <AppLayout>
                    <Presenze />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/dashboard" element={
                <RoleProtectedRoute requireHRAccess>
                  <AppLayout>
                    <DashboardHR />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Employee accessible HR routes */}
              <Route path="/hr/timbrature" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Timbrature />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/ferie" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <FeriePermessi />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/spese" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <NoteSpese />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/buste-paga" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <MioBustePaga />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/dpi" element={
                <RoleProtectedRoute requireHRAccess>
                  <AppLayout>
                    <DPIManagement />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/hr/dpi-dotazioni" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <DPIMieDotazioni />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Spedizioni Routes */}
              <Route path="/spedizioni" element={<RoleProtectedRoute><AppLayout><Spedizioni /></AppLayout></RoleProtectedRoute>} />
              <Route path="/spedizioni/zone" element={<RoleProtectedRoute requireHRAccess><AppLayout><SpedizioniZone /></AppLayout></RoleProtectedRoute>} />
              <Route path="/spedizioni/citta" element={<RoleProtectedRoute requireHRAccess><AppLayout><SpedizioniCitta /></AppLayout></RoleProtectedRoute>} />
              <Route path="/spedizioni/storico" element={<RoleProtectedRoute><AppLayout><SpedizioniStorico /></AppLayout></RoleProtectedRoute>} />
              {/* Prodotti */}
              <Route path="/prodotti" element={<RoleProtectedRoute><AppLayout><Prodotti /></AppLayout></RoleProtectedRoute>} />
              <Route path="/prodotti/:id" element={<RoleProtectedRoute><AppLayout><ProductDetail /></AppLayout></RoleProtectedRoute>} />
              {/* Marketing */}
              <Route path="/marketing" element={<RoleProtectedRoute><AppLayout><Marketing /></AppLayout></RoleProtectedRoute>} />
              <Route path="/marketing/qr-code" element={<RoleProtectedRoute><AppLayout><MarketingQrCode /></AppLayout></RoleProtectedRoute>} />
              <Route path="/marketing/etichette-stampanti" element={<RoleProtectedRoute><AppLayout><PrinterQrLabels /></AppLayout></RoleProtectedRoute>} />
              {/* Vendite */}
              <Route path="/vendite" element={<RoleProtectedRoute><AppLayout><Vendite /></AppLayout></RoleProtectedRoute>} />
              <Route path="/vendite/target" element={<RoleProtectedRoute><AppLayout><VenditeTarget /></AppLayout></RoleProtectedRoute>} />
              <Route path="/vendite/servizi" element={<RoleProtectedRoute><AppLayout><ServiziVendita /></AppLayout></RoleProtectedRoute>} />
              <Route path="/parco-macchine/garanzie" element={<RoleProtectedRoute><AppLayout><GaranzieVendita /></AppLayout></RoleProtectedRoute>} />
              <Route path="/parco-macchine/trasferimenti" element={<RoleProtectedRoute><AppLayout><TrasferimentiMIF /></AppLayout></RoleProtectedRoute>} />
              <Route path="/vendite/:id" element={<RoleProtectedRoute><AppLayout><VenditaDettaglio /></AppLayout></RoleProtectedRoute>} />
              {/* Acquisti */}
              <Route path="/acquisti" element={<RoleProtectedRoute><AppLayout><Acquisti /></AppLayout></RoleProtectedRoute>} />
              <Route path="/acquisti/:id" element={<RoleProtectedRoute><AppLayout><AcquistoDettaglio /></AppLayout></RoleProtectedRoute>} />
              {/* Formazione Dipendenti */}
              <Route path="/formazione" element={<RoleProtectedRoute><Formazione /></RoleProtectedRoute>} />
              <Route path="/formazione/corso/:id" element={<RoleProtectedRoute><CorsoDettaglio /></RoleProtectedRoute>} />
              <Route path="/formazione/lezione/:id" element={<RoleProtectedRoute><LezionePlayer /></RoleProtectedRoute>} />
              {/* Gestione Formazione HR */}
              <Route path="/hr/formazione" element={<RoleProtectedRoute requireHRAccess><GestioneFormazione /></RoleProtectedRoute>} />
              <Route path="/hr/formazione/corso/:id" element={<RoleProtectedRoute requireHRAccess><CorsoDettaglioAdmin /></RoleProtectedRoute>} />
              {/* Admin only */}
              <Route path="/impostazioni" element={<RoleProtectedRoute><AppLayout><Impostazioni /></AppLayout></RoleProtectedRoute>} />
              <Route path="/impostazioni/editor-pdf" element={<RoleProtectedRoute><AppLayout><PdfVisualEditorList /></AppLayout></RoleProtectedRoute>} />
              <Route path="/impostazioni/editor-pdf/:id" element={<RoleProtectedRoute><AppLayout><PdfVisualEditor /></AppLayout></RoleProtectedRoute>} />
              <Route path="/impostazioni/editor-pdf/:templateId/compila" element={<RoleProtectedRoute><AppLayout><PdfVisualEditorCompile /></AppLayout></RoleProtectedRoute>} />
              <Route path="/impostazioni/editor-pdf/:templateId/compila/:compilationId" element={<RoleProtectedRoute><AppLayout><PdfVisualEditorCompile /></AppLayout></RoleProtectedRoute>} />
              <Route path="/aziende" element={<RoleProtectedRoute requireAdminAccess><AppLayout><Aziende /></AppLayout></RoleProtectedRoute>} />
              {/* Install PWA page - accessible to all authenticated users */}
              <Route path="/install" element={<RoleProtectedRoute><AppLayout><Install /></AppLayout></RoleProtectedRoute>} />
              {/* Documentazione installazione CN Agent (per tecnici) */}
              <Route path="/docs/agent-install" element={<RoleProtectedRoute><AppLayout><AgentInstallDocs /></AppLayout></RoleProtectedRoute>} />
              {/* Admin: monitoraggio errori App Tecnico */}
              <Route path="/admin/tecnico-errori" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AdminTecnicoErrors />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Admin: telemetria UX App Tecnico */}
              <Route path="/admin/tecnico-ux" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AdminTecnicoUx />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Admin/magazzino: gestione richieste ricambi dal campo */}
              <Route path="/admin/richieste-ricambi" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AdminPartsRequests />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/admin/kb-review" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AdminKbReview />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/admin/kpi" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico', 'responsabile_commerciale']}>
                  <AppLayout>
                    <AdminKpi />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/admin/ticket-routing" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AdminTicketRouting />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/admin/email-log" element={
                <RoleProtectedRoute allowedRoles={['admin']}>
                  <AppLayout>
                    <AdminEmailLog />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/admin/notifications-audit" element={
                <RoleProtectedRoute allowedRoles={['admin']}>
                  <AppLayout>
                    <AdminNotificationsAudit />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Team Live: mappa tecnici e telemetria attività */}
              <Route path="/team/mappa-live" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico', 'responsabile_commerciale']}>
                  <AppLayout>
                    <TeamMappaLive />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/team/attivita-live" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico', 'responsabile_commerciale']}>
                  <AppLayout>
                    <TeamAttivitaLive />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Chat - accessible to all authenticated users */}
              <Route path="/chat" element={<RoleProtectedRoute><Chat /></RoleProtectedRoute>} />
              {/* Public chat widget for customers - no auth required */}
              <Route path="/widget/chat" element={<ChatWidget />} />
              {/* Customer portal - separate auth system */}
              <Route path="/cliente/auth" element={<CustomerAuth />} />
              <Route path="/cliente/chat" element={<CustomerChatPage />} />
              <Route path="/cliente/consegne/foto" element={<InstallationPhotoUpload />} />
              <Route path="/cliente" element={<CustomerPortal />} />
              {/* Import dati admin */}
              <Route path="/import-dati" element={<RoleProtectedRoute requireAdminAccess><AppLayout><ImportDati /></AppLayout></RoleProtectedRoute>} />
              {/* Analytics - admin only */}
              <Route path="/analytics" element={<RoleProtectedRoute requireAdminAccess><AppLayout><Analytics /></AppLayout></RoleProtectedRoute>} />
              {/* Pipeline */}
              <Route path="/pipeline" element={<RoleProtectedRoute><AppLayout><Pipeline /></AppLayout></RoleProtectedRoute>} />
              <Route path="/pipeline/settings" element={<RoleProtectedRoute requireAdminAccess><AppLayout><PipelineSettings /></AppLayout></RoleProtectedRoute>} />
              <Route path="/pipeline/automations" element={<RoleProtectedRoute><AppLayout><PipelineAutomations /></AppLayout></RoleProtectedRoute>} />
              {/* Report Commerciale */}
              <Route path="/report/commerciale" element={<RoleProtectedRoute><AppLayout><ReportCommerciale /></AppLayout></RoleProtectedRoute>} />
              {/* Preventivi Web */}
              <Route path="/preventivi/web" element={<RoleProtectedRoute><AppLayout><PreventiviWeb /></AppLayout></RoleProtectedRoute>} />
              <Route path="/progetti-web" element={<RoleProtectedRoute><AppLayout><ProgettiWeb /></AppLayout></RoleProtectedRoute>} />
              <Route path="/progetti-web/:id" element={<RoleProtectedRoute><AppLayout><ProgettoWebDettaglio /></AppLayout></RoleProtectedRoute>} />
              <Route path="/catalogo-servizi-web" element={<RoleProtectedRoute><AppLayout><CatalogoServiziWeb /></AppLayout></RoleProtectedRoute>} />
              <Route path="/contratti-web" element={<RoleProtectedRoute><AppLayout><ContrattiWeb /></AppLayout></RoleProtectedRoute>} />
              <Route path="/fatturazione" element={<RoleProtectedRoute><Fatturazione /></RoleProtectedRoute>} />
              <Route path="/fatturazione/genera" element={<RoleProtectedRoute><FatturazioneGenera /></RoleProtectedRoute>} />
              <Route path="/billing-dashboard" element={<RoleProtectedRoute><AppLayout><BillingDashboardUnified /></AppLayout></RoleProtectedRoute>} />
              {/* Tecnico Mobile Routes */}
              <Route path="/tecnico" element={<RoleProtectedRoute><TecnicoLayout /></RoleProtectedRoute>}>
                <Route index element={<TecnicoMobile />} />
                <Route path="nuovo" element={<TecnicoNewTicket />} />
                <Route path="ticket/:ticketId" element={<TecnicoTicketDetail />} />
                <Route path="macchina/:id" element={<TecnicoMacchina />} />
              </Route>
              {/* MPS Monitor */}
              <Route path="/mps-monitor" element={<RoleProtectedRoute><AppLayout><MPSMonitor /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-fleet" element={<RoleProtectedRoute><AppLayout><MPSFleetDashboard /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-agent" element={<RoleProtectedRoute><AppLayout><AgentManagement /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-coverage-report" element={<RoleProtectedRoute><AppLayout><MPSCoverageReport /></AppLayout></RoleProtectedRoute>} />
              {/* Agent Control Center — UX dedicato */}
              <Route path="/agent-control-center/:agentId" element={<RoleProtectedRoute><AgentControlCenterShell /></RoleProtectedRoute>}>
                <Route index element={<AgentCenterHome />} />
                <Route path="network" element={<AgentCenterNetwork />} />
                <Route path="printers" element={<AgentCenterPrinters />} />
                <Route path="printers/:deviceId" element={<AgentCenterDeviceDetail />} />
                <Route path="voip" element={<AgentCenterPlaceholder title="VoIP" subtitle="Telefoni IP, gateway SIP" />} />
                <Route path="cameras" element={<AgentCenterPlaceholder title="Camere IP" subtitle="ONVIF discovery, snapshot, motion" />} />
                <Route path="ups" element={<AgentCenterPlaceholder title="UPS" subtitle="Stato batterie, runtime" />} />
                <Route path="nas" element={<AgentCenterPlaceholder title="NAS" subtitle="Synology, QNAP, TrueNAS" />} />
                <Route path="switches" element={<AgentCenterPlaceholder title="Switch" subtitle="Topologia porte, POE, VLAN" />} />
                <Route path="energy" element={<AgentCenterEnergy />} />
                <Route path="ai" element={<AgentCenterAI />} />
                <Route path="benchmarks" element={<AgentCenterBenchmarks />} />
                <Route path="logs" element={<AgentCenterLogs />} />
                <Route path="config" element={<AgentCenterConfig />} />
              </Route>
              <Route path="/mps-client-dashboard" element={<RoleProtectedRoute><AppLayout><MPSClientDashboard /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-technical-dashboard" element={<RoleProtectedRoute><AppLayout><MPSTechnicalDashboard /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-commercial-dashboard" element={<RoleProtectedRoute><AppLayout><MPSCommercialDashboard /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-logistics-dashboard" element={<RoleProtectedRoute><AppLayout><MPSLogisticsDashboard /></AppLayout></RoleProtectedRoute>} />
              <Route path="/mps-kpi" element={<RoleProtectedRoute><AppLayout><MPSKpiAnalytics /></AppLayout></RoleProtectedRoute>} />
              {/* Magazzino */}
              <Route path="/magazzino" element={<RoleProtectedRoute><AppLayout><Magazzino /></AppLayout></RoleProtectedRoute>} />
              {/* Fornitori & Acquisti */}
              <Route path="/fornitori" element={<RoleProtectedRoute><AppLayout><Fornitori /></AppLayout></RoleProtectedRoute>} />
              <Route path="/ordini-acquisto" element={<RoleProtectedRoute><AppLayout><OrdiniAcquisto /></AppLayout></RoleProtectedRoute>} />
              {/* Documenti ERP */}
              <Route path="/documenti-erp" element={<RoleProtectedRoute><AppLayout><DocumentiERP /></AppLayout></RoleProtectedRoute>} />
{/* Contabilità */}
              <Route path="/scadenziario" element={<RoleProtectedRoute><AppLayout><Scadenziario /></AppLayout></RoleProtectedRoute>} />
              <Route path="/incassi" element={<RoleProtectedRoute><AppLayout><Incassi /></AppLayout></RoleProtectedRoute>} />
              <Route path="/fatture/template" element={<RoleProtectedRoute><AppLayout><InvoiceTemplates /></AppLayout></RoleProtectedRoute>} />
              {/* Audit Log - admin only */}
              <Route path="/audit-log" element={<RoleProtectedRoute requireAdminAccess><AppLayout><AuditLog /></AppLayout></RoleProtectedRoute>} />
              {/* Manager Dashboard */}
              <Route path="/manager-dashboard" element={<RoleProtectedRoute requireAdminAccess><AppLayout><ManagerDashboard /></AppLayout></RoleProtectedRoute>} />
              {/* Modelli Macchina */}
              <Route path="/modelli" element={<RoleProtectedRoute><AppLayout><Modelli /></AppLayout></RoleProtectedRoute>} />
              <Route path="/modelli/confronta" element={<RoleProtectedRoute><AppLayout><ModelliConfronto /></AppLayout></RoleProtectedRoute>} />
              <Route path="/modelli/:id" element={<RoleProtectedRoute><AppLayout><ModelloDettaglio /></AppLayout></RoleProtectedRoute>} />
              <Route path="/consumabili" element={<RoleProtectedRoute><AppLayout><Consumabili /></AppLayout></RoleProtectedRoute>} />
              {/* AI Training Center - admin and responsabile_tecnico only */}
              <Route path="/ai-training-center" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AITrainingCenter />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Public signature page - no auth required */}
              <Route path="/contratto/firma/:token" element={<ContractSignaturePage />} />
              {/* Public employee invitation acceptance - no auth required */}
              <Route path="/accept-invitation" element={<AcceptInvitation />} />
              {/* Public customer support chat - no auth required */}
              <Route path="/assistenza" element={<CustomerSupportChat />} />
              {/* Payment success page - no auth required */}
              <Route path="/payment-success" element={<PaymentSuccess />} />
              {/* E-commerce order success / thank you page - no auth required */}
              <Route path="/order-success" element={<OrderSuccess />} />
              {/* AI Chat Monitor - admin/responsabile_tecnico only */}
              <Route path="/assistenza-ai-monitor" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AIConversationMonitor />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* AI Analytics Dashboard - admin/responsabile_tecnico only */}
              <Route path="/assistenza-ai-analytics" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AIAnalyticsDashboard />
                </RoleProtectedRoute>
              } />
              {/* Public quote acceptance page - no auth required */}
              <Route path="/preventivo/:token" element={<QuoteAcceptancePage />} />
              {/* Public catalog page - no auth required */}
              <Route path="/catalogo" element={<Catalogo />} />
              <Route path="/catalogo/:productId" element={<StorefrontProductDetail />} />
              {/* Listini Vendita E-commerce */}
              <Route path="/listini-vendita" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <ListiniVendita />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* E-commerce dedicated routes */}
              <Route path="/ecommerce/impostazioni" element={
                <RoleProtectedRoute requireAdminAccess>
                  <AppLayout>
                    <EcommerceImpostazioni />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ecommerce/pricing" element={
                <RoleProtectedRoute requireAdminAccess>
                  <AppLayout>
                    <EcommercePricingIntelligence />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/ecommerce/pagine-sito" element={
                <RoleProtectedRoute requireAdminAccess>
                  <AppLayout>
                    <EcommercePagineSito />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Segnalazioni Commerciali */}
              <Route path="/segnalazioni-commerciali" element={<RoleProtectedRoute><AppLayout><SegnalazioniCommerciali /></AppLayout></RoleProtectedRoute>} />
              {/* Commissioni */}
              <Route path="/commissioni" element={<RoleProtectedRoute><AppLayout><Commissioni /></AppLayout></RoleProtectedRoute>} />
              <Route path="/commissioni/nuova" element={<RoleProtectedRoute><AppLayout><CommissioneForm /></AppLayout></RoleProtectedRoute>} />
              <Route path="/commissioni/:id" element={<RoleProtectedRoute><AppLayout><CommissioneForm /></AppLayout></RoleProtectedRoute>} />
              {/* Public commission document upload - no auth required */}
              <Route path="/commissione/documenti/:token" element={<CommissioneUploadPage />} />
              {/* Public commission signature - no auth required */}
              <Route path="/commissione/firma/:token" element={<CommissioneSignPage />} />
              {/* Segnalatori */}
              <Route path="/segnalatori" element={<RoleProtectedRoute><AppLayout><Segnalatori /></AppLayout></RoleProtectedRoute>} />
              {/* Lead */}
              <Route path="/leads" element={<RoleProtectedRoute><AppLayout><Leads /></AppLayout></RoleProtectedRoute>} />
              {/* Venditori Esterni (suite "Il Dottore" lato CRM) */}
              <Route path="/venditori-esterni" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_commerciale', 'backoffice_dottore']}>
                  <AppLayout>
                    <CrmVenditoriEsterni />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* Legacy redirect: /dottore-pratiche → /venditori-esterni#pratiche */}
              <Route path="/dottore-pratiche" element={<Navigate to="/venditori-esterni#pratiche" replace />} />
              {/* Public agent download - no auth required */}
              <Route path="/download-agent" element={<DownloadAgent />} />
              {/* Admin: gestione release agent (admin/responsabile_tecnico only) */}
              <Route path="/admin/agent-releases" element={
                <RoleProtectedRoute allowedRoles={['admin', 'responsabile_tecnico']}>
                  <AppLayout>
                    <AgentReleases />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/jarvis" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <Jarvis />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              <Route path="/jarvis/training" element={
                <RoleProtectedRoute>
                  <AppLayout>
                    <JarvisTraining />
                  </AppLayout>
                </RoleProtectedRoute>
              } />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
            </ChatNotificationProvider>
          </CompanyProvider>
          )}
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
