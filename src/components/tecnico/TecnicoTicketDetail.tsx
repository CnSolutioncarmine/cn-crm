import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CopyableSerial } from "@/components/shared/CopyableSerial";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TicketEditHighlightBanner } from "./TicketEditHighlightBanner";
import { resolveTicketAddress } from "@/lib/ticketAddress";
import { 
  ArrowLeft, 
  Info, 
  Navigation, 
  Clock, 
  Camera, 
  PenTool, 
  CheckCircle,
  Phone,
  Building,
  Cpu,
  AlertTriangle,
  Loader2,
  Package,
  Mic,
  Timer,
  Gauge,
  Lock,
  CalendarPlus,
  FileText,
  Bot,
  Printer,
  Eye,
  Download,
  Shield,
  Euro,
  RefreshCw,
  Wrench,
  QrCode,
  History,
  Ban,
  Search,
  X,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SLAWidget } from "@/components/ticket/SLAWidget";
import { SLATimelineCard } from "@/components/ticket/SLATimelineCard";
import { useTechnicianTicket } from "@/hooks/useTechnicianTickets";
import { TecnicoTicketDetailHeader } from "./TecnicoTicketDetailHeader";
import { 
  useActiveSession, 
  useEndIntervention,
  useUpdateSessionPhotos,
  useUpdateSessionNotes
} from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useUserRole } from "@/hooks/useUserRole";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";
import { TecnicoNavigation } from "./TecnicoNavigation";
import { TecnicoTimbratura } from "./TecnicoTimbratura";
import { TecnicoPhotoUpload } from "./TecnicoPhotoUpload";
import { TecnicoSignature } from "./TecnicoSignature";
import { PaperInterventionWizard } from "./PaperInterventionWizard";
import { canRegisterPaperIntervention } from "@/hooks/useCanRegisterPaper";
import { MachineQuickHistory } from "./MachineQuickHistory";
import { PartsRequestDialog } from "./PartsRequestDialog";
import { TecnicoMaterials } from "./TecnicoMaterials";
import { TecnicoBarcodeMaterialScanner } from "./TecnicoBarcodeMaterialScanner";
import { TecnicoAIChecklist } from "./TecnicoAIChecklist";
import { TecnicoAIPartsSuggestions } from "./TecnicoAIPartsSuggestions";
import { GuidedDiagnosisPanel } from "./GuidedDiagnosisPanel";
import { PredictiveNextStepCard } from "./PredictiveNextStepCard";
import { JuniorAssistChat } from "./JuniorAssistChat";
import { SimilarSolutionsCard } from "./SimilarSolutionsCard";
import { TecnicoVoiceNotes } from "./TecnicoVoiceNotes";
import { OfflineVoiceNotes } from "./OfflineVoiceNotes";
import { SessionNotesHistoryDialog } from "./SessionNotesHistoryDialog";
import { TecnicoMachineHistory } from "./TecnicoMachineHistory";
import { TecnicoClientHistory } from "./TecnicoClientHistory";
import { TecnicoTicketAuditTrail } from "./TecnicoTicketAuditTrail";
import { TecnicoSmartChecklist } from "./TecnicoSmartChecklist";
import { TicketMaterialConsumption } from "@/components/ticket/TicketMaterialConsumption";
import { TecnicoMachineConsumables } from "./TecnicoMachineConsumables";
import { TecnicoMPSStatus } from "./TecnicoMPSStatus";
import { TecnicoMeterReading } from "./TecnicoMeterReading";
import { TecnicoAttachments } from "./TecnicoAttachments";
import { TecnicoQuickActions } from "./TecnicoQuickActions";
import { TecnicoTicketPdfActions } from "./TecnicoTicketPdfActions";
import { TecnicoInstallationReportButton } from "./TecnicoInstallationReportButton";
import { TecnicoActionView } from "./TecnicoActionView";
import { TecnicoCostEstimate } from "./TecnicoCostEstimate";
import { TecnicoInterventionSummary, InterventionSummaryData } from "./TecnicoInterventionSummary";
import { TecnicoScheduleAppointment } from "./TecnicoScheduleAppointment";
import { TecnicoDocumentation } from "./TecnicoDocumentation";
import { TecnicoReportPrint } from "./TecnicoReportPrint";
import { TecnicoReportSignatureDialog } from "./TecnicoReportSignatureDialog";
import { TecnicoGraphicSignatureDialog } from "./TecnicoGraphicSignatureDialog";
import { TecnicoExtraApprovalDialog } from "./TecnicoExtraApprovalDialog";
import { OfflineSignatureCapture } from "./OfflineSignatureCapture";
import { TecnicoCloseWizard } from "./TecnicoCloseWizard";
import { TecnicoCloseSuccessDialog, type CloseStepStatus } from "./TecnicoCloseSuccessDialog";
import { TecnicoTravelTimer } from "./TecnicoTravelTimer";
import { TecnicoGuidedPhotoReport } from "./TecnicoGuidedPhotoReport";
import { CancelInterventionDialog } from "./CancelInterventionDialog";
import { StaleSessionBanner } from "./StaleSessionBanner";
import { AuditTrailExport } from "./AuditTrailExport";
import { useOfflineGraphicSignatureSync } from "@/hooks/useOfflineGraphicSignatureSync";
import { TecnicoSalesLead } from "./TecnicoSalesLead";
import { TecnicoNextTicketSuggestion } from "./TecnicoNextTicketSuggestion";
import { TecnicoPostClosureExpense } from "./TecnicoPostClosureExpense";
import { TicketAIAssistant } from "@/components/ticket/ai";
import { AIValidationProgress } from "./AIValidationProgress";
import { MachineAccessoriesSummary } from "@/components/machine/MachineAccessoriesSummary";
import { TicketDeviceConfigs } from "@/components/ticket/TicketDeviceConfigs";
import { MachineAdminCredentialsCard } from "@/components/machine/MachineAdminCredentialsCard";
import { EditableField } from "@/components/ui/EditableField";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PrinterQrAssignCard } from "./PrinterQrAssignCard";

import { useQuery } from "@tanstack/react-query";

const priorityConfig = {
  critica: { label: 'Critico', color: 'bg-red-500 text-white' },
  alta: { label: 'Alta', color: 'bg-orange-500 text-white' },
  media: { label: 'Media', color: 'bg-yellow-500 text-black' },
  bassa: { label: 'Bassa', color: 'bg-green-500 text-white' },
};

function VehicleSelector({ ticketId, vehicleId }: { ticketId: string; vehicleId?: string | null }) {
  const [selectedVehicle, setSelectedVehicle] = useState<string>(vehicleId || "");
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { data: vehicles = [] } = useQuery({
    queryKey: ["company_vehicles_tecnico_detail"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_vehicles")
        .select("id, license_plate, brand, model")
        .eq("status", "attivo")
        .order("license_plate");
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (vehicleId) setSelectedVehicle(vehicleId);
  }, [vehicleId]);

  const handleSave = async (value: string) => {
    if (value === vehicleId) return;
    setSaving(true);
    try {
      await supabase
        .from("tickets")
        .update({ vehicle_id: value || null } as any)
        .eq("id", ticketId);
      queryClient.invalidateQueries({ queryKey: ["technician_ticket", ticketId] });
      toast.success("Automezzo aggiornato");
    } catch {
      toast.error("Errore aggiornamento automezzo");
    } finally {
      setSaving(false);
    }
  };

  const currentVehicle = vehicles.find(v => v.id === selectedVehicle);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Navigation className="h-4 w-4" />
          Automezzo
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Select
          value={selectedVehicle}
          onValueChange={(val) => {
            setSelectedVehicle(val);
            handleSave(val);
          }}
          disabled={saving}
        >
          <SelectTrigger className="h-10">
            <SelectValue placeholder="Seleziona automezzo..." />
          </SelectTrigger>
          <SelectContent>
            {vehicles.map((v) => (
              <SelectItem key={v.id} value={v.id}>
                {v.license_plate} — {v.brand} {v.model}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}
export function TecnicoTicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const { data: ticket, isLoading: isLoadingTicket, error: ticketError } = useTechnicianTicket(ticketId);
  const { data: employee } = useCurrentEmployee();
  const { canEditClosedTickets } = useUserRole();
  const { data: activeSession } = useActiveSession(employee?.id);
  const endIntervention = useEndIntervention();
  const gps = useTechnicianGPS();
  const updatePhotos = useUpdateSessionPhotos();
  const updateNotes = useUpdateSessionNotes();
  const detailQueryClient = useQueryClient();
  const [paperWizardOpen, setPaperWizardOpen] = useState(false);
  const [partsRequestOpen, setPartsRequestOpen] = useState(false);

  const [activeTab, setActiveTab] = useState("info");
  const [notes, setNotes] = useState("");
  const [serialSearch, setSerialSearch] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const machineCardRef = useRef<HTMLDivElement>(null);
  // Traccia l'ultima sessione per la quale abbiamo inizializzato le note,
  // così evitiamo che un refetch della sessione (causato dall'autosave o
  // da invalidazioni di React Query) sovrascriva ciò che il tecnico sta
  // scrivendo.
  const initializedNotesForSessionId = useRef<string | null>(null);
  const notesDirtyRef = useRef(false);

  // Reset indice quando cambia la query
  useEffect(() => {
    setMatchIndex(0);
  }, [serialSearch]);

  // Marca prima risposta SLA quando il tecnico apre il ticket
  useEffect(() => {
    if (!ticketId || !ticket) return;
    if ((ticket as any).sla_response_met_at) return;
    supabase.rpc("mark_ticket_first_response", { p_ticket_id: ticketId }).then(() => {
      detailQueryClient.invalidateQueries({ queryKey: ["technician_ticket", ticketId] });
    });
  }, [ticketId, ticket, detailQueryClient]);

  // Calcola match e scrolla a quello attivo
  useEffect(() => {
    const q = serialSearch.trim();
    if (q.length < 2) {
      setMatchCount(0);
      return;
    }
    const t = window.setTimeout(() => {
      const matches = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[data-accessory-serial*="${CSS.escape(q)}" i]`,
        ),
      );
      // Includi anche la matricola macchina principale se corrisponde
      const machineSn = ticket?.machine?.serial_number?.toLowerCase();
      const machineMatches = machineSn && machineSn.includes(q.toLowerCase()) && machineCardRef.current
        ? [machineCardRef.current]
        : [];
      const all = [...machineMatches, ...matches];
      setMatchCount(all.length);
      if (all.length === 0) return;
      const idx = ((matchIndex % all.length) + all.length) % all.length;
      // Aggiorna attributo data-active per styling
      all.forEach((el, i) => {
        if (i === idx) el.setAttribute("data-match-active", "true");
        else el.removeAttribute("data-match-active");
      });
      all[idx]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
    return () => window.clearTimeout(t);
  }, [serialSearch, matchIndex, ticket?.machine?.serial_number]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [signature, setSignature] = useState<{ data: string; name: string } | null>(null);
  
  // Action views state
  const [activeActionView, setActiveActionView] = useState<"attachments" | "meter" | "materials" | "partsHistory" | null>(null);
  
  // Summary dialog state
  const [showSummary, setShowSummary] = useState(false);
  
  // Schedule appointment dialog state
  const [showScheduleAppointment, setShowScheduleAppointment] = useState(false);
  const [showDocumentation, setShowDocumentation] = useState(false);
  const [showReportPrint, setShowReportPrint] = useState(false);
  const [reportAutoAction, setReportAutoAction] = useState<'preview' | 'download' | 'email' | undefined>(undefined);
  const [reportAutoEmail, setReportAutoEmail] = useState<string | undefined>(undefined);
  const [showReportSignature, setShowReportSignature] = useState(false);
  const [showGraphicSignature, setShowGraphicSignature] = useState(false);
  const [showExtraApproval, setShowExtraApproval] = useState(false);
  const [showCloseWizard, setShowCloseWizard] = useState(false);
  const [graphicSignatureDone, setGraphicSignatureDone] = useState(false);
  const [otpSignatureDone, setOtpSignatureDone] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [showPostClosureExpense, setShowPostClosureExpense] = useState(false);
  const [showNextTicket, setShowNextTicket] = useState(false);
  const [showQrAssignDialog, setShowQrAssignDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  // Post-closure success dialog state
  const [closeSummary, setCloseSummary] = useState<{
    open: boolean;
    ticketNumber: string;
    pdfStatus: CloseStepStatus;
    emailStatus: CloseStepStatus;
    emailRecipient: string | null;
    syncStatus: CloseStepStatus;
  }>({
    open: false,
    ticketNumber: "",
    pdfStatus: "pending",
    emailStatus: "skipped",
    emailRecipient: null,
    syncStatus: "pending",
  });

  // AI inline validation state
  const [aiValidation, setAiValidation] = useState<{ isRelevant: boolean; feedback: string; missingAspects?: string[]; suggestions?: string[]; score?: number; suggestedText?: string; billingWarning?: string } | null>(null);
  const [aiValidating, setAiValidating] = useState(false);
  const [aiRegenerating, setAiRegenerating] = useState(false);
  const [aiError, setAiError] = useState(false);
  const aiAbortRef = useRef<AbortController | null>(null);

  // Auto-sync offline graphic signatures when online
  const { pendingCount: pendingOfflineSigs } = useOfflineGraphicSignatureSync(ticket?.company_id);

  // Una sessione attiva sul LOG padre vale anche per le attività figlie e
  // viceversa (es: si avvia il timer su L00063 e si apre l'attività A00080).
  // Senza questo controllo il tab "Firma e chiusura" non riconosce la sessione
  // e mostra "Inizia l'intervento per accedere al wizard".
  const otherSessionTicketId =
    activeSession && ticketId && activeSession.ticket_id !== ticketId
      ? activeSession.ticket_id
      : null;

  const { data: isRelatedSession = false } = useQuery({
    queryKey: ["intervention_related_ticket_detail", ticketId, otherSessionTicketId],
    enabled: !!otherSessionTicketId && !!ticketId,
    queryFn: async () => {
      const ids = [ticketId!, otherSessionTicketId!];
      const { data, error } = await supabase
        .from("tickets")
        .select("id, parent_ticket_id")
        .in("id", ids);
      if (error || !data) return false;
      const current = data.find((t) => t.id === ticketId);
      const other = data.find((t) => t.id === otherSessionTicketId);
      if (!current || !other) return false;
      // Padre/figlio diretti
      if (current.parent_ticket_id && current.parent_ticket_id === other.id) return true;
      if (other.parent_ticket_id && other.parent_ticket_id === current.id) return true;
      // Stesso LOG padre (attività sorelle)
      if (
        current.parent_ticket_id &&
        current.parent_ticket_id === other.parent_ticket_id
      )
        return true;
      return false;
    },
  });

  const isThisTicketActive =
    activeSession?.ticket_id === ticketId ||
    (!!activeSession && isRelatedSession) ||
    // Fallback locale: se il ticket caricato è figlio della sessione attiva
    // o viceversa, usa direttamente i dati già in cache senza aspettare la query
    (!!activeSession &&
      !!ticket &&
      (ticket.parent_ticket_id === activeSession.ticket_id ||
        (ticket as any).id === (activeSession as any).ticket?.parent_ticket_id));

  // Load session data when active session changes
  useEffect(() => {
    if (activeSession && isThisTicketActive) {
      // Inizializza le note SOLO la prima volta per questa sessione.
      // I refetch successivi non devono sovrascrivere quello che il tecnico
      // sta digitando (causa del bug "scrivo e mi cancella").
      if (initializedNotesForSessionId.current !== activeSession.id) {
        setNotes(activeSession.notes || "");
        initializedNotesForSessionId.current = activeSession.id;
        notesDirtyRef.current = false;
      }
      setPhotos(activeSession.photos || []);
      if (activeSession.customer_signature) {
        setSignature({
          data: activeSession.customer_signature,
          name: activeSession.customer_signer_name || "",
        });
      }
    }
  }, [activeSession, isThisTicketActive]);

  // Auto-save notes
  useEffect(() => {
    if (!activeSession || !isThisTicketActive) return;
    if (initializedNotesForSessionId.current !== activeSession.id) return;

    const timeout = setTimeout(() => {
      if (notes !== (activeSession.notes || "")) {
        notesDirtyRef.current = true;
        updateNotes.mutate(
          { sessionId: activeSession.id, notes },
          {
            onSettled: () => {
              notesDirtyRef.current = false;
            },
          }
        );
      }
    }, 1000);

    return () => clearTimeout(timeout);
  }, [notes, activeSession, isThisTicketActive]);

  // Debounced AI validation when notes >= 160 chars
  useEffect(() => {
    // Reset previous validation when notes change
    setAiValidation(null);
    setAiError(false);

    if (notes.length < minNotesLength || !ticket?.subject) {
      setAiValidating(false);
      return;
    }

    setAiValidating(true);

    const timer = setTimeout(async () => {
      // Abort any pending request
      if (aiAbortRef.current) aiAbortRef.current.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      // Hard timeout 8s: oltre, abilita comunque la CTA
      const hardTimeout = setTimeout(() => {
        if (!controller.signal.aborted) {
          controller.abort();
          setAiError(true);
          setAiValidating(false);
        }
      }, 8000);

      try {
        // Fetch contractual context before calling AI
        let contractType: string | null = null;
        let contractStatus: string | null = null;
        let hasActiveCarnet = false;

        if (ticket.contract_id) {
          const { data: contractData } = await supabase
            .from("contracts")
            .select("contract_type, status")
            .eq("id", ticket.contract_id)
            .single();
          if (contractData) {
            contractType = contractData.contract_type;
            contractStatus = contractData.status;
          }
        }

        if (ticket.client?.id) {
          const { data: carnetData } = await supabase
            .from("contracts")
            .select("id")
            .eq("client_id", ticket.client.id)
            .eq("contract_type", "carnet_ore")
            .eq("status", "attivo")
            .limit(1);
          hasActiveCarnet = !!(carnetData && carnetData.length > 0);
        }

        const { data, error } = await supabase.functions.invoke("validate-resolution", {
          body: {
            ticketSubject: ticket.subject,
            resolutionNotes: notes,
            contractType,
            contractStatus,
            hasActiveCarnet,
            isBillable: ticket.billable === true,
            interventionType: ticket.intervention_type,
            ticketType: ticket.ticket_type,
            ticketCategory: ticket.ticket_category,
          },
        });

        if (controller.signal.aborted) return;

        if (error || data?.error) {
          console.error("AI validation error:", error || data?.error);
          setAiError(true);
        } else {
          setAiValidation({
            isRelevant: data.isRelevant,
            feedback: data.feedback,
            missingAspects: data.missingAspects || [],
            suggestions: data.suggestions || [],
            score: data.score,
            suggestedText: data.suggestedText || "",
            billingWarning: data.billingWarning || "",
          });
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error("AI validation exception:", err);
        setAiError(true);
      } finally {
        clearTimeout(hardTimeout);
        if (!controller.signal.aborted) setAiValidating(false);
      }
    }, 2500);

    return () => {
      clearTimeout(timer);
      if (aiAbortRef.current) aiAbortRef.current.abort();
    };
  }, [notes, ticket?.subject]);

  // Auto-save photos
  useEffect(() => {
    if (!activeSession || !isThisTicketActive) return;
    
    if (JSON.stringify(photos) !== JSON.stringify(activeSession.photos)) {
      updatePhotos.mutate({ sessionId: activeSession.id, photos });
    }
  }, [photos, activeSession, isThisTicketActive]);

  // If a LOG is opened, auto-redirect: open the only activity if there's just one,
  // otherwise go back to the activities list. Technicians work on activities, not LOGs.
  useEffect(() => {
    if (!ticket || ticket.ticket_category !== 'log') return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('tickets')
        .select('id')
        .eq('parent_ticket_id', ticket.id)
        .eq('ticket_category', 'attivita')
        .neq('status', 'chiuso')
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (!error && data && data.length === 1) {
        navigate(`/tecnico/ticket/${data[0].id}`, { replace: true });
      } else {
        navigate('/tecnico', { replace: true });
      }
    })();
    return () => { cancelled = true; };
  }, [ticket?.id, ticket?.ticket_category, navigate]);

  const handleSignatureSave = (signatureData: string, signerName: string) => {
    setSignature({ data: signatureData, name: signerName });
  };

  // Open summary dialog instead of completing directly
  const handleOpenSummary = () => {
    setShowSummary(true);
  };

  const handleConfirmIntervention = async (summaryData: InterventionSummaryData) => {
    if (!activeSession) return;

    // Get current location via centralized GPS hub (audit-grade fresh fix)
    let location: { latitude?: number; longitude?: number } = {};
    try {
      const fix = await gps.requestFreshFix(5000);
      if (fix) location = { latitude: fix.latitude, longitude: fix.longitude };
    } catch {
      // best-effort
    }

    endIntervention.mutate({
      session_id: activeSession.id,
      latitude: location.latitude,
      longitude: location.longitude,
      notes,
      customer_signature: signature?.data,
      customer_signer_name: signature?.name,
      isBillable: summaryData.isBillable,
      isForfait: summaryData.isForfait,
      forfaitAmount: summaryData.forfaitAmount,
      paymentMethod: summaryData.paymentMethod,
      contractId: summaryData.contractId,
      vehicleId: summaryData.vehicleId,
    }, {
      onSuccess: (result: any) => {
        setShowSummary(false);
        // Mostra dialog di esito con stato PDF / email / sync
        setCloseSummary({
          open: true,
          ticketNumber: ticket?.ticket_number || ticket?.id?.substring(0, 8) || "",
          // PDF generato lato server in useEndIntervention; in offline è "skipped"
          pdfStatus: result?.offline ? "skipped" : "ok",
          emailStatus: "skipped",
          emailRecipient: null,
          syncStatus: result?.offline ? "skipped" : "ok",
        });
      },
      onError: () => {
        setCloseSummary({
          open: true,
          ticketNumber: ticket?.ticket_number || ticket?.id?.substring(0, 8) || "",
          pdfStatus: "error",
          emailStatus: "skipped",
          emailRecipient: null,
          syncStatus: "error",
        });
      },
    });
  };

  // Check if ticket is closed
  const isTicketClosed = ticket?.status === 'chiuso';
  // Soglia minima caratteri note tecnico: 30 per consegne toner (flusso rapido), 160 altrimenti.
  const minNotesLength = ticket?.ticket_type === 'consegna_toner' ? 30 : 160;
  const canModify = !isTicketClosed || canEditClosedTickets;
  const hasAppointment = !!ticket?.scheduled_date && !!ticket?.appointment_confirmed;

  if (isLoadingTicket) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (ticketError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-lg font-semibold mb-2">Errore caricamento ticket</h2>
        <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
          {(ticketError as Error)?.message || "Si è verificato un errore. Riprova."}
        </p>
        <Button variant="outline" onClick={() => navigate("/tecnico")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna alla lista
        </Button>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <AlertTriangle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-lg font-semibold mb-2">Ticket non trovato</h2>
        <Button variant="outline" onClick={() => navigate("/tecnico")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Torna alla lista
        </Button>
      </div>
    );
  }

  // Technicians must work on Activities, not LOGs directly
  // If a LOG is opened, the useEffect above redirects automatically.
  // Show a brief loader while the navigation happens.
  if (ticket.ticket_category === 'log') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const priority = priorityConfig[ticket.priority as keyof typeof priorityConfig] || priorityConfig.media;

  // Signature automation logic
  const isRemote = ticket.intervention_type === 'remote' || ticket.intervention_type === 'hotline';
  const isBillable = ticket.billable === true;
  const requiresDoubleSignature = isBillable && !isRemote;
  const requiresOnlyOtp = isRemote;

  // Catena di fallback condivisa con la preview (machine → installazione cliente → sede principale)
  const { address: resolvedAddress, sourceLabel: resolvedAddressSourceLabel } =
    resolveTicketAddress(ticket);

  return (
    <div className="min-h-screen bg-background pb-4">
      <TecnicoTicketDetailHeader
        ticket={ticket as any}
        priority={priority}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onBack={() => navigate("/tecnico")}
      />

      {/* Content */}
      <ScrollArea className="h-[calc(100dvh-140px)]">
        <div className="p-3 space-y-3">
          <TicketEditHighlightBanner ticketId={ticket.id} />
          {(ticket as any)?.closed_offline && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/30 dark:border-amber-800">
              <div className="flex items-start gap-2">
                <FileText className="h-4 w-4 text-amber-700 mt-0.5 dark:text-amber-300" />
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold">Intervento registrato a posteriori</p>
                  <p>Questo ticket è stato chiuso offline su rapportino cartaceo firmato dal cliente. Vedi le foto allegate nelle note di chiusura.</p>
                </div>
              </div>
            </div>
          )}
          {activeSession && isThisTicketActive && (
            <StaleSessionBanner
              sessionId={activeSession.id}
              ticketId={ticketId!}
              startedAt={activeSession.started_at}
            />
          )}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            {/* Info Tab */}
            <TabsContent value="info" className="mt-0 space-y-4">
              {/* Ticket info */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Dettagli Ticket</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-sm text-muted-foreground">Descrizione</p>
                    <p className="text-sm">{ticket.description || "Nessuna descrizione"}</p>
                  </div>
                    <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-sm text-muted-foreground">Tipo</p>
                      <p className="text-sm font-medium capitalize">{ticket.ticket_type}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Stato</p>
                      <p className="text-sm font-medium capitalize">{ticket.status}</p>
                    </div>
                  </div>

                  {/* Ore intervento - editable by admin/responsabile_tecnico */}
                  {canEditClosedTickets && (
                    <EditableField
                      label="Ore intervento"
                      value={(ticket as any).labor_hours ?? 0}
                      type="number"
                      onSave={async (val) => {
                        const { error } = await supabase
                          .from("tickets")
                          .update({ labor_hours: val })
                          .eq("id", ticket.id);
                        if (error) throw error;
                      }}
                    />
                  )}
                </CardContent>
              </Card>

              {/* Client info */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building className="h-4 w-4" />
                    Cliente
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="font-medium">{ticket.client?.company_name}</p>
                  {resolvedAddress && (
                    <div className="space-y-0.5">
                      <p className="text-sm text-muted-foreground">
                        {resolvedAddress}
                      </p>
                      <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70 font-medium">
                        {resolvedAddressSourceLabel}
                      </p>
                    </div>
                  )}

                  {/* Contatto tecnico */}
                  {ticket.client?.tech_contact_name && (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Contatto tecnico</p>
                        <p className="text-sm font-medium">{ticket.client.tech_contact_name}</p>
                        {ticket.client?.tech_contact_phone && (
                          <p className="text-xs text-muted-foreground">{ticket.client.tech_contact_phone}</p>
                        )}
                      </div>
                      {ticket.client?.tech_contact_phone && (
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                        >
                          <a href={`tel:${ticket.client.tech_contact_phone}`}>
                            <Phone className="h-4 w-4 mr-1" />
                            Chiama
                          </a>
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Contatto amministrativo */}
                  {ticket.client?.admin_contact_name && (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Contatto amministrativo</p>
                        <p className="text-sm font-medium">{ticket.client.admin_contact_name}</p>
                        {ticket.client?.admin_contact_phone && (
                          <p className="text-xs text-muted-foreground">{ticket.client.admin_contact_phone}</p>
                        )}
                      </div>
                      {ticket.client?.admin_contact_phone && (
                        <Button
                          size="sm"
                          variant="outline"
                          asChild
                        >
                          <a href={`tel:${ticket.client.admin_contact_phone}`}>
                            <Phone className="h-4 w-4 mr-1" />
                            Chiama
                          </a>
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Fallback: nessun contatto disponibile */}
                  {!ticket.client?.tech_contact_name && !ticket.client?.admin_contact_name && (
                    <p className="text-sm text-muted-foreground italic">Nessun contatto disponibile</p>
                  )}
                </CardContent>
              </Card>

              {/* Machine info */}
              {ticket.machine && (
                <Card ref={machineCardRef}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Cpu className="h-4 w-4" />
                      Macchina
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="font-medium">
                      {ticket.machine.brand} {ticket.machine.model}
                    </p>
                    {ticket.machine.serial_number && (() => {
                      const q = serialSearch.trim().toLowerCase();
                      const machineMatch = q && ticket.machine.serial_number.toLowerCase().includes(q);
                      return (
                        <p className={`text-sm text-muted-foreground mt-0.5 inline-flex items-center gap-1 rounded px-1 ${machineMatch ? "bg-yellow-100 dark:bg-yellow-900/30 ring-1 ring-yellow-400/60" : ""}`}>
                          <CopyableSerial value={ticket.machine.serial_number} label="Matricola macchina" showPrefix />
                        </p>
                      );
                    })()}

                    {/* Ricerca matricola: filtra optional ed evidenzia match */}
                    <div className="mt-3 flex items-center gap-1.5">
                      <div className="relative flex-1">
                        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                          value={serialSearch}
                          onChange={(e) => setSerialSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && matchCount > 0) {
                              e.preventDefault();
                              setMatchIndex((i) => (i + (e.shiftKey ? -1 : 1) + matchCount) % matchCount);
                            }
                          }}
                          placeholder="Cerca matricola (S/N) o optional…"
                          className="h-8 text-xs pl-7 pr-7"
                        />
                        {serialSearch && (
                          <button
                            type="button"
                            onClick={() => setSerialSearch("")}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-muted text-muted-foreground"
                            aria-label="Pulisci ricerca"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      {serialSearch.trim().length >= 2 && (
                        <>
                          <span className="text-[10px] text-muted-foreground tabular-nums min-w-[34px] text-center">
                            {matchCount > 0 ? `${matchIndex + 1}/${matchCount}` : "0/0"}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            disabled={matchCount === 0}
                            onClick={() => setMatchIndex((i) => (i - 1 + matchCount) % matchCount)}
                            aria-label="Match precedente"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            disabled={matchCount === 0}
                            onClick={() => setMatchIndex((i) => (i + 1) % matchCount)}
                            aria-label="Match successivo"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>

                    <div className="mt-3">
                      <MachineAccessoriesSummary
                        machineId={ticket.machine.id}
                        searchQuery={serialSearch}
                        highlightTerm={serialSearch}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-3 gap-2"
                      onClick={() => setShowQrAssignDialog(true)}
                    >
                      <QrCode className="h-4 w-4" />
                      Abbina QR Code al MIF
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Vehicle selector */}
              {!isTicketClosed && (
                <VehicleSelector ticketId={ticket.id} vehicleId={ticket.vehicle_id} />
              )}
              {isTicketClosed && ticket.vehicle_id && (
                <VehicleSelector ticketId={ticket.id} vehicleId={ticket.vehicle_id} />
              )}

              {/* Credenziali Admin Stampante (vault cifrato) */}
              {ticket.machine?.id && (
                <MachineAdminCredentialsCard
                  machineId={ticket.machine.id}
                  serialNumber={ticket.machine.serial_number ?? null}
                  ipAddress={(ticket.machine as any).ip_address ?? null}
                  brand={ticket.machine.brand ?? null}
                  model={ticket.machine.model ?? null}
                />
              )}

              {/* Device / PC Configurations */}
              <TicketDeviceConfigs
                ticketId={ticket.id}
                machineId={ticket.machine?.id}
                readOnly={isTicketClosed && !canModify}
              />

              {/* MPS Monitor Status */}
              {ticket.machine && (
                <TecnicoMPSStatus
                  machineId={ticket.machine.id}
                  companyId={ticket.company_id || undefined}
                />
              )}

              {/* Schedule Appointment Button */}
              {!isTicketClosed && !hasAppointment && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowScheduleAppointment(true)}
                >
                  <CalendarPlus className="h-4 w-4 mr-2" />
                  Prendi Appuntamento
                </Button>
              )}
              
              {/* Show scheduled appointment info */}
              {hasAppointment && (
                <Card className="border-primary/30 bg-primary/5">
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Appuntamento schedulato
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(ticket.scheduled_date).toLocaleDateString('it-IT', { 
                            weekday: 'long', 
                            day: 'numeric', 
                            month: 'long' 
                          })}
                          {ticket.scheduled_time && ` alle ${ticket.scheduled_time.slice(0, 5)}`}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowScheduleAppointment(true)}
                      >
                        Modifica
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Documentation Button */}
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowDocumentation(true)}
              >
                <FileText className="h-4 w-4 mr-2" />
                Documentazione Intervento
              </Button>

              {/* Approva Extra (visible when pending) */}
              {ticket.status === 'in_attesa_approvazione_extra' && (
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => setShowExtraApproval(true)}
                >
                  <Euro className="h-4 w-4 mr-2" />
                  Approvazione Extra
                </Button>
              )}

              {/* AI Assistant Button */}
              <TicketAIAssistant 
                ticketId={ticketId!} 
                ticketSubject={ticket.subject}
                variant="sheet"
                className="w-full"
              />

              {/* Sales Leads */}
              <TecnicoSalesLead
                ticketId={ticketId!}
                clientId={ticket.client?.id}
                companyId={ticket.company_id}
                machineId={ticket.machine?.id}
              />

              {/* Quick Actions - Buttons to open action views */}
              <TecnicoQuickActions
                hasMachine={!!ticket.machine}
                onOpenAttachments={() => setActiveActionView("attachments")}
                onOpenMeterReading={() => setActiveActionView("meter")}
                onOpenMaterialStatus={() => setActiveActionView("materials")}
                onOpenPartsHistory={() => setActiveActionView("partsHistory")}
              />

              {/* Download PDF rapportino (in bianco sempre, compilato a chiusura) */}
              <div className="rounded-lg border bg-card p-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  Rapportino PDF
                </p>
                <TecnicoTicketPdfActions
                  ticketId={ticket.id}
                  ticketStatus={ticket.status}
                />
              </div>

              {/* Verbale di Consegna (se ticket collegato a contratto noleggio) */}
              <TecnicoInstallationReportButton contractId={ticket.contract_id} />

              {/* SLA Timer */}
              <SLAWidget
                responseDueAt={ticket.response_due_at}
                resolutionDueAt={ticket.resolution_due_at}
                responseMetAt={ticket.first_response_at}
                resolvedAt={ticket.resolved_at}
                createdAt={ticket.created_at}
              />

              {/* SLA Chronology */}
              <SLATimelineCard ticket={ticket as any} />

              {/* Machine History */}
              {ticket.machine && (
                <TecnicoMachineHistory 
                  machineId={ticket.machine.id} 
                  currentTicketId={ticketId}
                />
              )}
            </TabsContent>

            {/* Navigation Tab */}
            <TabsContent value="nav" className="mt-0">
              {resolvedAddress ? (
                <TecnicoNavigation
                  address={resolvedAddress}
                  clientName={ticket.client?.company_name}
                  ticketId={ticket.id}
                  ticketStatus={ticket.status}
                />
              ) : (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground space-y-2">
                    <p>Indirizzo non disponibile</p>
                    <p className="text-xs">
                      Aggiungi un indirizzo alla macchina, alla sede di installazione o alla sede principale del cliente.
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Work Tab */}
            <TabsContent value="work" className="mt-0 space-y-4">
              {/* Travel - automatic distance calculation */}
              <TecnicoTravelTimer
                ticketId={ticketId!}
                clientId={ticket.client?.id}
                machineId={ticket.machine?.id}
                clientLocationId={ticket.client_location_id}
                technicianUserId={ticket.assigned_to}
                vehicleId={ticket.vehicle_id}
              />

              {/* Smart Checklist - PRE before starting, full during active */}
              <TecnicoSmartChecklist
                ticketType={ticket.ticket_type}
                sessionId={activeSession?.id}
                isActive={isThisTicketActive}
                readOnly={isTicketClosed && !canModify}
              />

              {/* AI Pre-Intervention Checklist */}
              {!isTicketClosed && (
                <TecnicoAIChecklist
                  ticketId={ticketId!}
                  machineBrand={ticket.machine?.brand}
                  machineModel={ticket.machine?.model}
                  ticketSubject={ticket.subject}
                  ticketType={ticket.ticket_type}
                />
              )}

              {!isTicketClosed && (
                <SimilarSolutionsCard
                  ticketSubject={ticket.subject}
                  ticketDescription={ticket.description}
                  brand={ticket.machine?.brand}
                  model={ticket.machine?.model}
                />
              )}

              {!isTicketClosed && ticket.machine && (
                <PredictiveNextStepCard ticketId={ticketId!} hasMachine={!!ticket.machine} />
              )}

              {!isTicketClosed && (
                <JuniorAssistChat ticketId={ticketId!} />
              )}

              <TecnicoTimbratura
                ticketId={ticketId!}
                onSessionStarted={() => {}}
                onSessionEnded={() => navigate("/tecnico")}
                hideEndButton={true}
              />

              {/* Memoria macchina: ultimi interventi e ricambi recenti */}
              {ticket?.machine?.id && (
                <MachineQuickHistory
                  machineId={ticket.machine.id}
                  currentTicketId={ticketId ?? undefined}
                />
              )}

              {/* Richiesta ricambio self-service */}
              {!isTicketClosed && ticket?.company_id && (
                <Card className="border-dashed border-blue-300 bg-blue-50/40 dark:bg-blue-950/10 dark:border-blue-800">
                  <CardContent className="p-3 flex items-center gap-3">
                    <Package className="h-5 w-5 text-blue-700 dark:text-blue-300" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Serve un ricambio?</p>
                      <p className="text-xs text-muted-foreground">
                        Richiedilo al magazzino senza chiamare l'ufficio.
                      </p>
                    </div>
                    <Button size="sm" onClick={() => setPartsRequestOpen(true)}>
                      Richiedi
                    </Button>
                  </CardContent>
                </Card>
              )}
              {ticket?.company_id && (
                <PartsRequestDialog
                  open={partsRequestOpen}
                  onOpenChange={setPartsRequestOpen}
                  ticketId={ticketId ?? ""}
                  companyId={ticket.company_id}
                  clientId={ticket.client?.id ?? null}
                  machineId={ticket.machine?.id ?? null}
                  defaultShippingAddress={
                    [
                      (ticket.client as any)?.company_name,
                      (ticket.client as any)?.address,
                      (ticket.client as any)?.city,
                    ].filter(Boolean).join(" — ") || null
                  }
                />
              )}

              {/* Paper recovery: registra a posteriori un intervento svolto offline */}
              {canRegisterPaperIntervention({
                isTicketClosed,
                hasActiveSessionOnThisTicket: activeSession?.ticket_id === ticketId,
                hasOtherActiveSession: !!activeSession && activeSession?.ticket_id !== ticketId,
              }) && (
                <Card className="border-dashed border-amber-300 bg-amber-50/40 dark:bg-amber-950/10 dark:border-amber-800">
                  <CardContent className="p-3 flex flex-col gap-2">
                    <div className="flex items-start gap-2">
                      <FileText className="h-4 w-4 mt-0.5 text-amber-700 dark:text-amber-300" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">Intervento già svolto su carta?</p>
                        <p className="text-xs text-muted-foreground">
                          Registra a posteriori orari, km e foto del rapportino firmato dal cliente.
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-amber-400 text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/30"
                      onClick={() => setPaperWizardOpen(true)}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Registra cartaceo
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Cost estimate for the client */}
              {isThisTicketActive && activeSession && (
                <TecnicoCostEstimate
                  ticketId={ticketId!}
                  companyId={ticket.company_id}
                  clientId={ticket.client?.id}
                  contractId={ticket.contract_id}
                  interventionType={ticket.intervention_type}
                  startedAt={activeSession.started_at}
                  distanceKm={activeSession.estimated_distance_km ? parseFloat(String(activeSession.estimated_distance_km)) : null}
                  isActive={true}
                  technicianUserId={ticket.assigned_to}
                  clientLocationId={ticket.client_location_id}
                />
              )}

              {/* Notes */}
              {isThisTicketActive && (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">Note Intervento</CardTitle>
                      {activeSession?.id && !activeSession.id.startsWith("local_") && (
                        <SessionNotesHistoryDialog
                          sessionId={activeSession.id}
                          onRollback={(n) => setNotes(n)}
                        />
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      placeholder="Descrivi il lavoro svolto, problemi riscontrati, materiali utilizzati..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={4}
                    />
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-xs text-muted-foreground">
                        Le note vengono salvate automaticamente
                      </p>
                      <p className={cn(
                        "text-xs font-medium tabular-nums",
                        notes.length >= minNotesLength ? "text-green-600 dark:text-green-400" : "text-destructive"
                      )}>
                        {notes.length}/{minNotesLength} caratteri
                      </p>
                    </div>
                    {notes.length < minNotesLength && notes.length > 0 && (
                      <p className="text-[11px] text-destructive mt-1">
                        Scrivi almeno {minNotesLength} caratteri per poter chiudere il ticket
                      </p>
                    )}

                    {/* AI Inline Validation Feedback */}
                    {notes.length >= minNotesLength && aiValidating && (
                      <AIValidationProgress />
                    )}

                    {notes.length >= minNotesLength && !aiValidating && aiValidation && aiValidation.isRelevant && (
                      <div className="flex items-center gap-2 mt-3 p-2.5 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200/60 dark:border-green-800/40 text-green-700 dark:text-green-300 text-xs">
                        <CheckCircle className="h-4 w-4 shrink-0" />
                        <span>Descrizione verificata ✓</span>
                      </div>
                    )}

                    {notes.length >= minNotesLength && !aiValidating && aiValidation && !aiValidation.isRelevant && (
                      <div className="mt-3 p-3 rounded-lg border border-destructive/50 bg-destructive/5 space-y-3">
                        {/* Header with score */}
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-medium text-destructive flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Descrizione da migliorare
                          </p>
                          {aiValidation.score && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-muted-foreground">Qualità</span>
                              <div className="flex gap-0.5">
                                {[1, 2, 3, 4, 5].map((i) => (
                                  <div
                                    key={i}
                                    className={cn(
                                      "h-1.5 w-3 rounded-full",
                                      i <= (aiValidation.score || 0)
                                        ? aiValidation.score! <= 2
                                          ? "bg-destructive"
                                          : aiValidation.score! <= 3
                                            ? "bg-amber-500"
                                            : "bg-green-500"
                                        : "bg-muted"
                                    )}
                                  />
                                ))}
                              </div>
                              <span className="text-[10px] font-medium text-muted-foreground">{aiValidation.score}/5</span>
                            </div>
                          )}
                        </div>

                        {/* Feedback message */}
                        <p className="text-xs text-destructive/80">{aiValidation.feedback}</p>

                        {/* Missing aspects */}
                        {aiValidation.missingAspects && aiValidation.missingAspects.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-foreground/70">Cosa manca:</p>
                            {aiValidation.missingAspects.map((aspect, i) => (
                              <div key={i} className="flex items-start gap-1.5 text-xs text-destructive/80">
                                <span className="text-destructive mt-0.5 shrink-0">✕</span>
                                <span>{aspect}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Suggestions */}
                        {aiValidation.suggestions && aiValidation.suggestions.length > 0 && (
                          <div className="space-y-1 border-t border-destructive/20 pt-2">
                            <p className="text-[11px] font-semibold text-foreground/70">💡 Suggerimenti:</p>
                            {aiValidation.suggestions.map((suggestion, i) => (
                              <p key={i} className="text-xs text-muted-foreground pl-4">
                                • {suggestion}
                              </p>
                            ))}
                          </div>
                        )}

                        {/* Suggested text */}
                        {aiValidation.suggestedText && (
                          <div className="border-t border-destructive/20 pt-2 space-y-2">
                            <p className="text-[11px] font-semibold text-foreground/70">📝 Esempio di testo:</p>
                            <div className="rounded-md bg-muted/50 border p-2.5 text-xs text-foreground/80 whitespace-pre-wrap">
                              {aiValidation.suggestedText}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1 text-xs h-7"
                                onClick={() => {
                                  setNotes(aiValidation.suggestedText || "");
                                }}
                              >
                                Usa come base
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs h-7"
                                disabled={aiRegenerating}
                                onClick={async () => {
                                  setAiRegenerating(true);
                                  try {
                                    let contractType: string | null = null;
                                    let contractStatus: string | null = null;
                                    let hasActiveCarnet = false;
                                    if (ticket.contract_id) {
                                      const { data: cd } = await supabase.from("contracts").select("contract_type, status").eq("id", ticket.contract_id).single();
                                      if (cd) { contractType = cd.contract_type; contractStatus = cd.status; }
                                    }
                                    if (ticket.client?.id) {
                                      const { data: carnet } = await supabase.from("contracts").select("id").eq("client_id", ticket.client.id).eq("contract_type", "carnet_ore").eq("status", "attivo").limit(1);
                                      hasActiveCarnet = !!(carnet && carnet.length > 0);
                                    }
                                    const { data, error } = await supabase.functions.invoke("validate-resolution", {
                                      body: { ticketSubject: ticket.subject, resolutionNotes: notes, contractType, contractStatus, hasActiveCarnet, isBillable: ticket.billable === true, interventionType: ticket.intervention_type, ticketType: ticket.ticket_type, ticketCategory: ticket.ticket_category },
                                    });
                                    if (!error && data?.suggestedText) {
                                      setAiValidation(prev => prev ? { ...prev, suggestedText: data.suggestedText } : prev);
                                    }
                                  } catch (e) {
                                    console.error("Regenerate error:", e);
                                  } finally {
                                    setAiRegenerating(false);
                                  }
                                }}
                              >
                                {aiRegenerating ? (
                                  <><Loader2 className="h-3 w-3 animate-spin mr-1" />Rigenero...</>
                                ) : (
                                  <><RefreshCw className="h-3 w-3 mr-1" />Rigenera suggerimento</>
                                )}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Billing Warning - independent from quality validation */}
                    {notes.length >= minNotesLength && !aiValidating && aiValidation && aiValidation.billingWarning && (
                      <div className="mt-3 p-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 space-y-1">
                        <div className="flex items-start gap-2">
                          <Euro className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">Attenzione: intervento a pagamento</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">{aiValidation.billingWarning}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {notes.length >= minNotesLength && !aiValidating && aiError && (
                      <div className="flex items-center gap-2 mt-3 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-[11px]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Verifica automatica non disponibile. Assicurati che la descrizione sia completa.</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Voice Notes with transcription */}
              {isThisTicketActive && activeSession && (
                navigator.onLine ? (
                  <TecnicoVoiceNotes
                    sessionId={activeSession.id}
                    ticketId={ticketId!}
                    onTranscriptionAdd={(text) => {
                      setNotes(prev => prev ? `${prev}\n\n${text}` : text);
                    }}
                  />
                ) : (
                  <OfflineVoiceNotes
                    ticketId={ticketId!}
                    onTranscriptionAdd={(text) => {
                      setNotes(prev => prev ? `${prev}\n\n${text}` : text);
                    }}
                  />
                )
              )}

              {/* Firma & Chiusura (merged from sign tab) */}
              {isThisTicketActive ? (
                <div className="flex flex-col items-center justify-center py-6 space-y-6">
                  {/* Status summary */}
                  <div className="w-full space-y-2">
                    <div className="flex items-center gap-3 rounded-lg px-4 py-3 bg-muted/30 border">
                      <PenTool className={`h-4 w-4 ${graphicSignatureDone ? 'text-green-600' : 'text-muted-foreground/40'}`} />
                      <span className="text-sm flex-1">Firma cliente</span>
                      <Badge variant="outline" className={graphicSignatureDone ? 'border-green-200 text-green-600 dark:border-green-800 dark:text-green-400' : ''}>
                        {graphicSignatureDone ? '✓ Raccolta' : 'Da fare'}
                      </Badge>
                    </div>
                    {(requiresOnlyOtp || requiresDoubleSignature) && (
                      <div className="flex items-center gap-3 rounded-lg px-4 py-3 bg-muted/30 border">
                        <Shield className={`h-4 w-4 ${otpSignatureDone ? 'text-green-600' : 'text-muted-foreground/40'}`} />
                        <span className="text-sm flex-1">Firma OTP</span>
                        <Badge variant="outline" className={otpSignatureDone ? 'border-green-200 text-green-600 dark:border-green-800 dark:text-green-400' : ''}>
                          {otpSignatureDone ? '✓ Verificata' : 'Da fare'}
                        </Badge>
                      </div>
                    )}
                    {ticket.machine && (
                      <div className="flex items-center gap-3 rounded-lg px-4 py-3 bg-muted/30 border">
                        <Gauge className={`h-4 w-4 text-muted-foreground/40`} />
                        <span className="text-sm flex-1">Lettura contatori</span>
                        <Badge variant="outline">Nel wizard</Badge>
                      </div>
                    )}
                  </div>

                  {/* Guided CTA */}
                  <div className="w-full text-center space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Usa il wizard guidato per completare firma, contatori e invio rapportino in pochi passaggi.
                    </p>
                    <Button
                      size="lg"
                      className="w-full h-16 text-lg font-semibold"
                      onClick={() => setShowCloseWizard(true)}
                      disabled={endIntervention.isPending || notes.length < minNotesLength || aiValidating || (!aiValidation?.isRelevant && !aiError)}
                    >
                      {endIntervention.isPending ? (
                        <Loader2 className="h-6 w-6 animate-spin mr-2" />
                      ) : (
                        <CheckCircle className="h-6 w-6 mr-2" />
                      )}
                      Completa Intervento
                    </Button>
                    {/* Annulla intervento — sempre disponibile durante una sessione attiva */}
                    {isThisTicketActive && activeSession && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setShowCancelDialog(true)}
                        disabled={endIntervention.isPending}
                      >
                        <Ban className="h-4 w-4 mr-2" />
                        Annulla intervento
                      </Button>
                    )}
                    {notes.length < minNotesLength && (
                      <p className="text-xs text-destructive text-center">
                        Scrivi almeno {minNotesLength} caratteri nelle note per poter chiudere ({notes.length}/{minNotesLength})
                      </p>
                    )}
                    {notes.length >= minNotesLength && aiValidating && (
                      <p className="text-xs text-muted-foreground text-center">
                        Verifica AI in corso...
                      </p>
                    )}
                    {notes.length >= minNotesLength && !aiValidating && aiValidation && !aiValidation.isRelevant && !aiError && (
                      <p className="text-xs text-destructive text-center">
                        L'AI ha suggerito miglioramenti alle note. Rivedi le note sopra.
                      </p>
                    )}
                  </div>
                </div>
              ) : isTicketClosed ? (
                <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
                  <CardContent className="py-6 text-center">
                    <Lock className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                    <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">
                      Ticket chiuso
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      {canEditClosedTickets 
                        ? "Puoi modificare il ticket dalla dashboard principale"
                        : "Solo il responsabile tecnico può modificare ticket chiusi"}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    <PenTool className="h-8 w-8 mx-auto mb-3 text-muted-foreground/40" />
                    <p className="font-medium mb-1">Firma e chiusura</p>
                    <p className="text-sm">Inizia l'intervento per accedere al wizard di chiusura</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Parts Tab */}
            <TabsContent value="parts" className="mt-0 space-y-4">
              {isThisTicketActive && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowBarcodeScanner(true)}
                >
                  <Package className="h-4 w-4 mr-2" />
                  Scansiona Barcode Ricambio
                </Button>
              )}
              {ticket.machine && (
                <TecnicoAIPartsSuggestions ticketId={ticketId!} />
              )}
              {!isTicketClosed && (
                <GuidedDiagnosisPanel
                  ticketId={ticketId!}
                  companyId={ticket.company_id || ""}
                  clientId={ticket.client?.id}
                  machineId={ticket.machine?.id}
                  machineBrand={ticket.machine?.brand}
                  machineModel={ticket.machine?.model}
                  defaultShippingAddress={ticket.client?.installation_address ?? null}
                  initialSymptom={ticket.subject || ticket.description || ""}
                />
              )}
              <TecnicoMaterials 
                ticketId={ticketId!} 
                isActive={isThisTicketActive} 
              />
            </TabsContent>

            {/* Photo Tab */}
            <TabsContent value="photo" className="mt-0 space-y-4">
              {isThisTicketActive && activeSession && (
                <TecnicoGuidedPhotoReport
                  sessionId={activeSession.id}
                  interventionType={ticket.ticket_type || undefined}
                  companyId={ticket.company_id || undefined}
                  ticketId={ticketId!}
                />
              )}
              {isThisTicketActive && activeSession ? (
                <TecnicoPhotoUpload
                  sessionId={activeSession.id}
                  photos={photos}
                  onPhotosChange={setPhotos}
                  ticketId={ticketId!}
                />
              ) : (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    Inizia l'intervento per caricare foto
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* History Tab — Audit trail */}
            <TabsContent value="history" className="mt-0 space-y-4">
              <TecnicoTicketAuditTrail ticketId={ticketId!} />
            </TabsContent>

            {/* Client Tab — Storico cliente, contatti, carnet, macchine */}
            <TabsContent value="client" className="mt-0 space-y-4">
              {(ticket.client?.id || (ticket as any).client_id) ? (
                <TecnicoClientHistory
                  clientId={(ticket.client?.id || (ticket as any).client_id) as string}
                  currentTicketId={ticketId!}
                />
              ) : (
                <div className="text-sm text-muted-foreground p-4 text-center">
                  Nessun cliente associato al ticket.
                </div>
              )}
            </TabsContent>

          </Tabs>
        </div>
      </ScrollArea>

      {/* Intervention Summary Dialog */}
      {activeSession && (
        <TecnicoInterventionSummary
          open={showSummary}
          onOpenChange={setShowSummary}
          sessionId={activeSession.id}
          ticketId={ticketId!}
          onConfirm={handleConfirmIntervention}
          isLoading={endIntervention.isPending}
        />
      )}

      {/* Action Views - Full screen overlays */}
      {activeActionView === "attachments" && (
        <TecnicoActionView 
          title="Foto e Allegati" 
          onClose={() => setActiveActionView(null)}
        >
          <TecnicoAttachments ticketId={ticketId!} />
        </TecnicoActionView>
      )}

      {activeActionView === "meter" && ticket?.machine && (
        <TecnicoActionView 
          title="Registra Lettura Contatori" 
          onClose={() => { setActiveActionView(null); setShowCloseWizard(true); }}
        >
          <TecnicoMeterReading
            machineId={ticket.machine.id}
            contractId={ticket.contract_id}
            currentCounterBw={ticket.machine.current_counter_bw}
            currentCounterColor={ticket.machine.current_counter_color}
            isColorMachine={!!ticket.machine.current_counter_color || ticket.machine.current_counter_color === 0}
          />
        </TecnicoActionView>
      )}

      {activeActionView === "materials" && ticket?.machine && (
        <TecnicoActionView 
          title="Stato Materiali di Consumo" 
          onClose={() => setActiveActionView(null)}
        >
          <TicketMaterialConsumption
            machineId={ticket.machine.id}
            machineBrand={ticket.machine.brand}
            machineModel={ticket.machine.model}
            currentCounterBw={ticket.machine.current_counter_bw}
            currentCounterColor={ticket.machine.current_counter_color}
            lastReadingDate={ticket.machine.last_reading_date}
          />
        </TecnicoActionView>
      )}

      {activeActionView === "partsHistory" && ticket?.machine && (
        <TecnicoActionView 
          title="Storico Ricambi Sostituiti" 
          onClose={() => setActiveActionView(null)}
        >
          <TecnicoMachineConsumables
            machineId={ticket.machine.id}
            currentTicketId={ticketId}
          />
        </TecnicoActionView>
      )}

      {/* Schedule Appointment Dialog */}
      {ticket && (
        <TecnicoScheduleAppointment
          open={showScheduleAppointment}
          onOpenChange={setShowScheduleAppointment}
          ticket={ticket}
        />
      )}

      {/* Documentation Dialog */}
      {ticket && (
        <TecnicoDocumentation
          ticketId={ticket.id}
          open={showDocumentation}
          onOpenChange={setShowDocumentation}
        />
      )}

      {/* Report Print Dialog */}
      {ticket && (
        <TecnicoReportPrint
          ticketId={ticket.id}
          open={showReportPrint}
          onOpenChange={(open) => {
            setShowReportPrint(open);
            if (!open) {
              setReportAutoAction(undefined);
              setReportAutoEmail(undefined);
            }
          }}
          autoAction={reportAutoAction}
          autoEmail={reportAutoEmail}
        />
      )}

      {/* Report Signature OTP Dialog */}
      {ticket && (
        <TecnicoReportSignatureDialog
          open={showReportSignature}
          onOpenChange={setShowReportSignature}
          ticketId={ticket.id}
          ticketNumber={ticket.ticket_number || ticket.id.substring(0, 8)}
          clientId={ticket.client?.id}
          onSignatureComplete={(hasExtras) => {
            setShowReportSignature(false);
            setOtpSignatureDone(true);
            if (hasExtras) {
              setShowExtraApproval(true);
            } else {
              // Return to summary - user can close ticket from there
            }
          }}
        />
      )}

      {/* Graphic Signature Dialog */}
      {ticket && (
        <TecnicoGraphicSignatureDialog
          open={showGraphicSignature}
          onOpenChange={setShowGraphicSignature}
          ticketId={ticket.id}
          ticketNumber={ticket.ticket_number || ticket.id.substring(0, 8)}
          clientId={ticket.client?.id}
          onSignatureComplete={(hasExtrasFlag) => {
            setShowGraphicSignature(false);
            setGraphicSignatureDone(true);
            if (requiresDoubleSignature) {
              // Billable: auto-trigger OTP after graphic signature
              setShowReportSignature(true);
            } else if (hasExtrasFlag) {
              setShowExtraApproval(true);
            } else {
              // Return to summary - user can close ticket from there
            }
          }}
        />
      )}

      {/* Extra Approval Dialog */}
      {ticket && (
        <TecnicoExtraApprovalDialog
          open={showExtraApproval}
          onOpenChange={setShowExtraApproval}
          ticketId={ticket.id}
          ticketNumber={ticket.ticket_number || ticket.id.substring(0, 8)}
          companyId={ticket.company_id}
          onApproved={() => setShowExtraApproval(false)}
          onRejected={() => setShowExtraApproval(false)}
        />
      )}

      {/* Close Wizard */}
      {ticket && activeSession && isThisTicketActive && (
        <TecnicoCloseWizard
          open={showCloseWizard}
          onOpenChange={setShowCloseWizard}
          ticket={ticket}
          ticketId={ticketId!}
          sessionId={activeSession.id}
          aiApproved={aiValidation?.isRelevant === true || aiError}
          isRemote={isRemote}
          isBillable={isBillable}
          requiresDoubleSignature={requiresDoubleSignature}
          requiresOnlyOtp={requiresOnlyOtp}
          onConfirmIntervention={(data) => {
            setShowCloseWizard(false);
            handleConfirmIntervention(data);
          }}
          onOpenGraphicSignature={() => setShowGraphicSignature(true)}
          onOpenOtpSignature={() => setShowReportSignature(true)}
          onOpenMeterReading={() => { setShowCloseWizard(false); setActiveActionView("meter"); }}
          onPreviewPdf={() => {
            setReportAutoAction('preview');
            setShowReportPrint(true);
          }}
          onDownloadPdf={() => {
            setReportAutoAction('download');
            setShowReportPrint(true);
          }}
          onSendEmail={(email: string) => {
            setReportAutoEmail(email);
            setReportAutoAction('email');
            setShowReportPrint(true);
          }}
          isLoading={endIntervention.isPending}
          graphicSignatureDone={graphicSignatureDone}
          otpSignatureDone={otpSignatureDone}
        />
      )}

      {/* Post-Closure Expense Dialog */}
      {employee && ticket && (
        <TecnicoPostClosureExpense
          open={showPostClosureExpense}
          onOpenChange={(open) => {
            setShowPostClosureExpense(open);
            if (!open) navigate("/tecnico");
          }}
          employeeId={employee.id}
          clientId={ticket.client?.id}
          ticketSubject={ticket.subject}
        />
      )}

      {/* Next Ticket Suggestion (F) */}
      <TecnicoNextTicketSuggestion
        open={showNextTicket}
        onOpenChange={setShowNextTicket}
        onNavigateToTicket={(nextId) => navigate(`/tecnico/ticket/${nextId}`)}
        onGoBack={() => navigate("/tecnico")}
      />

      {/* Annulla intervento — motivo obbligatorio */}
      {activeSession && isThisTicketActive && (
        <CancelInterventionDialog
          open={showCancelDialog}
          onOpenChange={setShowCancelDialog}
          sessionId={activeSession.id}
          isStartCancellation={(() => {
            // Considero "annullamento avvio" se la sessione è iniziata da meno di 30 minuti
            const startedMs = new Date(activeSession.started_at).getTime();
            return Date.now() - startedMs < 30 * 60 * 1000;
          })()}
          onCancelled={() => {
            // Torna alla home tecnico dopo l'annullamento
            navigate("/tecnico");
          }}
        />
      )}

      {/* Barcode Material Scanner */}
      {showBarcodeScanner && (
        <TecnicoBarcodeMaterialScanner
          ticketId={ticketId!}
          onClose={() => setShowBarcodeScanner(false)}
        />
      )}

      {/* Abbina QR Code al MIF */}
      {ticket?.machine?.id && (
        <Dialog open={showQrAssignDialog} onOpenChange={setShowQrAssignDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                Abbina QR Code al MIF
              </DialogTitle>
              <DialogDescription>
                Scansiona o inserisci il codice dell'etichetta QR fisica applicata sulla stampante per associarla a questa macchina.
              </DialogDescription>
            </DialogHeader>
            <PrinterQrAssignCard
              machineId={ticket.machine.id}
              ticketId={ticketId}
              onAssigned={() => {
                toast.success("QR Code abbinato alla macchina");
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Post-closure success dialog: PDF / email / sync status */}
      <TecnicoCloseSuccessDialog
        open={closeSummary.open}
        onOpenChange={(o) => setCloseSummary((s) => ({ ...s, open: o }))}
        summary={{
          ticketNumber: closeSummary.ticketNumber,
          pdfStatus: closeSummary.pdfStatus,
          emailStatus: closeSummary.emailStatus,
          emailRecipient: closeSummary.emailRecipient,
          syncStatus: closeSummary.syncStatus,
        }}
        onRetryPdf={() => {
          setReportAutoAction('download');
          setShowReportPrint(true);
        }}
        onRetryEmail={() => {
          setReportAutoAction('email');
          setShowReportPrint(true);
        }}
        onClose={() => {
          setCloseSummary((s) => ({ ...s, open: false }));
          // Continue post-closure flow
          const isOnSite = ticket?.intervention_type === 'on_site' || ticket?.intervention_type === 'laboratory';
          if (isOnSite && ticket?.client?.id) {
            setShowPostClosureExpense(true);
          } else {
            setShowNextTicket(true);
          }
        }}
      />
      <PaperInterventionWizard
        open={paperWizardOpen}
        onOpenChange={setPaperWizardOpen}
        ticketId={ticketId!}
        defaultInterventionType={ticket?.intervention_type}
        defaultContractId={ticket?.contract_id ?? null}
        defaultVehicleId={(ticket as any)?.vehicle_id ?? null}
        onCompleted={() => navigate("/tecnico")}
      />
    </div>
  );
}
