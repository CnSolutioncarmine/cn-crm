import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChevronLeft, ChevronRight, CheckCircle, Wrench, RefreshCcw,
  HelpCircle, User, Calendar, AlertCircle, TrendingUp, Shield,
  Mail, Clock, Loader2, FileCheck, Download, Euro, Package, Navigation,
  FileText, MapPin, Phone, Building2, Printer, Info, QrCode
} from "lucide-react";
import { PrinterQrAssignCard } from "@/components/tecnico/PrinterQrAssignCard";
import { useCurrentPrinterQrForMachine } from "@/hooks/usePrinterQrAssignment";
import { useTicketClosure, useCreateTicketClosure, TicketClosure } from "@/hooks/useTicketContext";
import { useTicketMaterials, useTicketLabor } from "@/hooks/useTicketContext";
import { useCloseTicketOTP } from "@/hooks/useCloseTicketOTP";
import { useRouteDistance } from "@/hooks/useRouteDistance";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface RTCloseTicketWizardProps {
  ticketId: string;
  companyId: string;
  machineId?: string;
  clientId?: string | null;
  clientLocationId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClose?: () => void;
}

const resolutionTypes = [
  { value: 'fixed', label: 'Riparato', icon: Wrench, color: 'text-green-600' },
  { value: 'replaced_part', label: 'Sostituita parte', icon: RefreshCcw, color: 'text-blue-600' },
  { value: 'replaced_machine', label: 'Sostituita macchina', icon: RefreshCcw, color: 'text-purple-600' },
  { value: 'installation', label: 'Installazione', icon: Package, color: 'text-teal-600' },
  { value: 'not_reproducible', label: 'Non riproducibile', icon: HelpCircle, color: 'text-yellow-600' },
  { value: 'user_error', label: 'Errore utente', icon: User, color: 'text-orange-600' },
  { value: 'deferred', label: 'Rimandato', icon: Calendar, color: 'text-gray-600' },
  { value: 'external', label: 'Intervento esterno', icon: AlertCircle, color: 'text-red-600' }
];

type WizardStep = 'intervention' | 'counters' | 'qr_label' | 'otp' | 'confirm';

const steps: { id: WizardStep; label: string; icon: React.ElementType }[] = [
  { id: 'intervention', label: 'Intervento', icon: Wrench },
  { id: 'counters', label: 'Contatori', icon: TrendingUp },
  { id: 'qr_label', label: 'QR', icon: QrCode },
  { id: 'otp', label: 'Verifica OTP', icon: Shield },
  { id: 'confirm', label: 'Conferma', icon: CheckCircle },
];

export function RTCloseTicketWizard({
  ticketId, companyId, machineId, clientId, clientLocationId, open, onOpenChange, onClose
}: RTCloseTicketWizardProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('intervention');
  const { data: existingClosure } = useTicketClosure(ticketId);
  const { data: materials = [] } = useTicketMaterials(ticketId);
  const { data: laborEntries = [] } = useTicketLabor(ticketId);
  const createClosure = useCreateTicketClosure();
  const closeOtp = useCloseTicketOTP();

  const [otpValue, setOtpValue] = useState("");
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [ticketInfo, setTicketInfo] = useState<any>(null);
  const [clientInfo, setClientInfo] = useState<any>(null);
  const [machineInfo, setMachineInfo] = useState<any>(null);
  const [contractsForMachine, setContractsForMachine] = useState<any[]>([]);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [adminOverrideEnabled, setAdminOverrideEnabled] = useState(false);
  const [adminOverrideReason, setAdminOverrideReason] = useState("");

  const isOnSite = ticketInfo?.intervention_type === 'on_site';

  const routeDistance = useRouteDistance({
    clientId: clientId || ticketInfo?.client_id,
    machineId: ticketInfo?.machine_id || machineId,
    clientLocationId: ticketInfo?.client_location_id || clientLocationId,
    enabled: open && isOnSite,
  });
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");

  const [formData, setFormData] = useState({
    resolution_type: 'fixed',
    solution_applied: '',
    root_cause: '',
    preventive_action: '',
    labor_hours: '',
    travel_km: '',
    travel_time_minutes: '',
    intervention_start: '',
    intervention_end: '',
    bw_counter_before: '',
    bw_counter_after: '',
    color_counter_before: '',
    color_counter_after: '',
    customer_trained: false,
    follow_up_required: false,
    follow_up_date: '',
    satisfaction_confirmed: null as boolean | null,
    contract_impact: '',
  });

  // Auto-calculate labor hours from start/end datetime
  useEffect(() => {
    if (formData.intervention_start && formData.intervention_end) {
      const start = new Date(formData.intervention_start);
      const end = new Date(formData.intervention_end);
      if (end > start) {
        const diffMs = end.getTime() - start.getTime();
        const diffHours = Math.round((diffMs / (1000 * 60 * 60)) * 2) / 2;
        setFormData(prev => ({ ...prev, labor_hours: diffHours.toString() }));
      }
    }
  }, [formData.intervention_start, formData.intervention_end]);

  // Auto-fill travel km and time from Mapbox
  const routeAutoFilled = !!(routeDistance.distanceKm != null && !routeDistance.isLoading && !routeDistance.error);
  useEffect(() => {
    if (!isOnSite) return;
    if (routeDistance.distanceKm != null && routeDistance.durationMinutes != null && !routeDistance.isLoading) {
      setFormData(prev => ({
        ...prev,
        travel_km: routeDistance.distanceKm!.toFixed(1),
        travel_time_minutes: Math.round(routeDistance.durationMinutes!).toString(),
      }));
    }
  }, [routeDistance.distanceKm, routeDistance.durationMinutes, routeDistance.isLoading]);

  // Fetch ticket info + contracts + client + machine
  useEffect(() => {
    if (!open) return;
    const fetchTicketInfo = async () => {
      const { data: ticket } = await supabase
        .from("tickets")
        .select("billable, client_id, client_location_id, status, closed_at, labor_hours, travel_km, travel_time_minutes, intervention_type, close_otp_verified_at, intervention_notes, suggested_cause, suggested_solution, subject, notes, contract_id, machine_id, ticket_number")
        .eq("id", ticketId)
        .single();
      if (ticket) {
        setTicketInfo(ticket);
        setSelectedContractId(ticket.contract_id || null);
        setFormData(prev => ({
          ...prev,
          labor_hours: ticket.labor_hours?.toString() || '',
          travel_km: ticket.travel_km?.toString() || '',
          travel_time_minutes: ticket.travel_time_minutes?.toString() || '',
          solution_applied: ticket.suggested_solution || ticket.intervention_notes || prev.solution_applied,
          root_cause: ticket.suggested_cause || prev.root_cause,
        }));

        // Fetch client info
        if (ticket.client_id) {
          const { data: client } = await supabase
            .from("clients")
            .select("admin_contact_email, admin_contact_name, company_name, phone")
            .eq("id", ticket.client_id)
            .single();
          setAdminEmail(client?.admin_contact_email || null);
          setAdminName(client?.admin_contact_name || null);
          setClientInfo(client);
        }

        // Fetch machine info
        const resolvedMachineId = ticket.machine_id || machineId;
        if (resolvedMachineId) {
          const { data: machine } = await supabase
            .from("machines")
            .select("brand, model, serial_number")
            .eq("id", resolvedMachineId)
            .single();
          setMachineInfo(machine);
        }

        // Fetch contracts
        const resolvedClientId = ticket.client_id || clientId;
        if (resolvedClientId) {
          const { data: clientContracts } = await supabase
            .from("contracts")
            .select("id, contract_number, contract_type, status, start_date, end_date, carnet_hours, carnet_hours_remaining, machine_id")
            .eq("client_id", resolvedClientId)
            .in("status", ["attivo"])
            .order("created_at", { ascending: false });

          let machineContractIds: string[] = [];
          if (resolvedMachineId) {
            const { data: cmData } = await supabase
              .from("contract_machines")
              .select("contract_id")
              .eq("machine_id", resolvedMachineId)
              .is("end_date", null);
            machineContractIds = (cmData || []).map(cm => cm.contract_id);
          }

          const allContracts = clientContracts || [];
          const enriched = allContracts.map(c => ({
            ...c,
            isLinkedToMachine: c.machine_id === resolvedMachineId || machineContractIds.includes(c.id),
          }));
          enriched.sort((a, b) => (b.isLinkedToMachine ? 1 : 0) - (a.isLinkedToMachine ? 1 : 0));
          setContractsForMachine(enriched);

          if (!ticket.contract_id) {
            const linked = enriched.filter(c => c.isLinkedToMachine);
            if (linked.length === 1) setSelectedContractId(linked[0].id);
          }
        }
      }
    };
    fetchTicketInfo();
  }, [ticketId, open, clientId, machineId]);

  // Pre-fill from intervention sessions (notes + auto-calc labor hours)
  useEffect(() => {
    if (!open || !ticketInfo) return;
    const fetchSessions = async () => {
      const { data: sessions } = await supabase
        .from("intervention_sessions")
        .select("notes, actual_distance_km, travel_duration_minutes, started_at, ended_at, status")
        .eq("ticket_id", ticketId)
        .in("status", ["completed", "in_progress"])
        .order("started_at", { ascending: false });
      if (sessions?.length) {
        const notes = sessions.map(s => s.notes).filter(Boolean).join("\n");
        if (notes && !formData.solution_applied) {
          setFormData(prev => ({ ...prev, solution_applied: prev.solution_applied || notes }));
        }
        // Auto-fill start/end from first and last session
        const completedSessions = sessions.filter(s => s.started_at && s.ended_at);
        if (completedSessions.length > 0 && !formData.intervention_start && !formData.intervention_end) {
          const allStarts = completedSessions.map(s => new Date(s.started_at!).getTime());
          const allEnds = completedSessions.map(s => new Date(s.ended_at!).getTime());
          const earliest = new Date(Math.min(...allStarts));
          const latest = new Date(Math.max(...allEnds));
          // Format for datetime-local input
          const fmt = (d: Date) => {
            const pad = (n: number) => n.toString().padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
          };
          setFormData(prev => ({
            ...prev,
            intervention_start: prev.intervention_start || fmt(earliest),
            intervention_end: prev.intervention_end || fmt(latest),
          }));
        }
      }
    };
    fetchSessions();
  }, [ticketInfo, open]);

  // OTP countdown
  useEffect(() => {
    if (!closeOtp.otpExpiresAt) { setOtpCountdown(0); return; }
    const tick = () => {
      const remaining = Math.max(0, Math.floor((closeOtp.otpExpiresAt!.getTime() - Date.now()) / 1000));
      setOtpCountdown(remaining);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [closeOtp.otpExpiresAt]);

  // Reset when dialog opens
  useEffect(() => {
    if (open) {
      setCurrentStep('intervention');
      setOtpValue("");
      closeOtp.reset();
    }
  }, [open]);

  const currentStepIndex = steps.findIndex(s => s.id === currentStep);
  const otpAlreadyVerified = ticketInfo?.close_otp_verified_at;
  const isBillable = ticketInfo?.billable;
  const effectiveMachineId = ticketInfo?.machine_id || machineId || null;
  const { data: existingMachineQr } = useCurrentPrinterQrForMachine(effectiveMachineId);
  const isInstallationTicket = ((ticketInfo?.ticket_type || "") + " " + (formData.resolution_type || "")).toLowerCase().includes("install");
  const skipCountersForType = ['formazione', 'altro', 'ritiro'].includes(ticketInfo?.ticket_type || '');
  const visibleSteps = steps.filter(s => {
    if (s.id === 'otp' && (!isBillable || adminOverrideEnabled)) return false;
    if (s.id === 'qr_label' && !effectiveMachineId) return false;
    if (s.id === 'counters' && (!effectiveMachineId || skipCountersForType)) return false;
    return true;
  });

  const totalMaterialsCost = materials.reduce((sum, m) => sum + (m.total_cost || 0), 0);
  const totalLaborCost = laborEntries.reduce((sum, l) => sum + (l.total_cost || 0), 0);
  const travelCost = laborEntries.filter(l => l.labor_type === 'travel').reduce((sum, l) => sum + (l.total_cost || 0), 0);
  const totalCost = totalMaterialsCost + totalLaborCost;

  const canProceedFromIntervention = () => {
    if (!formData.resolution_type) return false;
    // installation and deferred non richiedono soluzione obbligatoria
    if (['installation', 'deferred'].includes(formData.resolution_type)) return true;
    return !!formData.solution_applied.trim();
  };
  const canProceedFromCounters = () => true;

  const canSubmit = () => {
    if (isBillable && !adminOverrideEnabled && !otpAlreadyVerified && !closeOtp.otpVerified) return false;
    if (adminOverrideEnabled && adminOverrideReason.trim().length < 10) return false;
    return canProceedFromIntervention();
  };

  const handleSubmit = async () => {
    try {
      const ticketFieldsUpdate: any = {
        labor_hours: formData.labor_hours ? parseFloat(formData.labor_hours) : null,
        travel_km: isOnSite && formData.travel_km ? parseFloat(formData.travel_km) : null,
        travel_time_minutes: isOnSite && formData.travel_time_minutes ? parseInt(formData.travel_time_minutes) : null,
      };
      if (selectedContractId) ticketFieldsUpdate.contract_id = selectedContractId;
      await supabase.from("tickets").update(ticketFieldsUpdate).eq("id", ticketId);

      await createClosure.mutateAsync({
        ticket_id: ticketId,
        company_id: companyId,
        resolution_type: formData.resolution_type as TicketClosure['resolution_type'],
        root_cause: formData.root_cause || null,
        solution_applied: formData.solution_applied || null,
        preventive_action: formData.preventive_action || null,
        customer_trained: formData.customer_trained,
        follow_up_required: formData.follow_up_required,
        follow_up_date: formData.follow_up_date || null,
        satisfaction_confirmed: formData.satisfaction_confirmed,
        bw_counter_before: formData.bw_counter_before ? parseInt(formData.bw_counter_before) : null,
        bw_counter_after: formData.bw_counter_after ? parseInt(formData.bw_counter_after) : null,
        color_counter_before: formData.color_counter_before ? parseInt(formData.color_counter_before) : null,
        color_counter_after: formData.color_counter_after ? parseInt(formData.color_counter_after) : null,
        total_labor_cost: totalLaborCost,
        total_materials_cost: totalMaterialsCost,
        total_travel_cost: travelCost,
        total_cost: totalCost,
        contract_impact: formData.contract_impact || null
      });

      const closureSessionId = crypto.randomUUID();
      const resLabel = resolutionTypes.find(r => r.value === formData.resolution_type)?.label || formData.resolution_type;
      const interventionLabel = ticketInfo?.intervention_type === 'on_site' ? 'On-site' : ticketInfo?.intervention_type === 'remote' ? 'Da remoto' : ticketInfo?.intervention_type === 'laboratory' ? 'Laboratorio' : (ticketInfo?.intervention_type || '');
      const laborH = formData.labor_hours ? `${formData.labor_hours}h` : '';
      const closedDate = format(new Date(), 'dd/MM/yyyy');
      const closureNotes = [
        formData.solution_applied || `Intervento chiuso - ${resLabel}`,
        interventionLabel ? `Tipo: ${interventionLabel}` : '',
        laborH ? `Durata intervento: ${laborH}` : '',
        `Data: ${closedDate}`,
        adminOverrideEnabled ? `\n[CHIUSURA AMMINISTRATIVA] Motivazione: ${adminOverrideReason.trim()}` : '',
      ].filter(Boolean).join('\n');

      const { error: rpcError } = await supabase.rpc("close_log_with_otp", {
        p_log_id: ticketId,
        p_closure_method: adminOverrideEnabled ? "override_admin" : "otp",
        p_closure_reason_code: formData.resolution_type,
        p_closure_notes: closureNotes,
        p_closure_session_id: closureSessionId,
      } as any);

      if (rpcError) throw rpcError;

      toast.success("Ticket chiuso con successo!");
      onOpenChange(false);
      onClose?.();
    } catch {
      toast.error("Errore nella chiusura del ticket");
    }
  };

  const handleDownloadRapportino = async () => {
    try {
      const { downloadBlankRapportino } = await import('@/lib/blankRapportinoGenerator');
      await downloadBlankRapportino(ticketId);
      toast.success('Rapportino scaricato');
    } catch {
      toast.error('Errore nel download del rapportino');
    }
  };

  const goNext = () => {
    const nextIndex = currentStepIndex + 1;
    let target = steps[nextIndex];
    // skip non-visible steps
    while (target && !visibleSteps.some(v => v.id === target.id)) {
      target = steps[steps.findIndex(s => s.id === target.id) + 1];
    }
    if (target) {
      setCurrentStep(target.id);
    } else if (nextIndex < steps.length) {
      setCurrentStep(steps[nextIndex].id);
    }
  };

  const goPrev = () => {
    const prevIndex = currentStepIndex - 1;
    let target = steps[prevIndex];
    while (target && !visibleSteps.some(v => v.id === target.id)) {
      target = steps[steps.findIndex(s => s.id === target.id) - 1];
    }
    if (target) {
      setCurrentStep(target.id);
    } else if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex].id);
    }
  };

  const interventionTypeLabel = ticketInfo?.intervention_type === 'on_site' ? 'On-site' : ticketInfo?.intervention_type === 'remote' ? 'Da Remoto' : ticketInfo?.intervention_type === 'laboratory' ? 'Laboratorio' : ticketInfo?.intervention_type || '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[96vw] max-h-[92vh] p-0 gap-0 flex flex-col overflow-clip">
        {/* Header with ticket context */}
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b px-5 py-4">
          <DialogHeader className="space-y-1">
            <DialogTitle className="flex items-center gap-2.5 text-lg">
              <div className="h-9 w-9 rounded-lg bg-primary/15 flex items-center justify-center">
                <FileCheck className="h-5 w-5 text-primary" />
              </div>
              Chiusura Ticket Guidata
            </DialogTitle>
          </DialogHeader>

          {/* Ticket context bar */}
          {ticketInfo && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
              {ticketInfo.ticket_number && (
                <span className="font-mono font-semibold text-foreground bg-muted px-2 py-0.5 rounded">
                  {ticketInfo.ticket_number}
                </span>
              )}
              {clientInfo?.company_name && (
                <span className="flex items-center gap-1">
                  <Building2 className="h-3 w-3" />
                  {clientInfo.company_name}
                </span>
              )}
              {machineInfo && (
                <span className="flex items-center gap-1">
                  <Printer className="h-3 w-3" />
                  {machineInfo.brand} {machineInfo.model}
                </span>
              )}
              {interventionTypeLabel && (
                <Badge variant="outline" className="text-[10px] h-5 font-normal">
                  {interventionTypeLabel}
                </Badge>
              )}
              {isBillable !== undefined && (
                <Badge
                  variant={isBillable ? "default" : "secondary"}
                  className={cn("text-[10px] h-5", isBillable ? "bg-amber-500/80 hover:bg-amber-500/90" : "")}
                >
                  {isBillable ? "A pagamento" : "In contratto"}
                </Badge>
              )}
            </div>
          )}
        </div>

        {/* Step Indicator - improved */}
        <div className="px-5 py-3 border-b bg-muted/30">
          <div className="flex items-center">
            {visibleSteps.map((step, index) => {
              const realIndex = steps.findIndex(s => s.id === step.id);
              const isCompleted = realIndex < currentStepIndex;
              const isCurrent = step.id === currentStep;
              const Icon = step.icon;

              return (
                <div key={step.id} className="flex items-center flex-1">
                  <button
                    onClick={() => {
                      if (realIndex <= currentStepIndex) setCurrentStep(step.id);
                    }}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-lg transition-all w-full",
                      isCurrent && "bg-primary/10 shadow-sm",
                      !isCurrent && realIndex <= currentStepIndex && "hover:bg-muted cursor-pointer",
                    )}
                    disabled={realIndex > currentStepIndex}
                  >
                    <div className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all",
                      isCompleted && "bg-green-500 text-white shadow-sm",
                      isCurrent && "bg-primary text-primary-foreground shadow-md",
                      !isCompleted && !isCurrent && "bg-muted-foreground/15 text-muted-foreground"
                    )}>
                      {isCompleted ? <CheckCircle className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <span className={cn(
                      "text-xs font-medium hidden sm:inline",
                      isCurrent && "text-primary",
                      isCompleted && "text-green-600 dark:text-green-400",
                      !isCurrent && !isCompleted && "text-muted-foreground"
                    )}>
                      {step.label}
                    </span>
                  </button>
                  {index < visibleSteps.length - 1 && (
                    <div className={cn(
                      "h-0.5 w-6 mx-1 shrink-0 rounded-full transition-colors",
                      isCompleted ? "bg-green-500" : "bg-muted-foreground/20"
                    )} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Content - scrollable */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="p-5 space-y-5">
            {/* STEP 1: Intervention */}
            {currentStep === 'intervention' && (
              <>
                <div className="space-y-3">
                  <Label className="font-semibold text-sm">Tipo di Risoluzione *</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {resolutionTypes.map(type => {
                      const Icon = type.icon;
                      const isSelected = formData.resolution_type === type.value;
                      return (
                        <button
                          key={type.value}
                          onClick={() => setFormData({ ...formData, resolution_type: type.value })}
                          className={cn(
                            "flex items-center gap-2.5 p-3 rounded-xl border-2 text-sm transition-all text-left",
                            isSelected
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-transparent bg-muted/50 hover:bg-muted hover:border-muted-foreground/20"
                          )}
                        >
                          <div className={cn(
                            "h-8 w-8 rounded-lg flex items-center justify-center shrink-0",
                            isSelected ? "bg-primary/15" : "bg-background"
                          )}>
                            <Icon className={cn("h-4 w-4", isSelected ? "text-primary" : type.color)} />
                          </div>
                          <span className={cn("font-medium", isSelected && "text-primary")}>{type.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="font-semibold text-sm">Soluzione Applicata *</Label>
                  <Textarea
                    value={formData.solution_applied}
                    onChange={(e) => setFormData({ ...formData, solution_applied: e.target.value })}
                    placeholder="Descrivere cosa è stato fatto..."
                    rows={5}
                    className="resize-y min-h-[120px]"
                  />
                </div>

                {formData.resolution_type !== 'installation' && (
                  <div className="space-y-2">
                    <Label className="text-sm">Causa (opzionale)</Label>
                    <Textarea
                      value={formData.root_cause}
                      onChange={(e) => setFormData({ ...formData, root_cause: e.target.value })}
                      placeholder="Causa del problema..."
                      rows={4}
                      className="resize-y min-h-[100px]"
                    />
                  </div>
                )}

                <Separator />

                {/* Time & Travel section */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
                      <Clock className="h-4 w-4 text-primary" />
                    </div>
                    <Label className="font-semibold text-sm">{isOnSite ? 'Tempi & Viaggio' : 'Tempi Intervento'}</Label>
                  </div>

                  <div className={cn("grid gap-3", isOnSite ? "grid-cols-2" : "grid-cols-2")}>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground font-medium">Inizio Intervento *</Label>
                      <Input
                        type="datetime-local"
                        value={formData.intervention_start}
                        onChange={(e) => setFormData({ ...formData, intervention_start: e.target.value })}
                        className="h-9 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground font-medium">Fine Intervento *</Label>
                      <Input
                        type="datetime-local"
                        value={formData.intervention_end}
                        onChange={(e) => setFormData({ ...formData, intervention_end: e.target.value })}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>

                  <div className={cn("grid gap-3", isOnSite ? "grid-cols-3" : "grid-cols-1 max-w-[200px]")}>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground font-medium">Ore Lavoro *</Label>
                      <Input
                        type="number"
                        step="0.5"
                        value={formData.labor_hours}
                        onChange={(e) => setFormData({ ...formData, labor_hours: e.target.value })}
                        placeholder="0"
                        className={cn("h-9 text-sm", formData.intervention_start && formData.intervention_end && "bg-muted/50")}
                        readOnly={!!(formData.intervention_start && formData.intervention_end)}
                      />
                      {formData.intervention_start && formData.intervention_end && formData.labor_hours && (
                        <p className="text-[10px] text-green-600 dark:text-green-400 flex items-center gap-0.5">
                          <CheckCircle className="h-2.5 w-2.5" /> Calcolato automaticamente
                        </p>
                      )}
                    </div>
                    {isOnSite && (
                      <>
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                            <Navigation className="h-3 w-3" /> Km Viaggio
                          </Label>
                          <Input
                            type="number"
                            value={formData.travel_km}
                            onChange={(e) => setFormData({ ...formData, travel_km: e.target.value })}
                            placeholder="0"
                            className={cn("h-9 text-sm", routeAutoFilled && "bg-muted/50")}
                          />
                          {routeAutoFilled && formData.travel_km && (
                            <p className="text-[10px] text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                              <MapPin className="h-2.5 w-2.5" /> {routeDistance.isRealRoute ? "Via Mapbox (sede MIF)" : "Stimato (sede MIF)"}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Tempo Viaggio
                          </Label>
                          <div className="h-9 text-sm font-semibold bg-muted/50 rounded-md px-3 flex items-center border border-input">
                            {formData.travel_time_minutes
                              ? (() => {
                                  const mins = parseInt(formData.travel_time_minutes);
                                  if (mins < 60) return `${mins} min`;
                                  const h = Math.floor(mins / 60);
                                  const m = mins % 60;
                                  return m > 0 ? `${h}h ${m}min` : `${h}h`;
                                })()
                              : '—'}
                          </div>
                          {routeAutoFilled && formData.travel_time_minutes && (
                            <p className="text-[10px] text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                              <MapPin className="h-2.5 w-2.5" /> {routeDistance.isRealRoute ? "Via Mapbox (sede MIF)" : "Stimato (sede MIF)"}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Contract selector */}
                {contractsForMachine.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
                          <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <Label className="font-semibold text-sm">Contratto di Riferimento</Label>
                      </div>
                      {contractsForMachine.length === 1 ? (
                        <Card className={cn(
                          "border-2 transition-all",
                          selectedContractId === contractsForMachine[0].id
                            ? "border-green-500/50 bg-green-500/5"
                            : "border-muted"
                        )}>
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm">{contractsForMachine[0].contract_number}</span>
                                <Badge variant="secondary" className="text-[10px]">
                                  {contractsForMachine[0].contract_type === 'carnet_ore' ? 'Carnet Ore' :
                                   contractsForMachine[0].contract_type === 'noleggio_finanziato' ? 'Noleggio Fin.' :
                                   contractsForMachine[0].contract_type === 'full_service' ? 'Full Service' :
                                   contractsForMachine[0].contract_type}
                                </Badge>
                              </div>
                              <Badge className="bg-green-600 text-[10px]">ATTIVO</Badge>
                            </div>
                            {contractsForMachine[0].contract_type === 'carnet_ore' && (
                              <div className="mt-2 flex items-center gap-2 text-xs">
                                <Clock className="h-3 w-3 text-primary" />
                                <span>Ore rimanenti: <strong className="text-primary">{contractsForMachine[0].carnet_hours_remaining ?? 0}h</strong></span>
                                <span className="text-muted-foreground">/ {contractsForMachine[0].carnet_hours ?? 0}h</span>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-muted-foreground">
                            Il cliente ha più contratti attivi. Seleziona quello da associare:
                          </p>
                          {contractsForMachine.map(contract => {
                            const isSelected = selectedContractId === contract.id;
                            return (
                              <Card
                                key={contract.id}
                                className={cn(
                                  "cursor-pointer transition-all border-2",
                                  isSelected
                                    ? "border-green-500/50 bg-green-500/5 ring-1 ring-green-500"
                                    : "border-muted hover:border-primary/30"
                                )}
                                onClick={() => setSelectedContractId(contract.id)}
                              >
                                <CardContent className="p-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      {isSelected && <CheckCircle className="h-4 w-4 text-green-600" />}
                                      <span className="font-medium text-sm">{contract.contract_number}</span>
                                      <Badge variant="secondary" className="text-[10px]">
                                        {contract.contract_type === 'carnet_ore' ? 'Carnet Ore' :
                                         contract.contract_type === 'noleggio_finanziato' ? 'Noleggio Fin.' :
                                         contract.contract_type === 'full_service' ? 'Full Service' :
                                         contract.contract_type}
                                      </Badge>
                                      {contract.isLinkedToMachine && (
                                        <Badge variant="outline" className="text-[10px]">MIF</Badge>
                                      )}
                                    </div>
                                  </div>
                                  {contract.contract_type === 'carnet_ore' && (
                                    <div className="mt-2 flex items-center gap-2 text-xs">
                                      <Clock className="h-3 w-3 text-primary" />
                                      <span>Ore rimanenti: <strong className="text-primary">{contract.carnet_hours_remaining ?? 0}h</strong></span>
                                      <span className="text-muted-foreground">/ {contract.carnet_hours ?? 0}h</span>
                                    </div>
                                  )}
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </>
            )}

            {/* STEP 2: Counters */}
            {currentStep === 'counters' && (
              <>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <Label className="font-semibold text-sm">Letture Contatori</Label>
                      <p className="text-[11px] text-muted-foreground">
                        Inserisci le letture prima e dopo l'intervento
                      </p>
                    </div>
                  </div>

                  {/* B/W Counters */}
                  <Card className="border-muted">
                    <CardContent className="p-3 space-y-2">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Bianco/Nero</Label>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Prima</Label>
                          <Input
                            type="number"
                            value={formData.bw_counter_before}
                            onChange={(e) => setFormData({ ...formData, bw_counter_before: e.target.value })}
                            placeholder="Es. 45000"
                            className="h-9 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Dopo</Label>
                          <Input
                            type="number"
                            value={formData.bw_counter_after}
                            onChange={(e) => setFormData({ ...formData, bw_counter_after: e.target.value })}
                            placeholder="Es. 45010"
                            className="h-9 text-sm"
                          />
                        </div>
                      </div>
                      {formData.bw_counter_before && formData.bw_counter_after && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1 pt-1">
                          <TrendingUp className="h-3 w-3" />
                          Delta: <strong>{parseInt(formData.bw_counter_after) - parseInt(formData.bw_counter_before)}</strong> copie
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Color Counters */}
                  <Card className="border-muted">
                    <CardContent className="p-3 space-y-2">
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Colore</Label>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Prima</Label>
                          <Input
                            type="number"
                            value={formData.color_counter_before}
                            onChange={(e) => setFormData({ ...formData, color_counter_before: e.target.value })}
                            placeholder="Es. 12000"
                            className="h-9 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Dopo</Label>
                          <Input
                            type="number"
                            value={formData.color_counter_after}
                            onChange={(e) => setFormData({ ...formData, color_counter_after: e.target.value })}
                            placeholder="Es. 12005"
                            className="h-9 text-sm"
                          />
                        </div>
                      </div>
                      {formData.color_counter_before && formData.color_counter_after && (
                        <div className="text-xs text-muted-foreground flex items-center gap-1 pt-1">
                          <TrendingUp className="h-3 w-3" />
                          Delta: <strong>{parseInt(formData.color_counter_after) - parseInt(formData.color_counter_before)}</strong> copie
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                <Separator />

                {/* Optional extras */}
                <div className="space-y-3">
                  <Label className="text-sm font-semibold">Opzioni aggiuntive</Label>
                  <Card className="border-muted">
                    <CardContent className="p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Cliente formato</Label>
                        <Switch
                          checked={formData.customer_trained}
                          onCheckedChange={(checked) => setFormData({ ...formData, customer_trained: checked })}
                        />
                      </div>
                      <Separator />
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Richiede follow-up</Label>
                        <Switch
                          checked={formData.follow_up_required}
                          onCheckedChange={(checked) => setFormData({ ...formData, follow_up_required: checked })}
                        />
                      </div>
                      {formData.follow_up_required && (
                        <div className="space-y-1 pl-1">
                          <Label className="text-xs text-muted-foreground">Data follow-up</Label>
                          <Input
                            type="date"
                            value={formData.follow_up_date}
                            onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
                            className="h-9 text-sm"
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {/* STEP QR LABEL (optional - backoffice) */}
            {currentStep === 'qr_label' && effectiveMachineId && (
              <div className="space-y-4">
                <div className="text-center space-y-1 pb-1">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                    <QrCode className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold text-base">Etichetta QR Stampante</h3>
                  <p className="text-xs text-muted-foreground">
                    {isInstallationTicket
                      ? "Consigliato per installazioni: associa il QR fisico alla macchina"
                      : "Opzionale: associa o sostituisci l'etichetta QR della macchina"}
                  </p>
                </div>
                {isInstallationTicket && !existingMachineQr && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Per i ticket di installazione è consigliato associare l'etichetta QR.</span>
                  </div>
                )}
                <PrinterQrAssignCard
                  machineId={effectiveMachineId}
                  ticketId={ticketId}
                  required={false}
                />
                <button
                  className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
                  onClick={() => goNext()}
                >
                  Salta questo passaggio →
                </button>
              </div>
            )}

            {/* STEP 3: OTP */}
            {currentStep === 'otp' && (
              <>
                {otpAlreadyVerified ? (
                  <div className="flex flex-col items-center gap-3 py-8">
                    <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
                      <Shield className="h-8 w-8 text-green-600 dark:text-green-400" />
                    </div>
                    <p className="font-semibold text-green-700 dark:text-green-300">OTP già verificato</p>
                    <p className="text-xs text-muted-foreground">
                      Verificato il {format(new Date(otpAlreadyVerified), 'dd/MM/yyyy HH:mm')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="text-center space-y-2">
                      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                        <Shield className="h-8 w-8 text-primary" />
                      </div>
                      <h3 className="font-semibold text-base">Verifica OTP Obbligatoria</h3>
                      <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                        Per chiudere un ticket a pagamento serve il codice OTP dall'amministratore del cliente.
                      </p>
                    </div>

                    {adminEmail ? (
                      <Card className="border-muted">
                        <CardContent className="p-3 flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                            <User className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{adminName || "Amministratore"}</p>
                            <p className="text-xs text-muted-foreground truncate">{adminEmail.replace(/(.{2})(.*)(@.*)/, '$1***$3')}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ) : !closeOtp.otpExpiresAt ? (
                      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10">
                        <CardContent className="p-3 space-y-2">
                          <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1">
                            <Info className="h-3 w-3" /> Nessun contatto admin configurato
                          </p>
                          <Input placeholder="Nome" value={newAdminName} onChange={e => setNewAdminName(e.target.value)} className="h-8 text-sm" />
                          <Input type="email" placeholder="email@azienda.it" value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value)} className="h-8 text-sm" />
                        </CardContent>
                      </Card>
                    ) : null}

                    {!closeOtp.otpExpiresAt && !closeOtp.otpVerified && (
                      <div className="flex justify-center">
                        <Button onClick={() => {
                          if (adminEmail) closeOtp.sendOTP.mutate({ ticketId });
                          else if (newAdminEmail.includes("@")) closeOtp.sendOTP.mutate({ ticketId, adminEmail: newAdminEmail, adminName: newAdminName });
                        }} disabled={closeOtp.sendOTP.isPending || (!adminEmail && !newAdminEmail.includes("@"))}
                        size="lg"
                        >
                          {closeOtp.sendOTP.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Mail className="h-4 w-4 mr-2" />}
                          Invia Codice OTP
                        </Button>
                      </div>
                    )}

                    {closeOtp.otpExpiresAt && !closeOtp.otpVerified && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between px-2">
                          <Label className="text-sm font-medium">Inserisci il codice</Label>
                          {otpCountdown > 0 && (
                            <Badge variant="outline" className="text-xs font-mono">
                              <Clock className="h-3 w-3 mr-1" />
                              {Math.floor(otpCountdown / 60)}:{(otpCountdown % 60).toString().padStart(2, '0')}
                            </Badge>
                          )}
                        </div>
                        <div className="flex justify-center">
                          <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue}>
                            <InputOTPGroup>
                              <InputOTPSlot index={0} /><InputOTPSlot index={1} /><InputOTPSlot index={2} />
                              <InputOTPSlot index={3} /><InputOTPSlot index={4} /><InputOTPSlot index={5} />
                            </InputOTPGroup>
                          </InputOTP>
                        </div>
                        <div className="flex justify-center">
                          <Button size="lg" onClick={() => closeOtp.verifyOTP.mutate({ ticketId, otpCode: otpValue })} disabled={otpValue.length !== 6 || closeOtp.verifyOTP.isPending}>
                            {closeOtp.verifyOTP.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Shield className="h-4 w-4 mr-2" />}
                            Verifica
                          </Button>
                        </div>
                      </div>
                    )}

                    {closeOtp.otpVerified && (
                      <div className="flex flex-col items-center gap-2 py-6">
                        <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
                          <CheckCircle className="h-7 w-7 text-green-600 dark:text-green-400" />
                        </div>
                        <p className="font-semibold text-green-600 dark:text-green-400">OTP verificato!</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* STEP 4: Confirm */}
            {currentStep === 'confirm' && (
              <div className="space-y-4">
                <div className="text-center space-y-2 pb-2">
                  <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center mx-auto">
                    <CheckCircle className="h-7 w-7 text-green-600 dark:text-green-400" />
                  </div>
                  <h3 className="font-semibold text-base">Riepilogo Chiusura</h3>
                  <p className="text-xs text-muted-foreground">Verifica i dati prima di confermare</p>
                </div>

                {/* Admin override panel - solo per RT su ticket billable senza OTP */}
                {isBillable && !otpAlreadyVerified && !closeOtp.otpVerified && (
                  <Card className="border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Shield className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                          <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                              Chiusura amministrativa (skip OTP)
                            </p>
                            <p className="text-xs text-amber-700/80 dark:text-amber-300/80">
                              Solo Resp. Tecnico — bypassa la verifica OTP cliente
                            </p>
                          </div>
                        </div>
                        <Switch
                          checked={adminOverrideEnabled}
                          onCheckedChange={setAdminOverrideEnabled}
                        />
                      </div>
                      {adminOverrideEnabled && (
                        <div className="space-y-2">
                          <Label className="text-xs font-medium">Motivazione * (min 10 caratteri, tracciata in audit)</Label>
                          <Textarea
                            value={adminOverrideReason}
                            onChange={(e) => setAdminOverrideReason(e.target.value)}
                            placeholder="Es. Cliente irraggiungibile, intervento già fatturato, recupero a posteriori..."
                            rows={3}
                            className="text-sm"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              "Cliente irraggiungibile, chiusura d'ufficio.",
                              "Intervento già fatturato a parte.",
                              "Recupero a posteriori intervento cartaceo.",
                              "Cliente non disponibile a fornire OTP, autorizzato dal RT.",
                            ].map((preset) => (
                              <Button
                                key={preset}
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => setAdminOverrideReason(preset)}
                              >
                                {preset.length > 35 ? preset.slice(0, 35) + "…" : preset}
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Summary card */}
                <Card className="border-muted">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Risoluzione</span>
                      <Badge variant="secondary" className="font-medium">
                        {resolutionTypes.find(r => r.value === formData.resolution_type)?.label}
                      </Badge>
                    </div>
                    {formData.labor_hours && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" /> Ore lavoro
                        </span>
                        <span className="font-medium">{formData.labor_hours}h</span>
                      </div>
                    )}
                    {isOnSite && formData.travel_km && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground flex items-center gap-1.5">
                          <Navigation className="h-3.5 w-3.5" /> Viaggio
                        </span>
                        <span className="font-medium">
                          {formData.travel_km} km
                          {formData.travel_time_minutes && (
                            <span className="text-muted-foreground ml-1">
                              ({(() => {
                                const m = parseInt(formData.travel_time_minutes);
                                return m < 60 ? `${m}min` : `${Math.floor(m/60)}h${m%60 > 0 ? ` ${m%60}min` : ''}`;
                              })()})
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                    {formData.bw_counter_after && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Contatore B/N</span>
                        <span className="font-mono text-xs">{formData.bw_counter_before || '?'} → {formData.bw_counter_after}</span>
                      </div>
                    )}
                    {formData.color_counter_after && (
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Contatore Colore</span>
                        <span className="font-mono text-xs">{formData.color_counter_before || '?'} → {formData.color_counter_after}</span>
                      </div>
                    )}
                    {(isBillable && (otpAlreadyVerified || closeOtp.otpVerified)) && (
                      <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400 text-sm">
                        <Shield className="h-4 w-4" />
                        <span className="font-medium">OTP verificato</span>
                      </div>
                    )}
                    {adminOverrideEnabled && (
                      <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-sm">
                        <Shield className="h-4 w-4" />
                        <span className="font-medium">Chiusura amministrativa (no OTP)</span>
                      </div>
                    )}
                    {selectedContractId && (() => {
                      const contract = contractsForMachine.find(c => c.id === selectedContractId);
                      if (!contract) return null;
                      return (
                        <div className="flex justify-between items-center text-sm">
                          <span className="text-muted-foreground flex items-center gap-1.5">
                            <FileText className="h-3.5 w-3.5" /> Contratto
                          </span>
                          <span className="font-medium text-xs">
                            {contract.contract_number}
                            {contract.contract_type === 'carnet_ore' && (
                              <span className="ml-1 text-primary">({contract.carnet_hours_remaining ?? 0}h residue)</span>
                            )}
                          </span>
                        </div>
                      );
                    })()}
                  </CardContent>
                </Card>

                {/* Cost summary */}
                {totalCost > 0 && (
                  <Card className="border-muted bg-muted/30">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Euro className="h-4 w-4 text-primary" />
                        Riepilogo Costi
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-sm">
                        <span className="text-muted-foreground">Manodopera:</span>
                        <span className="text-right font-medium">€{totalLaborCost.toFixed(2)}</span>
                        <span className="text-muted-foreground">Materiali:</span>
                        <span className="text-right font-medium">€{totalMaterialsCost.toFixed(2)}</span>
                        <span className="text-muted-foreground">Trasferta:</span>
                        <span className="text-right font-medium">€{travelCost.toFixed(2)}</span>
                        <Separator className="col-span-2 my-1" />
                        <span className="font-bold">Totale:</span>
                        <span className="text-right font-bold text-primary">€{totalCost.toFixed(2)}</span>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <div className="flex gap-2 pt-2">
                  <Button variant="outline" className="flex-1" onClick={handleDownloadRapportino}>
                    <Download className="h-4 w-4 mr-2" />
                    Scarica Rapportino
                  </Button>
                  <Button
                    className="flex-1"
                    size="lg"
                    onClick={handleSubmit}
                    disabled={createClosure.isPending || !canSubmit()}
                  >
                    {createClosure.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                    Chiudi Ticket
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation footer */}
        {currentStep !== 'confirm' && (
          <div className="flex items-center justify-between p-4 border-t bg-muted/20">
            <Button variant="outline" onClick={goPrev} disabled={currentStepIndex === 0} size="sm">
              <ChevronLeft className="h-4 w-4 mr-1" />
              Indietro
            </Button>
            <div className="flex items-center gap-1.5">
              {visibleSteps.map((s, i) => (
                <div
                  key={s.id}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    s.id === currentStep ? "w-6 bg-primary" : "w-1.5",
                    steps.findIndex(st => st.id === s.id) < currentStepIndex ? "bg-green-500" : "bg-muted-foreground/20"
                  )}
                />
              ))}
            </div>
            <Button onClick={goNext} size="sm" disabled={
              (currentStep === 'intervention' && !canProceedFromIntervention()) ||
              (currentStep === 'otp' && isBillable && !otpAlreadyVerified && !closeOtp.otpVerified)
            }>
              Avanti
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
