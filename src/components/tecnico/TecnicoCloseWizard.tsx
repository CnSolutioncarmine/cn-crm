import { useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Euro,
  FileText,
  Loader2,
  PenTool,
  Send,
  Shield,
  Gauge,
  Download,
  AlertCircle,
  Wrench,
  Circle,
  Mail,
  ShieldCheck,
  WifiOff,
  QrCode,
} from "lucide-react";
import { AuditTrailExport } from "./AuditTrailExport";
import { FieldFinalizeCard } from "./FieldFinalizeCard";
import { TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { InterventionSummaryContent, InterventionSummaryData } from "./TecnicoInterventionSummary";
import { PrinterQrAssignCard } from "./PrinterQrAssignCard";
import { useCurrentPrinterQrForMachine } from "@/hooks/usePrinterQrAssignment";
import { toast } from "sonner";
import { useOffline } from "@/hooks/useOffline";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { useStepTimer } from "@/hooks/useStepTimer";

interface TecnicoCloseWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: TechnicianTicket;
  ticketId: string;
  sessionId: string;
  aiApproved: boolean;
  isRemote: boolean;
  isBillable: boolean;
  requiresDoubleSignature: boolean;
  requiresOnlyOtp: boolean;
  onConfirmIntervention: (data: InterventionSummaryData) => void;
  onOpenGraphicSignature: () => void;
  onOpenOtpSignature: () => void;
  onOpenMeterReading: () => void;
  onPreviewPdf: () => void;
  onDownloadPdf: () => void;
  onSendEmail: (email: string) => void;
  isLoading?: boolean;
  graphicSignatureDone?: boolean;
  otpSignatureDone?: boolean;
}

type WizardStep = "summary" | "qr_label" | "counters" | "signature" | "confirm";

const STEPS_WITH_COUNTERS: WizardStep[] = ["summary", "qr_label", "counters", "signature", "confirm"];
const STEPS_WITHOUT_COUNTERS: WizardStep[] = ["summary", "signature", "confirm"];

export function TecnicoCloseWizard({
  open,
  onOpenChange,
  ticket,
  ticketId,
  sessionId,
  aiApproved,
  isRemote,
  isBillable,
  requiresDoubleSignature,
  requiresOnlyOtp,
  onConfirmIntervention,
  onOpenGraphicSignature,
  onOpenOtpSignature,
  onOpenMeterReading,
  onPreviewPdf,
  onDownloadPdf,
  onSendEmail,
  isLoading = false,
  graphicSignatureDone = false,
  otpSignatureDone = false,
}: TecnicoCloseWizardProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>("summary");
  useStepTimer({ flow: "close_wizard", step: currentStep, ticketId });
  const [summaryCompleted, setSummaryCompleted] = useState(false);
  const [countersSkipped, setCountersSkipped] = useState(false);
  const [summaryData, setSummaryData] = useState<InterventionSummaryData | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [emailForReport, setEmailForReport] = useState(
    () => (ticket as any)?.client?.email || (ticket as any)?.client?.tech_contact_email || ""
  );
  const [qrAssignedConfirmed, setQrAssignedConfirmed] = useState(false);
  const [assignedShortCode, setAssignedShortCode] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const { isOnline, pendingCount } = useOffline();

  const hasMachine = !!ticket.machine;
  const { data: existingMachineQr } = useCurrentPrinterQrForMachine(hasMachine ? ticket.machine!.id : null);
  const existingMachineHasQr = !!existingMachineQr;
  const isInstallationTicket = (ticket.ticket_type || "").toLowerCase().includes("installazione");
  const qrStepRequired = hasMachine && isInstallationTicket && !existingMachineHasQr && !qrAssignedConfirmed;

  const steps = hasMachine ? STEPS_WITH_COUNTERS : STEPS_WITHOUT_COUNTERS;
  const currentIndex = steps.indexOf(currentStep);

  const stepConfig: Record<WizardStep, { label: string; icon: React.ReactNode }> = {
    summary: { label: "Riepilogo", icon: <FileText className="h-4 w-4" /> },
    qr_label: { label: "QR", icon: <QrCode className="h-4 w-4" /> },
    counters: { label: "Contatori", icon: <Gauge className="h-4 w-4" /> },
    signature: { label: "Firma", icon: <PenTool className="h-4 w-4" /> },
    confirm: { label: "Invio", icon: <Send className="h-4 w-4" /> },
  };

  const goNext = useCallback(() => {
    const nextIndex = currentIndex + 1;
    if (nextIndex < steps.length) {
      // Blocca avanzamento dallo step QR se obbligatorio e non confermato
      if (currentStep === "qr_label" && qrStepRequired) {
        toast.error("Scansiona il QR per proseguire (installazione)");
        return;
      }
      setCurrentStep(steps[nextIndex]);
    }
  }, [currentIndex, steps, currentStep, qrStepRequired]);

  const goBack = useCallback(() => {
    const prevIndex = currentIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex]);
    }
  }, [currentIndex, steps]);

  const handleSummaryConfirm = (data: InterventionSummaryData) => {
    setSummaryData(data);
    setSummaryCompleted(true);
    goNext();
  };

  const handleFinalConfirm = useCallback(() => {
    // Lock anti-doppio-tap: blocca se già in corso
    if (isConfirming || isLoading) return;
    if (qrStepRequired) {
      toast.error("Scansiona il QR per chiudere il ticket di installazione");
      setCurrentStep("qr_label");
      return;
    }
    // Blocca chiusura se ci sono operazioni offline in coda E siamo online
    // (forza sync prima per evitare incoerenze server)
    if (isOnline && pendingCount > 0) {
      toast.error(
        `Hai ${pendingCount} operazioni in attesa di sincronizzazione. Attendi che vengano sincronizzate prima di chiudere.`
      );
      return;
    }
    if (summaryData) {
      setIsConfirming(true);
      void logTecnicoEvent({
        event_name: "ticket.close.confirmed",
        event_category: "ticket",
        ticket_id: ticketId,
        metadata: {
          isBillable,
          isRemote,
          requiresDoubleSignature,
          pendingOffline: pendingCount,
        },
      });
      try {
        onConfirmIntervention(summaryData);
      } finally {
        // Sblocca dopo 3s come safety-net (in caso di errore non gestito a monte)
        setTimeout(() => setIsConfirming(false), 3000);
      }
    }
  }, [
    isConfirming,
    isLoading,
    qrStepRequired,
    isOnline,
    pendingCount,
    summaryData,
    onConfirmIntervention,
  ]);

  const anySignatureDone = graphicSignatureDone || otpSignatureDone;

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setCurrentStep("summary");
      setSummaryCompleted(false);
      setCountersSkipped(false);
      setSummaryData(null);
      setQrAssignedConfirmed(false);
      setAssignedShortCode(null);
    }
    onOpenChange(isOpen);
  };

  const interventionLabel = isRemote ? "Remoto" : "On-site";
  const signatureLabel = requiresOnlyOtp
    ? "Solo OTP"
    : requiresDoubleSignature
    ? "Firma + OTP"
    : "Firma";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="p-0 gap-0 max-w-full sm:max-w-lg h-[100dvh] sm:h-auto sm:max-h-[92vh] rounded-none sm:rounded-lg border-0 sm:border overflow-hidden flex flex-col">
        {/* Header with step dots */}
        <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3 border-b shrink-0">
          <DialogHeader className="mb-3">
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base">
                <Wrench className="h-5 w-5 text-primary" />
                {currentStep === "summary" ? "Riepilogo Intervento" : "Chiusura Intervento"}
              </div>
              <Badge variant="outline" className="text-[10px] font-normal">
                {interventionLabel} · {signatureLabel}
              </Badge>
            </DialogTitle>
            <p className="text-xs text-muted-foreground line-clamp-1">{ticket.subject}</p>
            <p className="text-[11px] text-primary/70 font-medium mt-0.5">
              {currentStep === "summary" && "Passo 1 — Verifica i dati dell'intervento"}
              {currentStep === "qr_label" && "Passo — Scansiona l'etichetta QR sulla stampante"}
              {currentStep === "counters" && "Passo 2 — Registra i contatori della macchina"}
              {currentStep === "signature" && "Passo 3 — Raccogli la firma del cliente"}
              {currentStep === "confirm" && "Ultimo passaggio — Scarica o invia il rapportino"}
            </p>
          </DialogHeader>

          {/* Step dots */}
          <div className="flex items-center justify-center gap-1">
            {steps.map((step, i) => {
              const isActive = i === currentIndex;
              const isCompleted = i < currentIndex;
              return (
                <div key={step} className="flex items-center gap-1">
                  {i > 0 && (
                    <div className={`w-6 h-px ${isCompleted ? 'bg-primary' : 'bg-border'}`} />
                  )}
                  <div className="flex flex-col items-center gap-0.5">
                    <div className={`flex items-center justify-center w-7 h-7 rounded-full transition-all ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : isCompleted
                          ? 'bg-primary/15 text-primary'
                          : 'bg-muted text-muted-foreground'
                    }`}>
                      {isCompleted ? (
                        <CheckCircle className="h-3.5 w-3.5" />
                      ) : (
                        <span className="text-[10px] font-bold">{i + 1}</span>
                      )}
                    </div>
                    <span className={`text-[9px] ${isActive ? 'text-primary font-semibold' : 'text-muted-foreground'}`}>
                      {stepConfig[step].label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Content - scrollable */}
        <div className="overflow-y-auto flex-1 px-4 sm:px-5 py-4">
          {/* Live readiness checklist — visible from any step so the technician
              always knows what's still missing before closing */}
          {currentStep !== "confirm" && (
            <div className="mb-3 p-2 rounded-lg bg-muted/40 border border-border/60">
              <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground mb-1">
                <span>Avanzamento chiusura</span>
                <span>
                  {[
                    summaryCompleted,
                    !hasMachine || !countersSkipped,
                    !hasMachine || qrAssignedConfirmed || existingMachineHasQr || !qrStepRequired,
                    anySignatureDone,
                  ].filter(Boolean).length}
                  /{hasMachine ? 4 : 2}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                <Badge variant={summaryCompleted ? "default" : "outline"} className="h-5 text-[10px] font-normal">
                  {summaryCompleted ? "✓" : "○"} Riepilogo
                </Badge>
                {hasMachine && (
                  <Badge variant={!countersSkipped ? "default" : "outline"} className="h-5 text-[10px] font-normal">
                    {!countersSkipped ? "✓" : "○"} Contatori
                  </Badge>
                )}
                {hasMachine && qrStepRequired && (
                  <Badge
                    variant={qrAssignedConfirmed || existingMachineHasQr ? "default" : "outline"}
                    className="h-5 text-[10px] font-normal"
                  >
                    {qrAssignedConfirmed || existingMachineHasQr ? "✓" : "○"} QR
                  </Badge>
                )}
                <Badge variant={anySignatureDone ? "default" : "outline"} className="h-5 text-[10px] font-normal">
                  {anySignatureDone ? "✓" : "○"} Firma
                </Badge>
              </div>
            </div>
          )}

          {/* Offline banner (G) */}
          {isOffline && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-sm mb-4">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>Modalità offline — i dati saranno sincronizzati automaticamente</span>
            </div>
          )}

          {/* STEP 1: SUMMARY — rendered inline */}
          {currentStep === "summary" && (
            <div className="space-y-4">
              {aiApproved && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200/60 dark:border-green-800/40 text-green-700 dark:text-green-300 text-sm">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Descrizione verificata ✓</span>
                </div>
              )}

              <InterventionSummaryContent
                sessionId={sessionId}
                ticketId={ticketId}
                onConfirm={handleSummaryConfirm}
                active={open && currentStep === "summary"}
                disableConfirm={false}
              />
            </div>
          )}

          {/* STEP QR LABEL */}
          {currentStep === "qr_label" && hasMachine && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {qrStepRequired
                  ? "Scansiona l'etichetta QR applicata sulla stampante per completare l'installazione."
                  : "Vuoi associare un'etichetta QR a questa macchina? (opzionale)"}
              </p>
              <PrinterQrAssignCard
                machineId={ticket.machine!.id}
                ticketId={ticketId}
                required={qrStepRequired}
                onAssigned={(info) => {
                  setQrAssignedConfirmed(true);
                  setAssignedShortCode(info.shortCode);
                }}
              />
              {!qrStepRequired && !qrAssignedConfirmed && (
                <button
                  className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                  onClick={() => goNext()}
                >
                  Salta questo passaggio →
                </button>
              )}
            </div>
          )}

          {/* STEP 2: COUNTERS */}
          {currentStep === "counters" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Lettura contatori per <span className="font-medium text-foreground">{ticket.machine?.brand} {ticket.machine?.model}</span>
              </p>

              {ticket.machine && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/40 rounded-xl p-4 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">B/N</p>
                    <p className="text-2xl font-bold tabular-nums">
                      {ticket.machine.current_counter_bw?.toLocaleString() || "—"}
                    </p>
                  </div>
                  <div className="bg-muted/40 rounded-xl p-4 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Colore</p>
                    <p className="text-2xl font-bold tabular-nums">
                      {ticket.machine.current_counter_color?.toLocaleString() || "—"}
                    </p>
                  </div>
                </div>
              )}

              <Button className="w-full h-11" onClick={onOpenMeterReading}>
                <Gauge className="h-4 w-4 mr-2" />
                Registra Lettura
              </Button>

              <button
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                onClick={() => { setCountersSkipped(true); goNext(); }}
              >
                Salta questo passaggio →
              </button>
            </div>
          )}

          {/* STEP 3: SIGNATURE */}
          {currentStep === "signature" && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">
                {requiresOnlyOtp
                  ? "📧 Intervento remoto — firma OTP via email"
                  : requiresDoubleSignature
                  ? "✍️📧 Servono firma cliente + approvazione OTP"
                  : "✍️ Raccogli la firma del cliente"}
              </p>

              {/* Graphic */}
              {!requiresOnlyOtp && (
                <SignatureCard
                  icon={<PenTool className="h-4 w-4" />}
                  title="Firma Cliente"
                  subtitle="Raccolta firma su schermo"
                  done={graphicSignatureDone}
                  onAction={onOpenGraphicSignature}
                  actionLabel="Firma ora"
                />
              )}

              {/* OTP */}
              {(requiresOnlyOtp || requiresDoubleSignature) && (
                <div>
                  <SignatureCard
                    icon={<Shield className="h-4 w-4" />}
                    title="Firma OTP Email"
                    subtitle={requiresDoubleSignature ? "Conferma economica via OTP" : "Firma remota via codice OTP"}
                    done={otpSignatureDone}
                    onAction={onOpenOtpSignature}
                    actionLabel="Invia OTP"
                    disabled={requiresDoubleSignature && !graphicSignatureDone}
                  />
                  {requiresDoubleSignature && !graphicSignatureDone && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 pl-2">
                      ⚠ Completa prima la firma cliente
                    </p>
                  )}
                </div>
              )}

              {/* Alternative OTP for standard */}
              {!requiresOnlyOtp && !requiresDoubleSignature && (
                <button
                  className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                  onClick={onOpenOtpSignature}
                >
                  <Shield className="h-3 w-3 inline mr-1" />
                  Oppure usa Firma OTP via Email
                </button>
              )}
            </div>
          )}

          {/* STEP 4: CONFIRM */}
          {currentStep === "confirm" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Verifica e chiudi l'intervento.</p>

              {/* Checklist */}
              <div className="space-y-1">
                <CheckItem
                  done={summaryCompleted}
                  label="Riepilogo confermato"
                  detail={summaryData?.isBillable
                    ? `€${summaryData.calculatedCostWithVat?.toFixed(2) || "—"}`
                    : "Non a pagamento"
                  }
                />
                {hasMachine && (
                  <CheckItem
                    done={!countersSkipped}
                    skipped={countersSkipped}
                    label="Lettura contatori"
                    detail={countersSkipped ? "Saltata" : "Registrata"}
                  />
                )}
                {hasMachine && (
                  <CheckItem
                    done={qrAssignedConfirmed || existingMachineHasQr}
                    skipped={!qrStepRequired && !qrAssignedConfirmed && !existingMachineHasQr}
                    label="Etichetta QR"
                    detail={
                      qrAssignedConfirmed && assignedShortCode
                        ? `Codice ${assignedShortCode}`
                        : existingMachineHasQr
                        ? `Già presente${existingMachineQr?.short_code ? ` (${existingMachineQr.short_code})` : ""}`
                        : qrStepRequired
                        ? "Mancante"
                        : "Saltata"
                    }
                  />
                )}
                <CheckItem
                  done={anySignatureDone}
                  label="Firma cliente"
                  detail={
                    graphicSignatureDone && otpSignatureDone
                      ? "Doppia firma ✓"
                      : graphicSignatureDone
                      ? "Firma ✓"
                      : otpSignatureDone
                      ? "OTP ✓"
                      : "In attesa"
                  }
                />
                <CheckItem
                  done={pendingCount === 0}
                  skipped={!isOnline && pendingCount > 0}
                  label="Coda offline"
                  detail={
                    pendingCount === 0
                      ? "Tutto sincronizzato"
                      : isOnline
                      ? `${pendingCount} in attesa — sync in corso`
                      : `${pendingCount} verranno inviate online`
                  }
                />
              </div>

              {/* PDF Download & Email */}
              <Button variant="outline" size="sm" onClick={onDownloadPdf} className="h-10 w-full">
                <Download className="h-4 w-4 mr-1.5" />
                Scarica PDF
              </Button>

              <div className="space-y-2 p-3 rounded-lg border bg-muted/20">
                <p className="text-xs font-medium flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  Invia rapportino via email (opzionale)
                </p>
                <div className="flex gap-2">
                  <Input
                    type="email"
                    placeholder="email@cliente.it"
                    value={emailForReport}
                    onChange={(e) => setEmailForReport(e.target.value)}
                    className="h-9 text-sm flex-1"
                  />
                  <Button
                    variant="default"
                    size="sm"
                    className="h-9 shrink-0"
                    disabled={!emailForReport || !emailForReport.includes("@")}
                    onClick={() => onSendEmail(emailForReport)}
                  >
                    <Send className="h-3.5 w-3.5 mr-1" />
                    Invia
                  </Button>
                </div>
              </div>

              {!anySignatureDone && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-[11px]">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>Nessuna firma raccolta. Puoi chiudere, ma è consigliato ottenerne almeno una.</span>
                </div>
              )}

              {/* Audit Trail Export */}
              <AuditTrailExport
                ticketId={ticketId}
                ticketNumber={ticket.ticket_number || ticketId.substring(0, 8)}
                variant="button"
                className="justify-center opacity-60 hover:opacity-100 transition-opacity"
              />

              {isBillable && (
                <FieldFinalizeCard
                  ticketId={ticketId}
                  hasContract={!!(ticket as any)?.contract_id}
                  defaultHours={Number((summaryData as any)?.actualHours ?? 1)}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer — hidden for summary step (has its own confirm button) */}
        {currentStep !== "summary" && (
          <div className="px-4 sm:px-5 py-3 border-t bg-muted/10 flex items-center justify-between shrink-0">
            <Button variant="ghost" size="sm" onClick={currentIndex > 0 ? goBack : () => handleOpenChange(false)}>
              {currentIndex > 0 ? (
                <>
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Indietro
                </>
              ) : "Annulla"}
            </Button>

            {currentStep === "confirm" ? (
              <Button
                onClick={handleFinalConfirm}
                disabled={
                  isLoading ||
                  isConfirming ||
                  !summaryCompleted ||
                  (isBillable && !otpSignatureDone) ||
                  (isOnline && pendingCount > 0)
                }
                className="min-w-[160px]"
                size="sm"
              >
                {isLoading || isConfirming ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Send className="h-4 w-4 mr-1.5" />
                )}
                Chiudi Intervento
              </Button>
            ) : (
              <Button onClick={goNext} size="sm">
                Avanti
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SignatureCard({
  icon,
  title,
  subtitle,
  done,
  onAction,
  actionLabel,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  done: boolean;
  onAction: () => void;
  actionLabel: string;
  disabled?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between rounded-xl border p-3 transition-colors ${
      done
        ? 'border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/10'
        : 'border-border bg-background'
    }`}>
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${done ? 'bg-green-100 dark:bg-green-900/30' : 'bg-primary/10'}`}>
          <span className={done ? 'text-green-600' : 'text-primary'}>{icon}</span>
        </div>
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-[11px] text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {done ? (
        <Badge variant="outline" className="border-green-200 text-green-600 text-[10px] dark:border-green-800 dark:text-green-400">
          ✓ Fatto
        </Badge>
      ) : (
        <Button size="sm" className="h-8 text-xs" onClick={onAction} disabled={disabled}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

function CheckItem({
  done,
  skipped,
  label,
  detail,
}: {
  done: boolean;
  skipped?: boolean;
  label: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 bg-muted/20">
      <div className={`shrink-0 ${done ? 'text-green-600' : skipped ? 'text-amber-500' : 'text-muted-foreground/40'}`}>
        {done ? <CheckCircle className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
      </div>
      {detail && (
        <span className={`text-xs shrink-0 ${done ? 'text-green-600 font-medium' : 'text-muted-foreground'}`}>
          {detail}
        </span>
      )}
    </div>
  );
}
