import { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Clock,
  Calendar,
  Euro,
  CreditCard,
  Loader2,
  Check,
  Mail,
  Send,
  Navigation,
  TrendingUp,
  TrendingDown,
  Minus,
  Truck,
  Wrench,
  Timer,
  Receipt,
  Phone,
  Camera,
} from "lucide-react";
import { format, differenceInMinutes } from "date-fns";
import { it } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useDefaultPriceList, calculateTicketCosts } from "@/hooks/useServicePriceLists";
import { useKmPriceTiers, calculateKmCostWithTiers } from "@/hooks/useKmPriceTiers";
import { useRouteDistance } from "@/hooks/useRouteDistance";
import { useQuery } from "@tanstack/react-query";
import { useEmployees } from "@/hooks/useEmployees";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { cn } from "@/lib/utils";
import { Users, Pencil } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { InterventionPhotoUpload, getMinPhotosForType } from "./InterventionPhotoUpload";

export interface InterventionSummaryData {
  isBillable: boolean;
  isForfait: boolean;
  forfaitAmount?: number;
  paymentMethod?: string;
  calculatedCost?: number;
  calculatedCostWithVat?: number;
  vehicleId?: string;
  secondaryTechIds?: string[];
  contractId?: string | null;
}

interface SessionData {
  started_at: string;
  ended_at?: string;
  notes?: string;
  estimated_distance_km?: number | null;
  actual_distance_km?: number | null;
  distance_variance_km?: number | null;
  travel_duration_minutes?: number | null;
}

interface TicketData {
  billable: boolean;
  contract_id?: string;
  total_service_cost?: number;
  intervention_type?: string;
  client_id?: string;
  machine_id?: string;
  company_id?: string;
  client_location_id?: string;
  vehicle_id?: string;
}

// Mappa payment_type DB -> valore UI selettore
const dbPaymentTypeToUI: Record<string, string> = {
  contanti: "contanti",
  bonifico: "bonifico",
  stripe: "carta_online",
  carta: "carta_online",
  riba: "rimessa_diretta",
  rid: "rimessa_diretta",
};

const paymentMethods = [
  { value: "contanti", label: "Contanti", icon: "💵" },
  { value: "carta_online", label: "Carta (Link pagamento)", icon: "💳" },
  { value: "bonifico", label: "Bonifico bancario", icon: "🏦" },
  { value: "assegno", label: "Assegno", icon: "📄" },
  { value: "rimessa_diretta", label: "Rimessa diretta", icon: "📨" },
  { value: "altro", label: "Altro", icon: "📋" },
];

// ─── Shared Content Component (used inline or inside Dialog) ───

interface InterventionSummaryContentProps {
  sessionId: string;
  ticketId: string;
  onConfirm: (data: InterventionSummaryData) => void;
  isLoading?: boolean;
  active?: boolean; // controls data loading trigger
  disableConfirm?: boolean;
}

export function InterventionSummaryContent({
  sessionId,
  ticketId,
  onConfirm,
  isLoading = false,
  active = true,
  disableConfirm = false,
}: InterventionSummaryContentProps) {
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [ticketData, setTicketData] = useState<TicketData | null>(null);
  const [clientPriceListId, setClientPriceListId] = useState<string | null>(null);
  const [isBillable, setIsBillable] = useState(false);
  const [isForfait, setIsForfait] = useState(false);
  const [forfaitAmount, setForfaitAmount] = useState<number | undefined>();
  const [paymentMethod, setPaymentMethod] = useState<string>("contanti");
  const [customerEmail, setCustomerEmail] = useState<string>("");
  const [loadingData, setLoadingData] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [secondaryTechIds, setSecondaryTechIds] = useState<string[]>([]);
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [durationOverride, setDurationOverride] = useState<number | null>(null);
  const [editingDuration, setEditingDuration] = useState(false);
  const [editHours, setEditHours] = useState("");
  const [editMinutes, setEditMinutes] = useState("");
  const [editingTimes, setEditingTimes] = useState(false);
  const [editStartTime, setEditStartTime] = useState("");
  const [editEndTime, setEditEndTime] = useState("");
  const draftKey = `tecnico_close_draft_${ticketId}`;
  const [interventionPhotos, setInterventionPhotos] = useState<string[]>(() => {
    // Recovery: se l'app è crashata o la rete è caduta, recupera le foto già caricate
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.photos)) return parsed.photos as string[];
      }
    } catch {
      // ignore
    }
    return [];
  });
  const photoSectionRef = useRef<HTMLDivElement>(null);

  // Persist photos draft so a crash/refresh during closing doesn't lose uploaded files
  useEffect(() => {
    try {
      if (interventionPhotos.length > 0) {
        localStorage.setItem(draftKey, JSON.stringify({ photos: interventionPhotos, savedAt: Date.now() }));
      } else {
        localStorage.removeItem(draftKey);
      }
    } catch {
      // ignore quota/disabled storage
    }
  }, [interventionPhotos, draftKey]);

  const { isAdmin } = useUserRole();

  const { data: currentEmployee } = useCurrentEmployee();
  const { data: employees = [] } = useEmployees();

  const { data: defaultPriceList } = useDefaultPriceList();
  const priceListId = clientPriceListId || defaultPriceList?.id;
  const { data: kmTiers } = useKmPriceTiers(priceListId);

  const technicians = employees.filter(e =>
    (e.is_technician === true || e.company_role === 'tecnico' || e.job_title?.toLowerCase().includes('tecnico')) && e.id !== currentEmployee?.id
  );

  const toggleSecondaryTech = (techId: string) => {
    setSecondaryTechIds(prev =>
      prev.includes(techId) ? prev.filter(id => id !== techId) : [...prev, techId]
    );
  };

  // Fetch company vehicles for on-site interventions
  const isOnSiteIntervention = ticketData?.intervention_type === 'on_site';
  const { data: companyVehicles } = useQuery({
    queryKey: ["company_vehicles_active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_vehicles")
        .select("id, license_plate, brand, model")
        .eq("status", "attivo")
        .order("license_plate");
      if (error) throw error;
      return data;
    },
    enabled: active && isOnSiteIntervention,
  });

  // Fetch available contracts for the machine/client
  const { data: availableContracts = [] } = useQuery({
    queryKey: ["available_contracts_for_ticket", ticketData?.machine_id, ticketData?.client_id],
    queryFn: async () => {
      const contracts: { id: string; contract_number: string; contract_type: string }[] = [];
      
      // Check contract_machines first (multi-machine contracts)
      if (ticketData?.machine_id) {
        const { data: cmContracts } = await supabase
          .from("contract_machines")
          .select("contract_id, contracts!inner(id, contract_number, contract_type, status)")
          .eq("machine_id", ticketData.machine_id)
          .eq("contracts.status", "attivo");
        if (cmContracts) {
          for (const cm of cmContracts) {
            const c = cm.contracts as any;
            if (c && !contracts.find(x => x.id === c.id)) {
              contracts.push({ id: c.id, contract_number: c.contract_number, contract_type: c.contract_type });
            }
          }
        }
      }
      
      // Fallback: legacy single-machine contracts
      if (ticketData?.machine_id) {
        const { data: legacyContracts } = await supabase
          .from("contracts")
          .select("id, contract_number, contract_type")
          .eq("machine_id", ticketData.machine_id)
          .eq("status", "attivo");
        if (legacyContracts) {
          for (const c of legacyContracts) {
            if (!contracts.find(x => x.id === c.id)) {
              contracts.push({ id: c.id, contract_number: c.contract_number || '', contract_type: c.contract_type || '' });
            }
          }
        }
      }
      
      // Also check client-level contracts without specific machine
      if (ticketData?.client_id) {
        const { data: clientContracts } = await supabase
          .from("contracts")
          .select("id, contract_number, contract_type")
          .eq("client_id", ticketData.client_id)
          .eq("status", "attivo")
          .is("machine_id", null)
          .limit(10);
        if (clientContracts) {
          for (const c of clientContracts) {
            if (!contracts.find(x => x.id === c.id)) {
              contracts.push({ id: c.id, contract_number: c.contract_number || '', contract_type: c.contract_type || '' });
            }
          }
        }
      }
      
      return contracts;
    },
    enabled: active && !!(ticketData?.machine_id || ticketData?.client_id),
  });

  const routeDistance = useRouteDistance({
    clientId: ticketData?.client_id,
    machineId: ticketData?.machine_id,
    clientLocationId: ticketData?.client_location_id,
    enabled: active && isBillable && !isForfait && ticketData?.intervention_type !== 'remote' && ticketData?.intervention_type !== 'hotline',
    originMode: 'previous_ticket',
    currentTicketId: ticketId,
    technicianUserId: currentEmployee?.id,
  });

  useEffect(() => {
    if (active && sessionId && ticketId) {
      loadData();
      setCustomerEmail("");
      setEmailSent(false);
    }
  }, [active, sessionId, ticketId]);

  const loadData = async () => {
    setLoadingData(true);
    try {
      const { data: session } = await supabase
        .from("intervention_sessions")
        .select("started_at, ended_at, notes, estimated_distance_km, actual_distance_km, distance_variance_km, travel_duration_minutes")
        .eq("id", sessionId)
        .single();

      if (session) {
        setSessionData({
          started_at: session.started_at,
          ended_at: session.ended_at || new Date().toISOString(),
          notes: session.notes,
          estimated_distance_km: session.estimated_distance_km,
          actual_distance_km: session.actual_distance_km,
          distance_variance_km: session.distance_variance_km,
          travel_duration_minutes: session.travel_duration_minutes,
        });
      }

      const { data: ticket } = await supabase
        .from("tickets")
        .select("billable, contract_id, total_service_cost, intervention_type, client_id, machine_id, company_id, client_location_id, vehicle_id")
        .eq("id", ticketId)
        .single();

      if (ticket) {
        setTicketData({
          billable: ticket.billable || false,
          contract_id: ticket.contract_id,
          total_service_cost: ticket.total_service_cost,
          intervention_type: ticket.intervention_type,
          client_id: ticket.client_id,
          machine_id: ticket.machine_id,
          company_id: ticket.company_id,
          client_location_id: ticket.client_location_id,
          vehicle_id: ticket.vehicle_id,
        });
        setSelectedContractId(ticket.contract_id || null);
        setIsBillable(ticket.contract_id ? false : (ticket.billable || false));
        // Pre-populate vehicle from ticket
        if (ticket.vehicle_id) {
          setSelectedVehicleId(ticket.vehicle_id);
        }

        if (ticket.client_id) {
          const { data: client } = await supabase
            .from("clients")
            .select("service_price_list_id, default_payment_method_id")
            .eq("id", ticket.client_id)
            .single();

          if (client?.service_price_list_id) {
            setClientPriceListId(client.service_price_list_id);
          }

          // Recupera metodo di pagamento predefinito del cliente
          let paymentType: string | null = null;

          if (client?.default_payment_method_id) {
            const { data: pm } = await supabase
              .from("client_payment_methods")
              .select("payment_type")
              .eq("id", client.default_payment_method_id)
              .single();
            paymentType = pm?.payment_type || null;
          }

          if (!paymentType) {
            const { data: defaultPm } = await supabase
              .from("client_payment_methods")
              .select("payment_type")
              .eq("client_id", ticket.client_id)
              .eq("is_default", true)
              .eq("is_active", true)
              .limit(1)
              .maybeSingle();
            paymentType = defaultPm?.payment_type || null;
          }

          if (paymentType) {
            setPaymentMethod(dbPaymentTypeToUI[paymentType] || "contanti");
          }
        }
      }
    } catch (error) {
      console.error("Error loading summary data:", error);
    } finally {
      setLoadingData(false);
    }
  };

  // Get effective start/end times (accounting for overrides)
  const getEffectiveStartTime = (): Date | null => {
    if (editStartTime && sessionData?.started_at) {
      const [h, m] = editStartTime.split(":").map(Number);
      const d = new Date(sessionData.started_at);
      d.setHours(h, m, 0, 0);
      return d;
    }
    return sessionData?.started_at ? new Date(sessionData.started_at) : null;
  };

  const getEffectiveEndTime = (): Date | null => {
    if (editEndTime && sessionData?.started_at) {
      const [h, m] = editEndTime.split(":").map(Number);
      const d = new Date(sessionData.ended_at || sessionData.started_at);
      d.setHours(h, m, 0, 0);
      return d;
    }
    return sessionData?.ended_at ? new Date(sessionData.ended_at) : new Date();
  };

  function calculateDuration() {
    if (durationOverride !== null) return durationOverride;
    const start = getEffectiveStartTime();
    const end = getEffectiveEndTime();
    if (!start || !end) return 0;
    return differenceInMinutes(end, start);
  }

  const kmCostDetails = useMemo(() => {
    if (!isBillable || isForfait) return null;
    if (ticketData?.intervention_type === 'remote' || ticketData?.intervention_type === 'hotline') return null;

    // Same client/address → 0 km
    if (routeDistance.sameClientSameAddress) {
      return {
        distanceKm: 0,
        totalKm: 0,
        kmCost: 0,
        usedTiers: false,
        usedGps: false,
        durationMinutes: 0,
        durationFormatted: "0 min",
        isRealRoute: true,
      };
    }

    // Use GPS estimated distance if available, otherwise fall back to route calculation
    const gpsDistanceKm = sessionData?.estimated_distance_km;
    const routeDistanceKm = routeDistance.distanceKm;
    const distanceKm = gpsDistanceKm && gpsDistanceKm > 0 ? gpsDistanceKm : routeDistanceKm;

    if (!distanceKm) return null;

    const priceList = defaultPriceList;
    if (!priceList) return null;

    const roundTrip = priceList.round_trip;
    const totalKm = roundTrip ? distanceKm * 2 : distanceKm;

    let kmCost = 0;
    let usedTiers = false;

    if (priceList.use_km_tiers && kmTiers && kmTiers.length > 0) {
      kmCost = calculateKmCostWithTiers(kmTiers, distanceKm, roundTrip);
      usedTiers = true;
    } else {
      const billableKm = Math.max(0, totalKm - priceList.km_threshold_free);
      kmCost = billableKm * priceList.km_rate;
    }

    const usedGps = !!(gpsDistanceKm && gpsDistanceKm > 0);

    return {
      distanceKm,
      totalKm,
      kmCost,
      usedTiers,
      usedGps,
      durationMinutes: routeDistance.durationMinutes,
      durationFormatted: routeDistance.durationFormatted,
      isRealRoute: routeDistance.isRealRoute,
    };
  }, [isBillable, isForfait, ticketData?.intervention_type, routeDistance, defaultPriceList, kmTiers, sessionData?.estimated_distance_km]);

  const calculatedCost = useMemo(() => {
    if (!isBillable || isForfait) return null;

    const priceList = defaultPriceList;
    if (!priceList) return null;

    const durationMinutes = calculateDuration();
    const laborHours = durationMinutes / 60;

    const interventionType = ticketData?.intervention_type === 'remote' || ticketData?.intervention_type === 'hotline'
      ? 'remote'
      : ticketData?.intervention_type === 'laboratory'
        ? 'laboratory'
        : 'on_site';

    const kmCost = kmCostDetails?.kmCost || 0;
    const totalKm = kmCostDetails?.totalKm || 0;

    const baseCosts = calculateTicketCosts(
      priceList,
      interventionType,
      laborHours,
      0,
      false,
      false,
      false
    );

    // Override call fee when same client/address (consecutive visit)
    const callFee = routeDistance.sameClientSameAddress ? 0 : baseCosts.callFee;

    return {
      laborCost: baseCosts.laborCost,
      callFee,
      kmCost,
      totalCost: baseCosts.laborCost + callFee + kmCost,
      billableHours: baseCosts.billableHours,
      billableKm: totalKm,
    };
  }, [isBillable, isForfait, defaultPriceList, ticketData?.intervention_type, sessionData, kmCostDetails]);

  const getPaymentAmountWithVat = () => {
    if (isForfait && forfaitAmount) {
      return forfaitAmount * 1.22;
    }
    if (calculatedCost) {
      return calculatedCost.totalCost * 1.22;
    }
    return (ticketData?.total_service_cost || 0) * 1.22;
  };

  const handleConfirm = async () => {
    // Save time overrides to intervention_sessions
    const sessionUpdates: Record<string, any> = {};
    const effectiveStart = getEffectiveStartTime();
    const effectiveEnd = getEffectiveEndTime();

    if (editStartTime && effectiveStart) {
      sessionUpdates.started_at = effectiveStart.toISOString();
    }
    if (editEndTime && effectiveEnd) {
      sessionUpdates.ended_at = effectiveEnd.toISOString();
    }

    // Save intervention photos
    if (interventionPhotos.length > 0) {
      sessionUpdates.photos = interventionPhotos;
    }

    if (Object.keys(sessionUpdates).length > 0) {
      await supabase
        .from("intervention_sessions")
        .update(sessionUpdates)
        .eq("id", sessionId);
    }

    // If admin overrode the duration, save it to the ticket
    if (durationOverride !== null) {
      const laborHours = durationOverride / 60;
      await supabase
        .from("tickets")
        .update({ labor_hours: laborHours })
        .eq("id", ticketId);
    }

    const costWithVat = getPaymentAmountWithVat();
    const costWithoutVat = costWithVat / 1.22;

    onConfirm({
      isBillable,
      isForfait,
      forfaitAmount: isForfait ? forfaitAmount : undefined,
      paymentMethod: isBillable ? paymentMethod : undefined,
      calculatedCost: isBillable ? costWithoutVat : undefined,
      calculatedCostWithVat: isBillable ? costWithVat : undefined,
      vehicleId: isOnSiteIntervention ? selectedVehicleId || undefined : undefined,
      secondaryTechIds: secondaryTechIds.length > 0 ? secondaryTechIds : undefined,
      contractId: selectedContractId,
    });

    // Pulisci il draft locale: la chiusura è stata confermata
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
  };

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const handleSendPaymentLink = async () => {
    if (!validateEmail(customerEmail)) {
      toast.error("Inserisci un indirizzo email valido");
      return;
    }

    const amountWithVat = getPaymentAmountWithVat();
    if (!amountWithVat || amountWithVat <= 0) {
      toast.error("Importo non valido per il pagamento");
      return;
    }

    setSendingEmail(true);
    try {
      const description = `Intervento del ${sessionData?.started_at ? format(new Date(sessionData.started_at), "dd/MM/yyyy", { locale: it }) : "oggi"}`;

      const { data, error } = await supabase.functions.invoke("send-payment-link", {
        body: {
          amount: amountWithVat,
          ticketId,
          customerEmail,
          description,
          companyId: ticketData?.company_id,
          clientId: ticketData?.client_id,
        },
      });

      if (error) throw error;

      if (data?.success) {
        setEmailSent(true);
        toast.success(`Link di pagamento inviato a ${customerEmail}`);
      }
    } catch (error: any) {
      console.error("Send payment link error:", error);
      toast.error("Errore nell'invio del link: " + (error.message || "Errore sconosciuto"));
    } finally {
      setSendingEmail(false);
    }
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const getPaymentAmount = () => {
    if (isForfait && forfaitAmount) {
      return forfaitAmount;
    }
    if (calculatedCost) {
      return calculatedCost.totalCost;
    }
    return ticketData?.total_service_cost || 0;
  };

  const duration = calculateDuration();
  const isInContract = !!selectedContractId;
  const paymentAmount = getPaymentAmount();
  const paymentAmountWithVat = paymentAmount * 1.22;

  const getInterventionTypeLabel = () => {
    switch (ticketData?.intervention_type) {
      case 'on_site': return 'On-site';
      case 'remote':
      case 'hotline':
      case 'laboratory': return 'Da Remoto';
      default: return ticketData?.intervention_type ? ticketData.intervention_type : 'N/D';
    }
  };

  const getInterventionTypeIcon = () => {
    switch (ticketData?.intervention_type) {
      case 'remote':
      case 'hotline': return <Phone className="h-3.5 w-3.5" />;
      case 'laboratory': return <Wrench className="h-3.5 w-3.5" />;
      default: return <Truck className="h-3.5 w-3.5" />;
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mandatory Photo Section — moved to top: it's the most common closing blocker */}
      <div ref={photoSectionRef}>
        <InterventionPhotoUpload
          ticketId={ticketId}
          interventionType={ticketData?.intervention_type}
          photos={interventionPhotos}
          onPhotosChange={setInterventionPhotos}
        />
      </div>

      {/* Time & Duration Row */}
      {!editingTimes ? (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-muted/40 rounded-xl p-3 text-center">
            <Calendar className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-[11px] text-muted-foreground">Data</p>
            <p className="text-sm font-semibold">
              {sessionData?.started_at
                ? format(new Date(sessionData.started_at), "dd/MM", { locale: it })
                : "-"}
            </p>
          </div>
          <div
            className={cn(
              "bg-muted/40 rounded-xl p-3 text-center",
              "cursor-pointer hover:bg-muted/60 transition-colors"
            )}
            onClick={() => {
              const start = getEffectiveStartTime();
              const end = getEffectiveEndTime();
              setEditStartTime(start ? format(start, "HH:mm") : "");
              setEditEndTime(end ? format(end, "HH:mm") : "");
              setEditingTimes(true);
            }}
          >
            <Clock className="h-4 w-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-[11px] text-muted-foreground">Orario</p>
            <p className="text-sm font-semibold">
              {(() => {
                const start = getEffectiveStartTime();
                const end = getEffectiveEndTime();
                const startStr = start ? format(start, "HH:mm") : "-";
                const endStr = end ? format(end, "HH:mm") : "-";
                return `${startStr} - ${endStr}`;
              })()}
              <Pencil className="h-3 w-3 inline ml-1 opacity-50" />
            </p>
          </div>
          <div
            className={cn(
              "bg-primary/10 rounded-xl p-3 text-center relative",
              !editingDuration && "cursor-pointer hover:bg-primary/15 transition-colors"
            )}
            onClick={() => {
              if (!editingDuration) {
                const d = calculateDuration();
                setEditHours(String(Math.floor(d / 60)));
                setEditMinutes(String(d % 60));
                setEditingDuration(true);
              }
            }}
          >
            <Timer className="h-4 w-4 mx-auto text-primary mb-1" />
            <p className="text-[11px] text-primary/70">Durata</p>
            {editingDuration ? (
              <div className="flex items-center justify-center gap-1 mt-1" onClick={(e) => e.stopPropagation()}>
                <Input
                  type="number"
                  min="0"
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  className="h-7 w-10 text-center text-xs p-0"
                  autoFocus
                />
                <span className="text-xs font-medium">h</span>
                <Input
                  type="number"
                  min="0"
                  max="59"
                  value={editMinutes}
                  onChange={(e) => setEditMinutes(e.target.value)}
                  className="h-7 w-10 text-center text-xs p-0"
                />
                <span className="text-xs font-medium">m</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={() => {
                    const totalMin = (parseInt(editHours) || 0) * 60 + (parseInt(editMinutes) || 0);
                    setDurationOverride(totalMin);
                    setEditingDuration(false);
                  }}
                >
                  <Check className="h-3.5 w-3.5 text-primary" />
                </Button>
              </div>
            ) : (
              <p className="text-sm font-bold text-primary">
                {formatDuration(duration)}
                <Pencil className="h-3 w-3 inline ml-1 opacity-50" />
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-muted/40 rounded-xl p-4 space-y-3">
          <p className="text-xs font-medium text-muted-foreground">Modifica orari intervento</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Inizio</Label>
              <Input
                type="time"
                value={editStartTime}
                onChange={(e) => {
                  setEditStartTime(e.target.value);
                  setDurationOverride(null); // reset duration override when changing times
                }}
                className="h-10 text-center font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Fine</Label>
              <Input
                type="time"
                value={editEndTime}
                onChange={(e) => {
                  setEditEndTime(e.target.value);
                  setDurationOverride(null);
                }}
                className="h-10 text-center font-mono"
              />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Durata: <span className="font-semibold text-foreground">{formatDuration(calculateDuration())}</span>
            </p>
            <Button size="sm" variant="default" className="h-8" onClick={() => setEditingTimes(false)}>
              <Check className="h-3.5 w-3.5 mr-1" />
              Conferma
            </Button>
          </div>
        </div>
      )}

      {/* GPS Distance Section */}
      {(sessionData?.estimated_distance_km || sessionData?.actual_distance_km) && (
        <Card className="border-blue-200/60 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-950/20">
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-300">
              <Navigation className="h-3.5 w-3.5" />
              Confronto Chilometri (GPS)
            </div>

            <div className="grid grid-cols-2 gap-2">
              {sessionData?.estimated_distance_km != null && (
                <div className="bg-background rounded-lg p-2.5 text-center border border-blue-100 dark:border-blue-900/40">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Stimati</p>
                  <p className="text-xl font-bold">{sessionData.estimated_distance_km.toFixed(1)}</p>
                  <p className="text-[10px] text-muted-foreground">km</p>
                </div>
              )}
              {sessionData?.actual_distance_km != null && (
                <div className="bg-background rounded-lg p-2.5 text-center border border-blue-100 dark:border-blue-900/40">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Reali GPS</p>
                  <p className="text-xl font-bold">{sessionData.actual_distance_km.toFixed(1)}</p>
                  <p className="text-[10px] text-muted-foreground">km</p>
                </div>
              )}
            </div>

            {sessionData?.distance_variance_km !== null && sessionData?.distance_variance_km !== undefined && (
              <div className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium ${
                sessionData.distance_variance_km > 5
                  ? 'bg-amber-100/80 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300'
                  : sessionData.distance_variance_km < -5
                    ? 'bg-green-100/80 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                    : 'bg-muted/50 text-muted-foreground'
              }`}>
                {sessionData.distance_variance_km > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : sessionData.distance_variance_km < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                Varianza: {sessionData.distance_variance_km > 0 ? '+' : ''}{sessionData.distance_variance_km.toFixed(1)} km
              </div>
            )}

            {sessionData?.travel_duration_minutes && (
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Clock className="h-3 w-3" />
                Viaggio stimato: {sessionData.travel_duration_minutes < 60
                  ? `${sessionData.travel_duration_minutes} min`
                  : `${Math.floor(sessionData.travel_duration_minutes / 60)}h ${sessionData.travel_duration_minutes % 60}min`
                }
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Vehicle Selection for on-site */}
      {isOnSiteIntervention && companyVehicles && companyVehicles.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5" />
            Automezzo utilizzato
          </Label>
          <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Seleziona automezzo..." />
            </SelectTrigger>
            <SelectContent>
              {companyVehicles.map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.license_plate} — {v.brand} {v.model}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Secondary Technicians */}
      {technicians.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            Risorse aggiuntive (opzionale)
          </Label>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {technicians.map((tech) => {
              const isSelected = secondaryTechIds.includes(tech.id);
              return (
                <div
                  key={tech.id}
                  onClick={() => toggleSecondaryTech(tech.id)}
                  className={cn(
                    "flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-colors text-sm",
                    isSelected ? "bg-primary/5 border-primary" : "hover:bg-muted/50"
                  )}
                >
                  <span>{tech.first_name} {tech.last_name}</span>
                  {isSelected && <Badge variant="secondary" className="text-[10px]">Presente</Badge>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Contract/Billable Section */}
      <div className="space-y-3">
        {/* Contract status badge */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getInterventionTypeIcon()}
            <span className="text-sm font-medium">Tipo intervento</span>
          </div>
          <Badge variant="outline" className="text-xs">
            {getInterventionTypeLabel()}
          </Badge>
        </div>

        {/* Contract selector */}
        {availableContracts.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2.5">
              <Label htmlFor="in-contract" className="text-sm cursor-pointer">In contratto</Label>
              <Switch
                id="in-contract"
                checked={isInContract}
                onCheckedChange={(checked) => {
                  if (checked && availableContracts.length > 0) {
                    setSelectedContractId(availableContracts[0].id);
                    setIsBillable(false);
                  } else {
                    setSelectedContractId(null);
                  }
                }}
              />
            </div>
            {isInContract && availableContracts.length > 1 && (
              <Select value={selectedContractId || ""} onValueChange={setSelectedContractId}>
                <SelectTrigger className="text-xs h-8">
                  <SelectValue placeholder="Seleziona contratto" />
                </SelectTrigger>
                <SelectContent>
                  {availableContracts.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs">
                      {c.contract_number || c.contract_type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {isInContract && availableContracts.length === 1 && (
              <p className="text-xs text-muted-foreground px-1">
                Contratto: {availableContracts[0].contract_number || availableContracts[0].contract_type}
              </p>
            )}
          </div>
        ) : (
          <Badge variant="secondary" className="text-xs">Fuori Contratto (nessun contratto attivo)</Badge>
        )}

        {!isInContract && (
          <>
            {/* Billable toggle */}
            <div className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2.5">
              <Label htmlFor="billable" className="text-sm cursor-pointer">Intervento a pagamento</Label>
              <Switch
                id="billable"
                checked={isBillable}
                onCheckedChange={setIsBillable}
              />
            </div>

            {isBillable && (
              <>
                {/* Forfait toggle */}
                <div className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2.5">
                  <Label htmlFor="forfait" className="text-sm cursor-pointer">Importo forfait</Label>
                  <Switch
                    id="forfait"
                    checked={isForfait}
                    onCheckedChange={setIsForfait}
                  />
                </div>

                {isForfait && (
                  <div className="space-y-1.5">
                    <Label htmlFor="forfait-amount" className="text-xs">Importo (€)</Label>
                    <div className="relative">
                      <Euro className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="forfait-amount"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={forfaitAmount || ""}
                        onChange={(e) => setForfaitAmount(parseFloat(e.target.value) || undefined)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                )}

                {/* Same client/address indicator */}
                {routeDistance.sameClientSameAddress && (
                  <div className="flex items-center gap-2 rounded-lg bg-accent/60 border border-accent px-3 py-2">
                    <Navigation className="h-4 w-4 text-primary shrink-0" />
                    <p className="text-xs text-foreground">
                      <span className="font-semibold">Stesso cliente/indirizzo</span> — diritto di chiamata e km non applicati
                      {routeDistance.originInfo?.ticketNumber && (
                        <span className="text-muted-foreground"> (rif. {routeDistance.originInfo.ticketNumber})</span>
                      )}
                    </p>
                  </div>
                )}

                {/* Cost Breakdown */}
                {!isForfait && calculatedCost && (
                  <Card className="border-muted">
                    <CardContent className="p-0">
                      <div className="divide-y divide-muted">
                        <CostRow
                          label={`Ore lavoro (${(duration / 60).toFixed(1)}h → ${calculatedCost.billableHours}h)`}
                          value={calculatedCost.laborCost}
                        />
                        <CostRow
                          label="Diritto di chiamata"
                          value={calculatedCost.callFee}
                          highlight={calculatedCost.callFee > 0}
                        />

                        {/* Distance */}
                        {ticketData?.intervention_type !== 'remote' && ticketData?.intervention_type !== 'hotline' && (
                          <>
                            {routeDistance.isLoading ? (
                              <div className="flex items-center justify-between px-4 py-2.5 text-sm">
                                <span className="text-muted-foreground flex items-center gap-1.5">
                                  <Navigation className="h-3.5 w-3.5 animate-pulse" />
                                  Calcolo distanza...
                                </span>
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                              </div>
                            ) : routeDistance.error ? (
                              <div className="flex items-center justify-between px-4 py-2.5 text-sm text-amber-600">
                                <span className="flex items-center gap-1.5">
                                  <Navigation className="h-3.5 w-3.5" />
                                  {routeDistance.error}
                                </span>
                              </div>
                            ) : kmCostDetails && kmCostDetails.distanceKm > 0 ? (
                              <>
                                <div className="flex items-center justify-between px-4 py-2 text-xs text-muted-foreground bg-muted/20">
                                  <span className="flex items-center gap-1.5">
                                    <Navigation className="h-3 w-3" />
                                    {kmCostDetails.distanceKm.toFixed(1)} km
                                    {defaultPriceList?.round_trip && (
                                      <span>(A/R = {kmCostDetails.totalKm.toFixed(1)} km)</span>
                                    )}
                                    {kmCostDetails.durationFormatted && !kmCostDetails.usedGps && (
                                      <span className="ml-1">· {kmCostDetails.durationFormatted}</span>
                                    )}
                                  </span>
                                </div>
                                {calculatedCost.kmCost > 0 && (
                                  <CostRow
                                    label={`Costo km${kmCostDetails.usedTiers ? ' (fasce)' : ''}`}
                                    value={calculatedCost.kmCost}
                                  />
                                )}
                              </>
                            ) : null}
                          </>
                        )}

                        {/* Totale imponibile */}
                        <div className="flex items-center justify-between px-4 py-3 bg-muted/30">
                          <span className="text-sm font-semibold">Imponibile</span>
                          <span className="text-sm font-bold">€{calculatedCost.totalCost.toFixed(2)}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Total with VAT */}
                {paymentAmount > 0 && (
                  <div className="rounded-xl bg-primary/5 border border-primary/15 p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Imponibile</span>
                      <span>€{paymentAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>IVA (22%)</span>
                      <span>€{(paymentAmount * 0.22).toFixed(2)}</span>
                    </div>
                    <Separator className="my-1" />
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium flex items-center gap-1.5">
                        <Euro className="h-4 w-4 text-primary" />
                        Totale da pagare
                      </span>
                      <span className="text-xl font-extrabold text-primary">
                        €{paymentAmountWithVat.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Payment method */}
                <div className="space-y-1.5">
                  <Label htmlFor="payment-method" className="text-xs">Metodo di pagamento</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger id="payment-method" className="h-10">
                      <CreditCard className="h-4 w-4 mr-2 text-muted-foreground" />
                      <SelectValue placeholder="Seleziona metodo..." />
                    </SelectTrigger>
                    <SelectContent>
                      {paymentMethods.map((method) => (
                        <SelectItem key={method.value} value={method.value}>
                          <span className="flex items-center gap-2">
                            <span>{method.icon}</span>
                            {method.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Email Payment Link */}
                {paymentMethod === "carta_online" && paymentAmount > 0 && (
                  <Card className="border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20">
                    <CardContent className="p-3 space-y-3">
                      <div className="flex items-start gap-2">
                        <Mail className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                        <div className="text-xs">
                          <p className="font-medium text-blue-800 dark:text-blue-200">Link di pagamento via Email</p>
                          <p className="text-blue-600/70 dark:text-blue-400/70 mt-0.5">
                            Inserisci l'email per inviare il link sicuro.
                          </p>
                        </div>
                      </div>

                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <Input
                          type="email"
                          placeholder="cliente@email.com"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          className="pl-9 h-9 text-sm"
                          disabled={emailSent}
                        />
                      </div>

                      <Button
                        className="w-full h-9 text-sm"
                        variant={emailSent ? "outline" : "default"}
                        onClick={handleSendPaymentLink}
                        disabled={sendingEmail || emailSent || !customerEmail}
                      >
                        {sendingEmail ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                            Invio in corso...
                          </>
                        ) : emailSent ? (
                          <>
                            <Check className="h-3.5 w-3.5 mr-1.5 text-green-600" />
                            Inviato a {customerEmail}
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5 mr-1.5" />
                            Invia link (€{paymentAmountWithVat.toFixed(2)})
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </>
        )}

        {ticketData?.total_service_cost && ticketData.total_service_cost > 0 && !isBillable && (
          <div className="flex items-center justify-between bg-muted/30 p-3 rounded-lg text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Euro className="h-4 w-4" />
              <span>Costo stimato servizio</span>
            </div>
            <span className="font-semibold">€{ticketData.total_service_cost.toFixed(2)}</span>
          </div>
        )}

      </div>

      {/* Confirm Button */}
      <div className="pt-2 pb-safe">
        {(() => {
          const minPhotos = getMinPhotosForType(ticketData?.intervention_type);
          const photosMissing = Math.max(0, minPhotos - interventionPhotos.length);
          const blockedByPhotos = photosMissing > 0;
          const hardDisabled = isLoading || loadingData || disableConfirm;
          return (
            <Button
              onClick={() => {
                if (blockedByPhotos) {
                  toast.error(
                    photosMissing === 1
                      ? "Aggiungi 1 foto per chiudere l'intervento"
                      : `Aggiungi ${photosMissing} foto per chiudere l'intervento`
                  );
                  photoSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                  return;
                }
                handleConfirm();
              }}
              disabled={hardDisabled}
              variant={blockedByPhotos ? "outline" : "default"}
              className="w-full h-12 text-base"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  Elaborazione...
                </>
              ) : blockedByPhotos ? (
                <>
                  <Camera className="h-4 w-4 mr-1.5" />
                  Aggiungi {photosMissing} foto per chiudere
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-1.5" />
                  Conferma Riepilogo
                </>
              )}
            </Button>
          );
        })()}
      </div>
    </div>
  );
}

// ─── Legacy Dialog Wrapper (backward compatibility) ───

interface TecnicoInterventionSummaryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  ticketId: string;
  onConfirm: (data: InterventionSummaryData) => void;
  isLoading?: boolean;
}

export function TecnicoInterventionSummary({
  open,
  onOpenChange,
  sessionId,
  ticketId,
  onConfirm,
  isLoading = false,
}: TecnicoInterventionSummaryProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col p-0">
        <div className="px-5 pt-5 pb-3 border-b">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-5 w-5 text-primary" />
              Riepilogo Intervento
            </DialogTitle>
            <DialogDescription className="text-xs">
              Verifica i dettagli prima di chiudere
            </DialogDescription>
          </DialogHeader>
        </div>
        <div className="overflow-y-auto flex-1 px-5 py-4">
          <InterventionSummaryContent
            sessionId={sessionId}
            ticketId={ticketId}
            onConfirm={(data) => {
              onConfirm(data);
              onOpenChange(false);
            }}
            isLoading={isLoading}
            active={open}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Reusable cost row
function CostRow({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`text-sm tabular-nums ${highlight ? 'font-semibold text-foreground' : ''}`}>
        €{value.toFixed(2)}
      </span>
    </div>
  );
}
