import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useEmployees } from "@/hooks/useEmployees";
import { useSaveTicketAssignments } from "@/hooks/useTicketAssignments";
import { useClientLocations } from "@/hooks/useClientLocations";
import { useClientContacts } from "@/hooks/useClientContacts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft, ChevronLeft, ChevronRight, Plus, Loader2, Search, Building2, Printer,
  FileText, Check, AlertTriangle, AlertCircle, Settings, Package, Wrench, Users, Sparkles, Truck, MapPin, User, ScanLine
} from "lucide-react";
import {
  Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { MachineCardMPSPreview } from "./MachineCardMPSPreview";
import { MachineCardContractPreview } from "./MachineCardContractPreview";
import { VoiceInputButton } from "./VoiceInputButton";
import { TicketBillingBanner } from "./TicketBillingBanner";
// ─── Templates (same as back-office LogWizardDialog) ─────
const LOG_TEMPLATES = [
  { id: 'guasto_generico', name: 'Guasto Generico', icon: AlertTriangle, type: 'guasto' as const, priority: 'normale' as const, subject: 'Guasto generico', description: 'La macchina presenta un malfunzionamento.', color: 'text-orange-500 bg-orange-500/10 border-orange-500/30' },
  { id: 'fermo_macchina', name: 'Fermo Macchina', icon: AlertCircle, type: 'guasto' as const, priority: 'fermo_macchina' as const, subject: 'Fermo macchina - intervento urgente', description: 'La macchina è completamente ferma e non operativa.', color: 'text-red-500 bg-red-500/10 border-red-500/30' },
  { id: 'manutenzione', name: 'Manutenzione', icon: Settings, type: 'manutenzione' as const, priority: 'bassa' as const, subject: 'Manutenzione programmata', description: 'Intervento di manutenzione ordinaria programmata.', color: 'text-blue-500 bg-blue-500/10 border-blue-500/30' },
  { id: 'toner', name: 'Toner', icon: Package, type: 'manutenzione' as const, priority: 'normale' as const, subject: 'Richiesta sostituzione toner', description: 'Necessaria sostituzione toner esaurito.', color: 'text-purple-500 bg-purple-500/10 border-purple-500/30' },
  { id: 'inceppamento', name: 'Inceppamento', icon: Wrench, type: 'guasto' as const, priority: 'alta' as const, subject: 'Inceppamento carta ricorrente', description: 'La macchina presenta frequenti inceppamenti carta.', color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' },
  { id: 'qualita', name: 'Qualità Stampa', icon: Printer, type: 'guasto' as const, priority: 'normale' as const, subject: 'Problemi qualità stampa', description: 'La qualità di stampa non è soddisfacente.', color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/30' },
  { id: 'scansione', name: 'Problemi Scansione', icon: ScanLine, type: 'guasto' as const, priority: 'normale' as const, subject: 'Problemi di scansione', description: 'La macchina non esegue correttamente le scansioni o non invia i file.', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30' },
  { id: 'stampa', name: 'Problemi Stampa', icon: Printer, type: 'guasto' as const, priority: 'alta' as const, subject: 'Problemi di stampa', description: 'La macchina non stampa o presenta errori durante la stampa.', color: 'text-rose-500 bg-rose-500/10 border-rose-500/30' },
];

type WizardStep = 'client' | 'machine' | 'type' | 'details' | 'review';
const STEPS: { key: WizardStep; label: string; icon: React.ElementType }[] = [
  { key: 'client', label: 'Cliente', icon: Building2 },
  { key: 'machine', label: 'Macchina', icon: Printer },
  { key: 'type', label: 'Tipo', icon: FileText },
  { key: 'details', label: 'Dettagli', icon: Settings },
  { key: 'review', label: 'Conferma', icon: Check },
];

const interventionTypes = [
  { value: "on_site", label: "On-site (presso cliente)" },
  { value: "remote", label: "Da Remoto" },
];

export function TecnicoNewTicket() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const { data: employee } = useCurrentEmployee();
  const { data: employees = [] } = useEmployees();
  const saveAssignments = useSaveTicketAssignments();

  const companyId = currentCompany?.id || employee?.company_id || null;

  const [step, setStep] = useState<WizardStep>('client');
  const [clientId, setClientId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [ticketType, setTicketType] = useState("guasto");
  const [priority, setPriority] = useState("normale");
  const [interventionType, setInterventionType] = useState("on_site");
  const [billable, setBillable] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [secondaryTechIds, setSecondaryTechIds] = useState<string[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [requesterPhone, setRequesterPhone] = useState("");
  const [isClassifyingAI, setIsClassifyingAI] = useState(false);
  const [originalTemplateSubject, setOriginalTemplateSubject] = useState<string | null>(null);

  const stepIndex = STEPS.findIndex(s => s.key === step);

  // Fetch clients by name/vat/sign
  const { data: clientsByName = [], isLoading: isLoadingClients } = useQuery({
    queryKey: ["tecnico_clients", companyId, clientSearch],
    queryFn: async () => {
      let query = supabase
        .from("clients")
        .select("id, company_name, installation_address, business_sign, vat_number, client_locations(id, location_name, address, city, province)")
        .eq("company_id", companyId!)
        .eq("status", "attivo")
        .order("company_name")
        .limit(20);
      if (clientSearch) query = query.or(`company_name.ilike.%${clientSearch}%,business_sign.ilike.%${clientSearch}%,vat_number.ilike.%${clientSearch}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  // Fetch clients by location address/city
  const { data: locationMatches = [] } = useQuery({
    queryKey: ["tecnico_clients_by_location", companyId, clientSearch],
    queryFn: async () => {
      const { data: locs } = await supabase
        .from("client_locations")
        .select("client_id")
        .or(`address.ilike.%${clientSearch}%,city.ilike.%${clientSearch}%`)
        .limit(20);
      if (!locs || locs.length === 0) return [];
      const clientIds = [...new Set(locs.map(l => l.client_id))];
      const { data, error } = await supabase
        .from("clients")
        .select("id, company_name, installation_address, business_sign, vat_number, client_locations(id, location_name, address, city, province)")
        .in("id", clientIds)
        .eq("company_id", companyId!)
        .eq("status", "attivo")
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId && clientSearch.length >= 2,
  });

  // Fetch clients by machine serial number
  const { data: machineMatches = [], isLoading: isLoadingMachineSearch } = useQuery({
    queryKey: ["tecnico_machines_search", companyId, clientSearch],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("machines")
        .select("id, serial_number, brand, model, client_id, client:clients!machines_client_id_fkey(id, company_name, installation_address)")
        .eq("company_id", companyId!)
        .ilike("serial_number", `%${clientSearch}%`)
        .limit(10);
      if (error) throw error;
      return (data || []).filter((m: any) => m.client);
    },
    enabled: !!companyId && clientSearch.length >= 2,
  });

  // Combine results: clients by name + by location + by serial, deduped
  const clients = useMemo(() => {
    const byName = clientsByName.map(c => ({ ...c, matchedMachine: null as null | { id: string; serial_number: string; brand: string; model: string } }));
    const nameIds = new Set(byName.map(c => c.id));
    
    // Add location matches
    for (const c of locationMatches) {
      if (!nameIds.has(c.id)) {
        nameIds.add(c.id);
        byName.push({ ...c, matchedMachine: null });
      }
    }
    
    // Add serial matches
    const bySerial: typeof byName = [];
    for (const m of machineMatches) {
      const client = (m as any).client;
      if (client && !nameIds.has(client.id)) {
        nameIds.add(client.id);
        bySerial.push({
          id: client.id,
          company_name: client.company_name,
          installation_address: client.installation_address,
          business_sign: null,
          vat_number: null,
          client_locations: [],
          matchedMachine: { id: m.id, serial_number: m.serial_number, brand: m.brand || '', model: m.model || '' },
        });
      }
    }
    return [...byName, ...bySerial];
  }, [clientsByName, locationMatches, machineMatches]);

  // Fetch machines for selected client
  const { data: machines } = useQuery({
    queryKey: ["tecnico_machines", clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("machines")
        .select("id, brand, model, serial_number, client_location_id, warranty_id, warranty_end_date, warranty_type")
        .eq("client_id", clientId)
        .in("status", ["attiva", "in_magazzino"])
        .order("brand");
      if (error) throw error;
      return data;
    },
    enabled: !!clientId,
  });

  // Fetch locations & contacts for selected client
  const { data: locations = [] } = useClientLocations(clientId || undefined);
  const { data: contacts = [] } = useClientContacts(clientId || undefined);

  // Auto-select location: single location, or machine's location
  useEffect(() => {
    if (!clientId) {
      setSelectedLocationId("");
      setRequesterName("");
      setRequesterPhone("");
      return;
    }
    if (locations.length === 1) {
      setSelectedLocationId(locations[0].id);
    } else if (machineId) {
      const machine = machines?.find(m => m.id === machineId);
      if (machine?.client_location_id) {
        setSelectedLocationId(machine.client_location_id);
      }
    }
  }, [clientId, locations, machineId, machines]);

  // Auto-select primary contact
  useEffect(() => {
    if (contacts.length > 0 && !requesterName) {
      const primary = contacts.find(c => c.is_primary) || contacts[0];
      setRequesterName(`${primary.first_name} ${primary.last_name}`);
      setRequesterPhone(primary.phone || primary.mobile || "");
    }
  }, [contacts]);

  // Fetch active company vehicles
  const showVehicleSelector = interventionType === 'on_site';
  const { data: vehicles = [] } = useQuery({
    queryKey: ["company_vehicles_active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_vehicles")
        .select("id, license_plate, brand, model, assigned_employee_id")
        .eq("company_id", companyId!)
        .eq("status", "attivo")
        .order("license_plate");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId && showVehicleSelector,
  });

  // Auto-select vehicle assigned to current employee
  useEffect(() => {
    if (!vehicleId && vehicles.length > 0 && employee?.id) {
      const assignedVehicle = vehicles.find(v => v.assigned_employee_id === employee.id);
      if (assignedVehicle) {
        setVehicleId(assignedVehicle.id);
      }
    }
  }, [vehicles, employee?.id]);

  const technicians = employees.filter(e =>
    (e.is_technician === true || e.company_role === 'tecnico' || e.job_title?.toLowerCase().includes('tecnico')) && e.id !== employee?.id
  );

  const toggleSecondaryTech = (techId: string) => {
    setSecondaryTechIds(prev =>
      prev.includes(techId) ? prev.filter(id => id !== techId) : [...prev, techId]
    );
  };

  const createTicket = useMutation({
    mutationFn: async () => {
      // Auto-find active contract for the selected machine
      let contractId: string | null = null;
      if (machineId) {
        const { data: contractMachines } = await supabase
          .from("contract_machines")
          .select("contract_id, contracts!inner(id, status)")
          .eq("machine_id", machineId)
          .eq("contracts.status", "attivo")
          .limit(1);
        if (contractMachines && contractMachines.length > 0) {
          contractId = contractMachines[0].contract_id;
        } else {
          // Fallback: check legacy single-machine contract field
          const { data: legacyContracts } = await supabase
            .from("contracts")
            .select("id")
            .eq("machine_id", machineId)
            .eq("status", "attivo")
            .limit(1);
          if (legacyContracts && legacyContracts.length > 0) {
            contractId = legacyContracts[0].id;
          }
        }
      }

      // Fallback: cerca contratti carnet_ore attivi per il cliente (senza macchina specifica)
      if (!contractId && clientId) {
        const { data: carnetContracts } = await supabase
          .from("contracts")
          .select("id")
          .eq("client_id", clientId)
          .eq("contract_type", "carnet_ore")
          .eq("status", "attivo")
          .is("machine_id", null)
          .limit(1);
        if (carnetContracts && carnetContracts.length > 0) {
          contractId = carnetContracts[0].id;
        }
      }

      const ticketData: Record<string, unknown> = {
        subject,
        description: description || null,
        ticket_type: ticketType,
        priority,
        intervention_type: interventionType,
        billable: contractId ? false : billable,
        client_id: clientId || null,
        machine_id: machineId || null,
        contract_id: contractId,
        company_id: companyId!,
        assigned_to: employee?.id || null,
        status: "assegnato",
        channel: "tecnico_app",
        vehicle_id: (showVehicleSelector && vehicleId) ? vehicleId : null,
        client_location_id: selectedLocationId || null,
        requester_name: requesterName || null,
        requester_phone: requesterPhone || null,
      };
      const { data, error } = await supabase
        .from("tickets")
        .insert(ticketData as never)
        .select("id")
        .single();
      if (error) throw error;

      // Save multi-tech assignments if any
      if (secondaryTechIds.length > 0 && employee?.id) {
        await saveAssignments.mutateAsync({
          ticketId: data.id,
          primaryEmployeeId: employee.id,
          secondaryEmployeeIds: secondaryTechIds,
        });
      }

      return data;
    },
    onSuccess: (data) => {
      toast.success("Ticket creato con successo");
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      navigate(`/tecnico/ticket/${data.id}`);
    },
    onError: (error) => {
      console.error("Error creating ticket:", error);
      toast.error("Errore nella creazione del ticket");
    },
  });

  const canProceed = () => {
    switch (step) {
      case 'client': return !!clientId;
      case 'machine': return true; // optional
      case 'type': return !!subject;
      case 'details': return true;
      case 'review': return !!subject;
    }
  };

  const goNext = () => {
    if (stepIndex < STEPS.length - 1) setStep(STEPS[stepIndex + 1].key);
  };
  const goBack = () => {
    if (stepIndex > 0) setStep(STEPS[stepIndex - 1].key);
    else navigate("/tecnico");
  };

  const checkContractAndSetBilling = useCallback(async () => {
    // Contract types that cover assistance
    const COVERED_TYPES = ["full_service", "noleggio", "assistenza", "carnet_ore", "assistenza_firewall"] as const;
    type ContractType = "assistenza" | "carnet_ore" | "full_service" | "noleggio" | "noleggio_computer" | "noleggio_diretto" | "noleggio_finanziato" | "pay_per_copy" | "assistenza_firewall";
    const coveredFilter: ContractType[] = [...COVERED_TYPES];

    // Check warranty first
    if (machineId) {
      const selMachine = machines?.find(m => m.id === machineId);
      if (selMachine?.warranty_id && selMachine?.warranty_end_date && new Date(selMachine.warranty_end_date) > new Date()) {
        // Warranty active — default to not billable (hardware), AI will refine
        setBillable(false);
        toast.success("Macchina in garanzia — intervento hardware coperto", {
          description: `Garanzia ${selMachine.warranty_type || "attiva"} fino al ${new Date(selMachine.warranty_end_date).toLocaleDateString("it-IT")}`,
        });
        return;
      }
    }

    // Check contract_machines junction
    if (machineId) {
      const { data: cmData } = await supabase
        .from("contract_machines")
        .select("contracts!inner(id, contract_type, status)")
        .eq("machine_id", machineId)
        .is("end_date", null)
        .limit(1);
      if (cmData && cmData.length > 0) {
        const c = (cmData[0] as any).contracts;
        if (c && ["attivo", "bozza"].includes(c.status) && (COVERED_TYPES as readonly string[]).includes(c.contract_type)) {
          setBillable(false);
          toast.success("Macchina in contratto — intervento coperto", {
            description: c.contract_type === "carnet_ore" ? "Minuti scalati dal carnet" : `Contratto ${c.contract_type}`,
          });
          return;
        }
      }
      // Legacy contracts.machine_id — only covered types
      const { data: legacy } = await supabase
        .from("contracts")
        .select("id, contract_type")
        .eq("machine_id", machineId)
        .in("status", ["attivo", "bozza"])
        .in("contract_type", coveredFilter)
        .limit(1)
        .maybeSingle();
      if (legacy) {
        setBillable(false);
        toast.success("Macchina in contratto — intervento coperto", {
          description: legacy.contract_type === "carnet_ore" ? "Minuti scalati dal carnet" : `Contratto ${legacy.contract_type}`,
        });
        return;
      }
    }
    // Client-level carnet
    if (clientId) {
      const { data: carnet } = await supabase
        .from("contracts")
        .select("id, contract_number")
        .eq("client_id", clientId)
        .eq("contract_type", "carnet_ore")
        .eq("status", "attivo")
        .is("machine_id", null)
        .limit(1)
        .maybeSingle();
      if (carnet) {
        setBillable(false);
        toast.success("Cliente con Carnet Ore — minuti scalati dal carnet", {
          description: `Contratto ${carnet.contract_number || 'Carnet'}`,
        });
        return;
      }
    }
    // No covering contract found
    setBillable(true);
    toast.warning("Nessun contratto di assistenza attivo — intervento a pagamento");
  }, [machineId, clientId, machines]);

  const applyTemplate = async (t: typeof LOG_TEMPLATES[0]) => {
    if (selectedTemplate === t.id) {
      setSelectedTemplate(null);
      setOriginalTemplateSubject(null);
      return;
    }
    setSelectedTemplate(t.id);
    setSubject(t.subject);
    setDescription(t.description);
    setTicketType(t.type);
    setPriority(t.priority);
    setOriginalTemplateSubject(t.subject);
    // Auto-detect billing
    await checkContractAndSetBilling();
  };

  const classifyWithAI = async () => {
    if (!subject.trim()) return;
    setIsClassifyingAI(true);
    try {
      // Check if machine has active warranty
      const selMachine = machines?.find(m => m.id === machineId);
      const warrantyActive = !!(selMachine?.warranty_id && selMachine?.warranty_end_date && new Date(selMachine.warranty_end_date) > new Date());
      const warrantyType = selMachine?.warranty_type || null;

      const { data, error } = await supabase.functions.invoke("classify-ticket-billing", {
        body: { subject, description, contractType: billable ? null : "contratto_attivo", warrantyActive, warrantyType },
      });
      if (error) throw error;
      if (data?.billable !== undefined) {
        setBillable(data.billable);
        toast[data.billable ? "warning" : "success"](
          data.billable ? "AI: Intervento a pagamento" : "AI: Intervento coperto dal contratto",
          { description: data.reason }
        );
      }
    } catch (e) {
      console.error("AI classify error:", e);
      toast.error("Errore nell'analisi AI");
    } finally {
      setIsClassifyingAI(false);
    }
  };

  const selectedClient = clients?.find(c => c.id === clientId);
  const selectedMachine = machines?.find(m => m.id === machineId);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b">
        <div className="px-4 pt-3 pb-1">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/tecnico" className="text-xs">Tecnico</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="text-xs">Nuovo Ticket</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="flex items-center gap-3 px-4 pb-3">
          <Button variant="ghost" size="icon" onClick={goBack}>
            {stepIndex > 0 ? <ChevronLeft className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
          </Button>
          <div className="flex-1">
            <h1 className="font-semibold text-lg">Nuovo Ticket</h1>
            <p className="text-xs text-muted-foreground">
              Passo {stepIndex + 1} di {STEPS.length} — {STEPS[stepIndex].label}
            </p>
          </div>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2 px-4 pb-3">
          {STEPS.map((s, i) => (
            <div key={s.key} className={cn(
              "h-1.5 flex-1 rounded-full transition-all",
              i < stepIndex ? "bg-primary" : i === stepIndex ? "bg-primary/60" : "bg-muted"
            )} />
          ))}
        </div>
      </div>

      <ScrollArea className="h-[calc(100vh-130px)]">
        <div className="p-4 space-y-4">
          {/* Billing Banner - visible from step 2 onwards */}
          {stepIndex >= 1 && clientId && (
            <TicketBillingBanner
              clientId={clientId}
              machineId={machineId}
              billable={billable}
              interventionType={interventionType}
            />
          )}

          {/* Step 1: Client */}
          {step === 'client' && (
            <div className="space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                 <Input
                   value={clientSearch}
                   onChange={(e) => setClientSearch(e.target.value)}
                   placeholder="Cerca cliente o matricola..."
                   className="pl-10"
                 />
              </div>
              {(isLoadingClients || isLoadingMachineSearch) && clientSearch && (
                <div className="flex items-center justify-center py-8 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  <span className="text-sm">Ricerca in corso...</span>
                </div>
              )}
              {!isLoadingClients && clients && clients.length > 0 && (
                <div className="space-y-2">
                  {clients.map((client) => (
                    <Card
                      key={client.id}
                      className={cn(
                        "cursor-pointer transition-all",
                        clientId === client.id ? "ring-2 ring-primary bg-primary/5" : "hover:bg-muted/50"
                      )}
                     onClick={() => {
                       setClientId(client.id);
                       if (client.matchedMachine) {
                         setMachineId(client.matchedMachine.id);
                         setStep('machine');
                       } else {
                         setMachineId("");
                       }
                     }}
                     >
                      <CardContent className="p-3">
                          <p className="font-medium text-sm">{client.company_name}</p>
                          {client.business_sign && client.business_sign !== client.company_name && (
                            <p className="text-[11px] text-muted-foreground italic">{client.business_sign}</p>
                          )}
                          {client.vat_number && (
                            <p className="text-[10px] font-mono text-muted-foreground">P.IVA {client.vat_number}</p>
                          )}
                          {client.matchedMachine && (
                            <div className="flex items-center gap-1 mt-1">
                              <Badge variant="outline" className="text-[10px] font-mono">
                                <Printer className="h-3 w-3 mr-1" />
                                {client.matchedMachine.serial_number} — {client.matchedMachine.brand} {client.matchedMachine.model}
                              </Badge>
                            </div>
                          )}
                          {client.client_locations && client.client_locations.length > 0 && (
                            <div className="mt-1 space-y-0.5">
                              {client.client_locations.slice(0, 3).map((loc: any) => (
                                <div key={loc.id} className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                  <MapPin className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {loc.location_name ? `${loc.location_name} — ` : ""}{loc.address}{loc.city ? `, ${loc.city}` : ""}{loc.province ? ` (${loc.province})` : ""}
                                  </span>
                                </div>
                              ))}
                              {client.client_locations.length > 3 && (
                                <p className="text-[9px] text-muted-foreground pl-4">+{client.client_locations.length - 3} altre sedi</p>
                              )}
                            </div>
                          )}
                          {!client.matchedMachine && (!client.client_locations || client.client_locations.length === 0) && client.installation_address && (
                            <p className="text-xs text-muted-foreground line-clamp-1">{client.installation_address}</p>
                          )}
                        </CardContent>
                    </Card>
                  ))}
                </div>
              )}
              {!isLoadingClients && clients && clients.length === 0 && clientSearch && (
                <p className="text-sm text-muted-foreground text-center py-8">Nessun cliente trovato per "{clientSearch}"</p>
              )}
              {!companyId && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 rounded-lg p-3">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Contesto azienda non disponibile. Contatta l'amministratore.
                </div>
              )}
            </div>
          )}

          {/* Step 2: Machine */}
          {step === 'machine' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Seleziona la macchina per <span className="font-medium text-foreground">{selectedClient?.company_name}</span>
              </p>
              {machines && machines.length > 0 ? (
                <div className="space-y-2">
                  {machines.map((machine) => (
                    <Card
                      key={machine.id}
                      className={cn(
                        "cursor-pointer transition-all",
                        machineId === machine.id ? "ring-2 ring-primary bg-primary/5" : "hover:bg-muted/50"
                      )}
                      onClick={() => setMachineId(machine.id)}
                    >
                      <CardContent className="p-3">
                        <p className="font-medium text-sm">{machine.brand} {machine.model}</p>
                        {machine.serial_number && (
                          <p className="text-xs text-muted-foreground">S/N: {machine.serial_number}</p>
                        )}
                        <MachineCardMPSPreview
                          machineId={machine.id}
                          machineBrand={machine.brand}
                          machineModel={machine.model}
                        />
                        <MachineCardContractPreview machineId={machine.id} />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">Nessuna macchina trovata</p>
              )}
              <button
                className="w-full flex items-center justify-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors py-2 mt-2"
                onClick={async () => {
                  if (clientId) {
                    const { data: carnet } = await supabase
                      .from("contracts")
                      .select("id, contract_number")
                      .eq("client_id", clientId)
                      .eq("contract_type", "carnet_ore")
                      .eq("status", "attivo")
                      .is("machine_id", null)
                      .limit(1)
                      .maybeSingle();
                    if (carnet) {
                      setBillable(false);
                      toast.success("Cliente con Carnet Ore attivo — intervento in contratto", {
                        description: `Contratto ${carnet.contract_number || 'Carnet'}`,
                      });
                    } else {
                      setBillable(true);
                      toast.warning("Nessun contratto attivo — intervento a pagamento", {
                        description: "Nessuna macchina selezionata e nessun carnet ore trovato",
                      });
                    }
                  } else {
                    setBillable(true);
                  }
                  goNext();
                }}
              >
                <AlertTriangle className="h-3 w-3" />
                Salta — nessuna macchina →
              </button>
            </div>
          )}

          {/* Step 3: Type (templates) */}
          {step === 'type' && (
            <div className="space-y-4">
              <p className="text-sm font-medium flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Template rapidi
              </p>
              <div className="grid grid-cols-2 gap-2">
                {LOG_TEMPLATES.map((t) => {
                  const Icon = t.icon;
                  const isSelected = selectedTemplate === t.id;
                  return (
                    <Card
                      key={t.id}
                      className={cn(
                        "cursor-pointer transition-all border-2",
                        isSelected ? "ring-2 ring-primary border-primary" : t.color
                      )}
                      onClick={() => applyTemplate(t)}
                    >
                      <CardContent className="p-3 text-center">
                        <Icon className="h-6 w-6 mx-auto mb-1" />
                        <p className="text-xs font-medium">{t.name}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <div className="space-y-3 pt-2">
                <div className="space-y-1.5">
                  <Label className="text-xs">Oggetto *</Label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Descrivi brevemente il problema..."
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Descrizione</Label>
                    <VoiceInputButton
                      size="sm"
                      label="Detta"
                      onTranscribed={(text) =>
                        setDescription((prev) => (prev ? `${prev}\n${text}` : text))
                      }
                    />
                  </div>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Dettagli aggiuntivi..."
                    rows={3}
                  />
                </div>

                {/* AI Classify button - visible when subject is modified from template */}
                {subject.trim() && originalTemplateSubject && subject !== originalTemplateSubject && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                    disabled={isClassifyingAI}
                    onClick={classifyWithAI}
                  >
                    {isClassifyingAI ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Analizza fatturazione con AI
                  </Button>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tipo</Label>
                    <Select value={ticketType} onValueChange={setTicketType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="guasto">Guasto</SelectItem>
                        <SelectItem value="manutenzione">Manutenzione</SelectItem>
                        <SelectItem value="installazione">Installazione</SelectItem>
                        <SelectItem value="consulenza">Consulenza</SelectItem>
                        <SelectItem value="consegna_toner">Consegna toner</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Priorità</Label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bassa">Bassa</SelectItem>
                        <SelectItem value="normale">Normale</SelectItem>
                        <SelectItem value="alta">Alta</SelectItem>
                        <SelectItem value="fermo_macchina">Fermo Macchina</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Details */}
          {step === 'details' && (
            <div className="space-y-4">
              {/* Location selector */}
              {locations.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    Sede
                  </Label>
                  <Select value={selectedLocationId} onValueChange={setSelectedLocationId}>
                    <SelectTrigger><SelectValue placeholder="Seleziona sede..." /></SelectTrigger>
                    <SelectContent>
                      {locations.map((loc) => (
                        <SelectItem key={loc.id} value={loc.id}>
                          {loc.location_name || loc.address || "Sede"}{loc.city ? ` — ${loc.city}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedLocationId && (() => {
                    const loc = locations.find(l => l.id === selectedLocationId);
                    if (!loc) return null;
                    const fullAddress = [loc.address, loc.postal_code, loc.city, loc.province].filter(Boolean).join(", ");
                    return fullAddress ? (
                      <p className="text-xs text-muted-foreground mt-1 pl-1">{fullAddress}</p>
                    ) : null;
                  })()}
                </div>
              )}

              {/* Contact selector */}
              {contacts.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    Referente
                  </Label>
                  <Select
                    value={contacts.find(c => `${c.first_name} ${c.last_name}` === requesterName)?.id || ""}
                    onValueChange={(contactId) => {
                      const contact = contacts.find(c => c.id === contactId);
                      if (contact) {
                        setRequesterName(`${contact.first_name} ${contact.last_name}`);
                        setRequesterPhone(contact.phone || contact.mobile || "");
                      }
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Seleziona referente..." /></SelectTrigger>
                    <SelectContent>
                      {contacts.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.first_name} {c.last_name}{c.role ? ` (${c.role})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {(() => {
                    const contact = contacts.find(c => `${c.first_name} ${c.last_name}` === requesterName);
                    if (!contact) return null;
                    const details = [
                      contact.mobile && `📱 ${contact.mobile}`,
                      contact.phone && contact.phone !== contact.mobile && `📞 ${contact.phone}`,
                      contact.email && `✉️ ${contact.email}`,
                    ].filter(Boolean);
                    return details.length > 0 ? (
                      <p className="text-xs text-muted-foreground mt-1 pl-1">{details.join(" · ")}</p>
                    ) : null;
                  })()}
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs">Tipo Intervento</Label>
                <Select value={interventionType} onValueChange={setInterventionType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {interventionTypes.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
              </Select>
              </div>

              {/* Vehicle selector - only for on_site / laboratory */}
              {showVehicleSelector && (
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <Truck className="h-3.5 w-3.5" />
                    Automezzo
                  </Label>
                  <Select value={vehicleId} onValueChange={setVehicleId}>
                    <SelectTrigger><SelectValue placeholder="Seleziona automezzo..." /></SelectTrigger>
                    <SelectContent>
                      {vehicles.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.license_plate} — {v.brand} {v.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <Label htmlFor="billable" className="text-sm font-medium">A pagamento</Label>
                  <p className="text-xs text-muted-foreground">Attiva se l'intervento è fatturabile</p>
                </div>
                <Switch id="billable" checked={billable} onCheckedChange={setBillable} />
              </div>

              {/* Secondary Technicians */}
              <div className="space-y-2">
                <Label className="text-xs flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Tecnici Aggiuntivi (opzionale)
                </Label>
                <p className="text-xs text-muted-foreground">Seleziona altri tecnici che parteciperanno all'intervento</p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {technicians.map((tech) => {
                    const isSelected = secondaryTechIds.includes(tech.id);
                    return (
                      <div
                        key={tech.id}
                        onClick={() => toggleSecondaryTech(tech.id)}
                        className={cn(
                          "flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-colors",
                          isSelected ? "bg-primary/5 border-primary" : "hover:bg-muted/50"
                        )}
                      >
                        <span className="text-sm">{tech.first_name} {tech.last_name}</span>
                        {isSelected && <Badge variant="secondary" className="text-[10px]">Secondario</Badge>}
                      </div>
                    );
                  })}
                  {technicians.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-2">Nessun altro tecnico disponibile</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Review */}
          {step === 'review' && (
            <div className="space-y-4">
              <div className="text-center mb-4">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <Check className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-semibold">Riepilogo</h3>
              </div>
              <Card>
                <CardContent className="p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Cliente</span>
                    <span className="font-medium">{selectedClient?.company_name || "—"}</span>
                  </div>
                  {selectedMachine && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Macchina</span>
                      <span className="font-medium">{selectedMachine.brand} {selectedMachine.model}</span>
                    </div>
                  )}
                  {selectedLocationId && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Sede</span>
                      <span className="font-medium">{locations.find(l => l.id === selectedLocationId)?.location_name || locations.find(l => l.id === selectedLocationId)?.address || "—"}</span>
                    </div>
                  )}
                  {requesterName && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Referente</span>
                      <span className="font-medium">{requesterName}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Oggetto</span>
                    <span className="font-medium line-clamp-1 max-w-[60%] text-right">{subject}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tipo</span>
                    <span className="capitalize">{ticketType}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Priorità</span>
                    <span className="capitalize">{{ bassa: 'Bassa', normale: 'Normale', alta: 'Alta', fermo_macchina: 'Fermo Macchina' }[priority] || priority}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Intervento</span>
                    <span>{interventionTypes.find(t => t.value === interventionType)?.label}</span>
                  </div>
                  {showVehicleSelector && vehicleId && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Automezzo</span>
                      <span className="font-medium">
                        {(() => {
                          const v = vehicles.find(v => v.id === vehicleId);
                          return v ? `${v.license_plate} — ${v.brand} ${v.model}` : '—';
                        })()}
                      </span>
                    </div>
                  )}
                  {secondaryTechIds.length > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tecnici agg.</span>
                      <span>{secondaryTechIds.length} tecnico/i</span>
                    </div>
                  )}
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between text-sm items-center">
                      <span className="text-muted-foreground">Fatturazione</span>
                      <span>{billable ? (
                        <Badge className="bg-amber-500/20 text-amber-700 border-amber-500/30 text-[10px]">A pagamento</Badge>
                      ) : (
                        <Badge className="bg-emerald-500/20 text-emerald-700 border-emerald-500/30 text-[10px]">In contratto</Badge>
                      )}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex gap-3 pt-4 pb-safe">
            {step !== 'review' ? (
              <Button
                className="flex-1 h-12"
                disabled={!canProceed()}
                onClick={goNext}
              >
                Avanti
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button
                className="flex-1 h-14"
                disabled={createTicket.isPending || !subject.trim()}
                onClick={() => createTicket.mutate()}
              >
                {createTicket.isPending ? (
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                ) : (
                  <Plus className="h-5 w-5 mr-2" />
                )}
                Crea Ticket
              </Button>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
