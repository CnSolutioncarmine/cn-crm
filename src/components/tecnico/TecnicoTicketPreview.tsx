import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { InterventionLocationBadge } from "./InterventionLocationBadge";
import { TicketProgressBadge } from "./TicketProgressBadge";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Phone, Navigation, ChevronRight, Printer, MapPin, CalendarClock, CalendarCheck, Play, Loader2, Wrench, FileText, Building2, Copy, Check, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TechnicianTicket } from "@/hooks/useTechnicianTickets";
import { cn } from "@/lib/utils";
import { format, isToday, isTomorrow } from "date-fns";
import { it } from "date-fns/locale";
import { TecnicoTonerMini } from "./TecnicoTonerMini";
import { TecnicoMPSInfo } from "./TecnicoMPSInfo";
import { TecnicoContractChangeHistory } from "./TecnicoContractChangeHistory";
import { TecnicoAppointmentDialog } from "./TecnicoAppointmentDialog";
import { PaperInterventionWizard } from "./PaperInterventionWizard";
import { canRegisterPaperIntervention } from "@/hooks/useCanRegisterPaper";
import { useActiveSession, useStartIntervention } from "@/hooks/useInterventionSession";
import { getGeofenceArrival, clearGeofenceArrival } from "@/hooks/useProximityDetection";
import { RetroactiveStartDialog } from "@/components/tecnico/RetroactiveStartDialog";
import { useTechnicianGPS } from "@/contexts/TechnicianGPSContext";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { resolveTicketAddress } from "@/lib/ticketAddress";
import { useTicketContactDirectory } from "@/hooks/useTicketContactDirectory";
import { TicketContactsList } from "@/components/shared/TicketContactsList";
import { MachineAccessoriesSummary } from "@/components/machine/MachineAccessoriesSummary";
import { CopyableSerial } from "@/components/shared/CopyableSerial";
import { TecnicoTicketPdfActions } from "./TecnicoTicketPdfActions";

interface TecnicoTicketPreviewProps {
  ticket: TechnicianTicket | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onViewDetails: (ticket: TechnicianTicket) => void;
}

const priorityConfig = {
  critica: { label: 'Critico', color: 'bg-red-500 text-white' },
  alta: { label: 'Alta', color: 'bg-orange-500 text-white' },
  media: { label: 'Media', color: 'bg-yellow-500 text-black' },
  bassa: { label: 'Bassa', color: 'bg-green-500 text-white' },
};

export function TecnicoTicketPreview({
  ticket,
  open,
  onOpenChange,
  onViewDetails,
}: TecnicoTicketPreviewProps) {
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [paperWizardOpen, setPaperWizardOpen] = useState(false);
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const startIntervention = useStartIntervention();
  const [retroDialogOpen, setRetroDialogOpen] = useState(false);
  const [pendingArrival, setPendingArrival] = useState<number | null>(null);
  const gps = useTechnicianGPS();
  const queryClient = useQueryClient();

  // Cambio contratto da parte del tecnico
  const [contractChangeOpen, setContractChangeOpen] = useState(false);
  const [pendingContractId, setPendingContractId] = useState<string | null>(null);
  const [pendingContractNumber, setPendingContractNumber] = useState<string | null>(null);
  const [changeReason, setChangeReason] = useState("");
  const [savingContract, setSavingContract] = useState(false);
  
  // Machine history badge
  const machineId = ticket?.machine?.id;
  const { data: machineTicketCount } = useQuery({
    queryKey: ["machine_ticket_count", machineId],
    queryFn: async () => {
      const { count } = await supabase
        .from("tickets")
        .select("id", { count: "exact", head: true })
        .eq("machine_id", machineId!)
        .in("status", ["chiuso", "risolto"]);
      return count || 0;
    },
    enabled: !!machineId && open,
  });

  // Fetch active contracts for this machine (via contract_machines junction)
  const { data: machineContracts } = useQuery({
    queryKey: ["machine_contracts_preview", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      const { data } = await supabase
        .from("contract_machines")
        .select(`
          contract_id,
          contracts:contracts!inner(id, contract_number, contract_type, status)
        `)
        .eq("machine_id", machineId)
        .is("end_date", null);
      
      return (data || []).map((cm: any) => cm.contracts).filter((c: any) => 
        c && ["attivo", "bozza"].includes(c.status)
      );
    },
    enabled: !!machineId && open,
  });

  // Fetch selected contract for this ticket
  const ticketContractId = ticket?.contract_id;
  const { data: selectedContract } = useQuery({
    queryKey: ["ticket_contract_preview", ticketContractId],
    queryFn: async () => {
      const { data } = await supabase
        .from("contracts")
        .select("id, contract_number, contract_type, status")
        .eq("id", ticketContractId!)
        .single();
      return data;
    },
    enabled: !!ticketContractId && open,
  });

  // Fetch full contact directory (location + anagraphic + contacts)
  const clientId = ticket?.client?.id;
  const locationId = (ticket as any)?.client_location_id as string | null | undefined;
  const { phoneEntries } = useTicketContactDirectory({
    clientId,
    locationId,
    enabled: open,
    inlineFallback: [
      { number: ticket?.client?.phone, label: "Cliente · Telefono" },
      { number: (ticket?.client as any)?.tech_contact_phone, label: "Referente tecnico" },
      { number: (ticket?.client as any)?.admin_contact_phone, label: "Referente amministrativo" },
    ],
  });

  const [addressCopied, setAddressCopied] = useState(false);

  if (!ticket) return null;

  const priority = priorityConfig[ticket.priority] || priorityConfig.media;
  // Catena di fallback condivisa con il dettaglio ticket
  const { address, sourceLabel: addressSourceLabel } = resolveTicketAddress(ticket);

  const handleCopyAddress = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setAddressCopied(true);
      toast.success("Indirizzo copiato");
      setTimeout(() => setAddressCopied(false), 2000);
    } catch {
      toast.error("Impossibile copiare l'indirizzo");
    }
  };
  const phone = ticket.client?.tech_contact_phone || ticket.client?.phone || ticket.client?.admin_contact_phone;
  // Mostra appuntamento al tecnico SOLO se l'RT lo ha esplicitamente confermato
  // alla creazione del log: una scheduled_date senza appointment_confirmed
  // genera confusione e va trattata come "nessun appuntamento".
  const hasAppointment = !!ticket.scheduled_date && !!ticket.appointment_confirmed;

  // Intervention state
  const isThisTicketActive = activeSession?.ticket_id === ticket.id;
  const hasOtherActiveSession = !!activeSession && !isThisTicketActive;
  const canStartIntervention = !isThisTicketActive && !hasOtherActiveSession && ticket.status !== 'chiuso';
  const canRegisterPaper = canRegisterPaperIntervention({
    isTicketClosed: ticket.status === 'chiuso',
    hasActiveSessionOnThisTicket: isThisTicketActive,
    hasOtherActiveSession,
  });

  const performStart = async (overrideStartedAt?: string) => {
    try {
      let location: { latitude?: number; longitude?: number } = {};
      try {
        const fix = await gps.requestFreshFix(5000);
        if (fix) location = { latitude: fix.latitude, longitude: fix.longitude };
      } catch {}

      const arrivalTs = getGeofenceArrival(ticket.id);
      const arrivalIso = arrivalTs ? new Date(arrivalTs).toISOString() : undefined;

      await startIntervention.mutateAsync({
        ticket_id: ticket.id,
        latitude: location.latitude,
        longitude: location.longitude,
        started_at_override: overrideStartedAt,
        geofence_arrival_at: arrivalIso,
      });

      clearGeofenceArrival(ticket.id);
      onOpenChange(false);
      onViewDetails(ticket);
    } catch (error) {
      toast.error("Errore nell'avvio dell'intervento");
    }
  };

  const handleStartIntervention = async () => {
    // If technician has been at the client for >2 minutes, ask to back-date
    const arrivalTs = getGeofenceArrival(ticket.id);
    if (arrivalTs && Date.now() - arrivalTs > 2 * 60 * 1000) {
      setPendingArrival(arrivalTs);
      setRetroDialogOpen(true);
      return;
    }
    await performStart();
  };

  const handleNavigate = () => {
    if (address) {
      const encodedAddress = encodeURIComponent(address);
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`, '_blank');
    }
  };

  const handleCall = () => {
    if (phone) {
      window.location.href = `tel:${phone}`;
    }
  };

  const requestContractChange = (contractId: string, contractNumber: string) => {
    if (!ticket) return;
    if (ticket.contract_id === contractId) return;
    setPendingContractId(contractId);
    setPendingContractNumber(contractNumber);
    setChangeReason("");
    setContractChangeOpen(true);
  };

  const confirmContractChange = async () => {
    if (!ticket || !pendingContractId) return;
    const reason = changeReason.trim();
    if (reason.length < 5) {
      toast.error("Inserisci una motivazione (min. 5 caratteri)");
      return;
    }
    setSavingContract(true);
    try {
      const { error } = await supabase.rpc("change_ticket_contract", {
        p_ticket_id: ticket.id,
        p_new_contract_id: pendingContractId,
        p_reason: reason,
      });
      if (error) throw error;
      toast.success("Contratto aggiornato. Responsabile tecnico notificato.");
      setContractChangeOpen(false);
      setPendingContractId(null);
      setChangeReason("");
      queryClient.invalidateQueries({ queryKey: ["ticket_contract_preview"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_ticket", ticket.id] });
    } catch (err: any) {
      toast.error(err?.message || "Errore nel cambio contratto");
    } finally {
      setSavingContract(false);
    }
  };

  const apptDate = ticket.scheduled_date ? new Date(ticket.scheduled_date + "T00:00:00") : null;
  const apptDateLabel = apptDate
    ? isToday(apptDate)
      ? "Oggi"
      : isTomorrow(apptDate)
      ? "Domani"
      : format(apptDate, "EEEE d MMMM", { locale: it })
    : null;
  const apptTimeLabel = ticket.scheduled_time?.slice(0, 5);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="text-left">
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            <Badge className={cn("text-xs whitespace-nowrap", priority.color)}>
              {priority.label}
            </Badge>
            <Badge variant="outline" className="text-xs capitalize whitespace-nowrap">
              {ticket.ticket_type}
            </Badge>
            <InterventionLocationBadge location={(ticket as any).intervention_location} size="sm" />
            <TicketProgressBadge
              status={ticket.status}
              scheduledDate={(ticket as any).scheduled_date}
              appointmentConfirmed={(ticket as any).appointment_confirmed}
              assignedAt={(ticket as any).assigned_at}
              createdAt={(ticket as any).created_at}
              size="sm"
              showAge={false}
            />
            {isThisTicketActive && (
              <Badge className="text-xs bg-primary text-primary-foreground whitespace-nowrap">
                In corso
              </Badge>
            )}
          </div>
          <DrawerTitle className="text-lg">{ticket.subject}</DrawerTitle>
          <p className="text-sm text-muted-foreground">
            {ticket.client?.company_name || 'Cliente non specificato'}
          </p>
        </DrawerHeader>

        <div className="px-4 space-y-4 overflow-y-auto">
          {/* Description */}
          {ticket.description && (
            <div>
              <h4 className="text-sm font-medium mb-1">Descrizione</h4>
              <p className="text-sm text-muted-foreground line-clamp-4">
                {ticket.description}
              </p>
            </div>
          )}

          {/* Machine Info (MIF) */}
          {ticket.machine && (
            <div className="p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Printer className="h-4 w-4 text-muted-foreground" />
                <h4 className="text-sm font-medium">Macchina</h4>
              </div>
              <div className="space-y-1 text-sm">
                <p>
                  <span className="text-muted-foreground">Modello:</span>{" "}
                  {ticket.machine.brand} {ticket.machine.model}
                </p>
                {ticket.machine.serial_number && (
                  <p>
                    <span className="text-muted-foreground">Matricola:</span>{" "}
                    <CopyableSerial value={ticket.machine.serial_number} label="Matricola macchina" className="font-medium" />
                  </p>
                )}
                {/* Machine location */}
                {(ticket.machine.installation_address || ticket.machine.installation_city) && (
                  <div className="flex items-start gap-1.5 mt-1">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground mt-0.5 shrink-0" />
                    <span className="text-muted-foreground">
                      {[ticket.machine.installation_address, ticket.machine.installation_city].filter(Boolean).join(", ")}
                    </span>
                  </div>
                )}
                {/* Machine history badge */}
                {machineTicketCount !== undefined && machineTicketCount > 0 && (
                  <Badge variant="secondary" className="text-[10px] mt-1 flex items-center gap-1 w-fit">
                    <Wrench className="h-3 w-3" />
                    {machineTicketCount} interventi precedenti
                  </Badge>
                )}
              </div>

              {/* Active contracts for this machine */}
              {machineContracts && machineContracts.length > 0 && (
                <div className="mt-3 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">
                      Contratti attivi {machineContracts.length > 1 ? "(tap per selezionare)" : ""}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {machineContracts.map((c: any) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestContractChange(c.id, c.contract_number);
                        }}
                        disabled={selectedContract?.id === c.id || ticket.contract_id === c.id}
                        className="w-full flex items-center gap-2 rounded-md px-1 py-1 -mx-1 text-left transition-colors enabled:hover:bg-muted/60 disabled:opacity-100 disabled:cursor-default"
                      >
                        <Badge 
                          variant={selectedContract?.id === c.id ? "default" : "outline"} 
                          className="text-[10px]"
                        >
                          {c.contract_number}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground capitalize">
                          {c.contract_type?.replace(/_/g, ' ')}
                        </span>
                        {selectedContract?.id === c.id && (
                          <span className="text-[10px] text-primary font-medium">← Selezionato</span>
                        )}
                        {selectedContract?.id !== c.id && ticket.contract_id !== c.id && (
                          <span className="ml-auto text-[10px] text-primary">Seleziona</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected contract (if not in machineContracts list) */}
              {selectedContract && (!machineContracts || !machineContracts.find((c: any) => c.id === selectedContract.id)) && (
                <div className="mt-3 pt-2 border-t border-border/50">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <FileText className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-medium">Contratto selezionato</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="text-[10px]">{selectedContract.contract_number}</Badge>
                    <span className="text-[10px] text-muted-foreground capitalize">
                      {selectedContract.contract_type?.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              )}

              {/* Storico cambi contratto */}
              <TecnicoContractChangeHistory ticketId={ticket.id} />

              {/* Optional MIF con matricole (si auto-nasconde se non ce ne sono) */}
              <div className="mt-3">
                <MachineAccessoriesSummary machineId={ticket.machine.id} title="Optional installati" />
              </div>

              {/* Toner levels inside machine card */}
              <TecnicoTonerMini machineId={ticket.machine.id} variant="expanded" machineBrand={ticket.machine.brand} machineModel={ticket.machine.model} />
              {/* MPS: ultima lettura, contatori, messaggi pannello */}
              <TecnicoMPSInfo machineId={ticket.machine.id} variant="expanded" />
            </div>
          )}

          {/* Recapiti telefonici — sede + anagrafica */}
          <TicketContactsList entries={phoneEntries} />

          {/* Address — tap-to-copy su mobile (target ampio) */}
          {address && (
            <button
              type="button"
              onClick={handleCopyAddress}
              className={cn(
                "w-full flex items-start gap-2 p-3 -mx-1 rounded-lg border text-left transition-colors active:scale-[0.99]",
                addressCopied
                  ? "border-green-500/40 bg-green-500/5"
                  : "border-border bg-muted/30 hover:bg-muted/60"
              )}
              aria-label="Copia indirizzo"
            >
              <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <span className="flex-1 text-sm break-words">{address}</span>
              <span
                className={cn(
                  "shrink-0 inline-flex items-center gap-1 text-xs font-medium",
                  addressCopied ? "text-green-600 dark:text-green-400" : "text-primary"
                )}
              >
                {addressCopied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiato
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copia
                  </>
                )}
              </span>
            </button>
          )}

          {/* Appointment section: visibile solo se davvero impostato */}
          {hasAppointment && (
            <div
              className="p-3 rounded-lg border cursor-pointer transition-colors bg-primary/5 border-primary/30"
              onClick={() => setAppointmentOpen(true)}
            >
              <div className="flex items-center gap-2">
                <CalendarCheck className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Appuntamento confermato</p>
                  <p className="text-sm text-muted-foreground">
                    {apptDateLabel}{apptTimeLabel && ` alle ${apptTimeLabel}`}
                  </p>
                  {ticket.appointment_notes && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {ticket.appointment_notes}
                    </p>
                  )}
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-14 flex-col gap-1"
              onClick={handleCall}
              disabled={!phone}
            >
              <Phone className="h-5 w-5" />
              <span className="text-xs">
                {phone ? 'Chiama' : 'N/D'}
              </span>
            </Button>
            <div className="relative">
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* span wrapper così il tooltip funziona anche quando il bottone è disabilitato */}
                    <span className="inline-block w-full">
                      <Button
                        variant="outline"
                        className="h-14 w-full flex-col gap-1"
                        onClick={handleNavigate}
                        disabled={!address}
                      >
                        <Navigation className="h-5 w-5" />
                        <span className="text-xs">Naviga</span>
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    sideOffset={8}
                    collisionPadding={12}
                    className="hidden md:block max-w-[280px] px-3 py-2.5 z-[60] border-2 border-primary/30 bg-popover text-popover-foreground shadow-2xl"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        {addressSourceLabel}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed break-words">
                        {address || "Aggiungi un indirizzo alla macchina, alla sede di installazione o alla sede principale del cliente."}
                      </p>
                      <p className="text-[10px] text-muted-foreground/70 italic pt-0.5">
                        Tocca ⓘ per copiare
                      </p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Info button: sempre accessibile (mobile + desktop) tramite tap */}
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Dettagli indirizzo"
                    className="absolute -top-1.5 -right-1.5 z-10 inline-flex items-center justify-center h-6 w-6 rounded-full border border-border bg-background text-muted-foreground hover:text-foreground hover:border-primary/40 shadow-sm transition-colors"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  side="top"
                  align="end"
                  sideOffset={8}
                  className="w-[280px] p-3 z-[60] border-2 border-primary/30 shadow-2xl"
                >
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      {addressSourceLabel}
                    </p>
                    {address ? (
                      <>
                        <p className="text-xs text-muted-foreground leading-relaxed break-words">
                          {address}
                        </p>
                        <button
                          type="button"
                          onClick={handleCopyAddress}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground active:scale-[0.98] transition-all"
                        >
                          {addressCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
                              Copiato negli appunti
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copia indirizzo
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground italic leading-relaxed">
                        Aggiungi un indirizzo alla macchina, alla sede di installazione o alla sede principale del cliente per abilitare la navigazione.
                      </p>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        <DrawerFooter className="pt-4 gap-2">
          {/* PDF rapportino: in bianco sempre, compilato a ticket chiuso */}
          <TecnicoTicketPdfActions
            ticketId={ticket.id}
            ticketStatus={ticket.status}
            layout="inline"
            className="justify-stretch [&>button]:flex-1"
          />

          {/* Intervento in corso su questo ticket → CTA primaria con timer live */}
          {isThisTicketActive && activeSession?.started_at && (
            <Button
              onClick={() => {
                onOpenChange(false);
                onViewDetails(ticket);
              }}
              className="w-full bg-green-600 hover:bg-green-700 text-white h-12 shadow-lg"
            >
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-white mr-2" />
              <span className="font-semibold">Intervento in corso</span>
              <span className="mx-2 opacity-60">·</span>
              <LiveElapsed startedAt={activeSession.started_at} />
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          )}

          {/* Start Intervention Button (H) */}
          {canStartIntervention && (
            <Button
              onClick={handleStartIntervention}
              disabled={startIntervention.isPending}
              className="w-full bg-green-600 hover:bg-green-700 text-white"
            >
              {startIntervention.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Avvia Intervento
            </Button>
          )}
          {hasOtherActiveSession && (
            <p className="text-xs text-center text-muted-foreground">
              Hai già un intervento attivo su un altro ticket
            </p>
          )}
          {canRegisterPaper && (
            <Button
              variant="outline"
              onClick={() => setPaperWizardOpen(true)}
              className="w-full border-amber-400 text-amber-800 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-900/30"
            >
              <FileText className="h-4 w-4 mr-2" />
              Registra cartaceo
            </Button>
          )}
          <Button
            variant={canStartIntervention || isThisTicketActive ? "outline" : "default"}
            onClick={() => {
              onOpenChange(false);
              onViewDetails(ticket);
            }}
            className="w-full"
          >
            Apri Dettagli
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </DrawerFooter>

        {/* Appointment dialog */}
        {hasAppointment && (
          <TecnicoAppointmentDialog
            ticketId={ticket.id}
            currentDate={ticket.scheduled_date}
            currentTime={ticket.scheduled_time}
            currentConfirmed={ticket.appointment_confirmed}
            currentNotes={ticket.appointment_notes}
            open={appointmentOpen}
            onOpenChange={setAppointmentOpen}
          />
        )}

        {/* Retroactive start dialog (level C): asks whether to back-date
            started_at when the technician was already in the geofence */}
        {pendingArrival !== null && (
          <RetroactiveStartDialog
            open={retroDialogOpen}
            arrivalTimestamp={pendingArrival}
            clientName={ticket.client?.company_name || ""}
            onUseArrivalTime={async () => {
              setRetroDialogOpen(false);
              await performStart(new Date(pendingArrival).toISOString());
              setPendingArrival(null);
            }}
            onUseNow={async () => {
              setRetroDialogOpen(false);
              await performStart();
              setPendingArrival(null);
            }}
            onCancel={() => {
              setRetroDialogOpen(false);
              setPendingArrival(null);
            }}
          />
        )}

        <Dialog open={contractChangeOpen} onOpenChange={(o) => !savingContract && setContractChangeOpen(o)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Cambia contratto risolutivo</DialogTitle>
              <DialogDescription>
                Stai selezionando il contratto <strong>{pendingContractNumber}</strong> al posto di
                {" "}<strong>{selectedContract?.contract_number || "nessuno"}</strong>.
                Indica il motivo: verrà salvato nello storico del ticket e notificato al Responsabile Tecnico.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder="Es. Macchina coperta da carnet ore, contratto originale errato..."
              rows={4}
              autoFocus
            />
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setContractChangeOpen(false)} disabled={savingContract}>
                Annulla
              </Button>
              <Button onClick={confirmContractChange} disabled={savingContract || changeReason.trim().length < 5}>
                {savingContract && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                Conferma cambio
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DrawerContent>
      <PaperInterventionWizard
        open={paperWizardOpen}
        onOpenChange={setPaperWizardOpen}
        ticketId={ticket.id}
        defaultInterventionType={ticket.intervention_type}
        defaultContractId={(ticket as any).contract_id ?? null}
        defaultVehicleId={(ticket as any).vehicle_id ?? null}
        onCompleted={() => {
          setPaperWizardOpen(false);
          onOpenChange(false);
        }}
      />
    </Drawer>
  );
}

/** Mostra il tempo trascorso da `startedAt` aggiornato ogni secondo (mm:ss < 1h, hh:mm:ss oltre). */
function LiveElapsed({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const startMs = new Date(startedAt).getTime();
  const totalSec = Math.max(0, Math.floor((now - startMs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  const label = h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  return <span className="font-mono tabular-nums tracking-tight">{label}</span>;
}
