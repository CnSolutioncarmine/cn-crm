import { useState, useEffect, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter 
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  ChevronRight, 
  ChevronLeft,
  Building2, 
  Printer, 
  FileText,
  User,
  AlertTriangle,
  Check,
  Loader2,
  QrCode,
  Zap,
  Wrench,
  Settings,
  Phone,
  Mail,
  Plus,
  Search,
  Hash,
  UserPlus,
  Users,
  Sparkles,
  CircleDot,
  Send,
  Clock,
  Package,
  AlertCircle,
  HelpCircle,
  Keyboard,
  MapPin,
  Truck
} from "lucide-react";
import { MachineFormDialog } from "@/components/macchine/MachineFormDialog";
import { MPSDataDisplay } from "@/components/ticket/MPSDataDisplay";
import { BillingClassInfo } from "@/components/ticket/BillingClassInfo";
import { InterventionLocationSelect, type InterventionLocation } from "@/components/ticket/InterventionLocationSelect";
import { ClientBlockAlert, ClientBlockBadge } from "@/components/clienti/ClientBlockAlert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useClients } from "@/hooks/useClients";
import { useMachinesByClient, useMachines } from "@/hooks/useMachines";
import { useContractsByClient } from "@/hooks/useContracts";
import { useEmployees } from "@/hooks/useEmployees";
import { useCreateLog } from "@/hooks/useLogs";
import { useClientContacts, useCreateClientContact, type ClientContact } from "@/hooks/useClientContacts";
import { useClientLocations } from "@/hooks/useClientLocations";
import { useSaveTicketAssignments } from "@/hooks/useTicketAssignments";
import type { TicketType, TicketPriority } from "@/hooks/useTickets";

interface LogWizardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedClientId?: string;
  preselectedMachineId?: string;
  fromQRScan?: boolean;
  preselectedTechId?: string;
  preselectedDate?: string;
  preselectedTime?: string;
  initialStatus?: string;
}

type WizardStep = 'client' | 'machine' | 'type' | 'details' | 'review';

interface LogTemplate {
  id: string;
  name: string;
  icon: React.ElementType;
  type: TicketType;
  priority: TicketPriority;
  subject: string;
  description: string;
  color: string;
  shortcut?: string;
}

const LOG_TEMPLATES: LogTemplate[] = [
  {
    id: 'guasto_generico',
    name: 'Guasto Generico',
    icon: AlertTriangle,
    type: 'guasto',
    priority: 'normale',
    subject: 'Guasto generico',
    description: 'La macchina presenta un malfunzionamento.',
    color: 'text-orange-500 bg-orange-500/10 border-orange-500/30 hover:bg-orange-500/20',
    shortcut: '1',
  },
  {
    id: 'fermo_macchina',
    name: 'Fermo Macchina',
    icon: AlertCircle,
    type: 'guasto',
    priority: 'fermo_macchina',
    subject: 'Fermo macchina - intervento urgente',
    description: 'La macchina è completamente ferma e non operativa.',
    color: 'text-red-500 bg-red-500/10 border-red-500/30 hover:bg-red-500/20',
    shortcut: '2',
  },
  {
    id: 'manutenzione_programmata',
    name: 'Manutenzione',
    icon: Settings,
    type: 'manutenzione',
    priority: 'bassa',
    subject: 'Manutenzione programmata',
    description: 'Intervento di manutenzione ordinaria programmata.',
    color: 'text-blue-500 bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20',
    shortcut: '3',
  },
  {
    id: 'sostituzione_toner',
    name: 'Toner',
    icon: Package,
    type: 'manutenzione',
    priority: 'normale',
    subject: 'Richiesta sostituzione toner',
    description: 'Necessaria sostituzione toner esaurito.',
    color: 'text-purple-500 bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20',
    shortcut: '4',
  },
  {
    id: 'inceppamento',
    name: 'Inceppamento',
    icon: Wrench,
    type: 'guasto',
    priority: 'alta',
    subject: 'Inceppamento carta ricorrente',
    description: 'La macchina presenta frequenti inceppamenti carta.',
    color: 'text-amber-500 bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20',
    shortcut: '5',
  },
  {
    id: 'qualita_stampa',
    name: 'Qualità Stampa',
    icon: Printer,
    type: 'guasto',
    priority: 'normale',
    subject: 'Problemi qualità stampa',
    description: 'La qualità di stampa non è soddisfacente.',
    color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/30 hover:bg-cyan-500/20',
    shortcut: '6',
  },
];

const WIZARD_STEPS: { key: WizardStep; label: string; shortLabel: string; icon: React.ElementType }[] = [
  { key: 'client', label: 'Cliente', shortLabel: 'Cliente', icon: Building2 },
  { key: 'machine', label: 'Macchina', shortLabel: 'MIF', icon: Printer },
  { key: 'type', label: 'Tipo Intervento', shortLabel: 'Tipo', icon: FileText },
  { key: 'details', label: 'Dettagli', shortLabel: 'Info', icon: User },
  { key: 'review', label: 'Conferma', shortLabel: 'OK', icon: Check },
];

export function LogWizardDialog({ 
  open, 
  onOpenChange, 
  preselectedClientId,
  preselectedMachineId,
  fromQRScan = false,
  preselectedTechId,
  preselectedDate,
  preselectedTime,
  initialStatus,
}: LogWizardDialogProps) {
  const [currentStep, setCurrentStep] = useState<WizardStep>('client');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [selectedMachineId, setSelectedMachineId] = useState<string>('');
  const [selectedTemplate, setSelectedTemplate] = useState<LogTemplate | null>(null);
  const [serialSearch, setSerialSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [showSerialResults, setShowSerialResults] = useState(false);
  const [showClientResults, setShowClientResults] = useState(false);
  const [showNewMachineDialog, setShowNewMachineDialog] = useState(false);
  const [showNewContactForm, setShowNewContactForm] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [newContact, setNewContact] = useState({ first_name: '', last_name: '', phone: '', email: '' });
  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    ticket_type: 'guasto' as TicketType,
    priority: 'normale' as TicketPriority,
    requester_name: '',
    requester_phone: '',
    requester_email: '',
    assigned_to: '',
    notes: '',
    intervention_location: 'on_site' as InterventionLocation,
  });
  const [selectedContractId, setSelectedContractId] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [secondaryTechIds, setSecondaryTechIds] = useState<string[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [appointmentDate, setAppointmentDate] = useState<string>('');
  const [appointmentTime, setAppointmentTime] = useState<string>('');

  const { data: clients = [] } = useClients();
  const { data: allMachines = [] } = useMachines();
  const { data: machines = [] } = useMachinesByClient(selectedClientId || null);
  const { data: contracts = [] } = useContractsByClient(selectedClientId || null);
  const { data: employees = [] } = useEmployees();
  const { data: clientContacts = [] } = useClientContacts(selectedClientId || undefined);
  const { data: clientLocations = [] } = useClientLocations(selectedClientId || null);
  const createLog = useCreateLog();
  const createClientContact = useCreateClientContact();
  const saveAssignments = useSaveTicketAssignments();

  const activeContracts = useMemo(
    () =>
      contracts
        .filter((c) => c.status === "attivo")
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ),
    [contracts]
  );

  const preferredActiveContractId = useMemo(() => {
    if (activeContracts.length === 0) return null;
    const carnetContract = activeContracts.find(
      (contract) => contract.contract_type === "carnet_ore"
    );
    return carnetContract?.id ?? activeContracts[0].id;
  }, [activeContracts]);

  useEffect(() => {
    if (!selectedClientId) {
      if (selectedContractId !== null) setSelectedContractId(null);
      return;
    }

    if (activeContracts.length === 0) {
      if (selectedContractId !== null) setSelectedContractId(null);
      return;
    }

    const isSelectedStillValid =
      !!selectedContractId &&
      activeContracts.some((contract) => contract.id === selectedContractId);

    if (!isSelectedStillValid && preferredActiveContractId) {
      setSelectedContractId(preferredActiveContractId);
    }
  }, [
    selectedClientId,
    selectedContractId,
    activeContracts,
    preferredActiveContractId,
  ]);

  // Fetch active company vehicles
  const showVehicleSelector = formData.intervention_location === 'on_site';
  const { data: companyVehicles = [] } = useQuery({
    queryKey: ["company_vehicles_active_log"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_vehicles")
        .select("id, license_plate, brand, model, assigned_employee_id")
        .eq("status", "attivo")
        .order("license_plate");
      if (error) throw error;
      return data;
    },
    enabled: showVehicleSelector,
  });

  // Filter machines by serial number search
  const filteredMachinesBySerial = serialSearch.length >= 2 
    ? allMachines.filter(m => 
        m.serial_number.toLowerCase().includes(serialSearch.toLowerCase()) ||
        m.model?.toLowerCase().includes(serialSearch.toLowerCase()) ||
        m.brand?.toLowerCase().includes(serialSearch.toLowerCase())
      ).slice(0, 8)
    : [];

  // Filter clients by search (name + serial number)
  const filteredClients = useMemo(() => {
    if (clientSearch.length < 2) return clients.slice(0, 20).map(c => ({ ...c, matchedMachine: null as null | typeof allMachines[0] }));
    
    const search = clientSearch.toLowerCase();
    const byName = clients
      .filter(c => c.company_name.toLowerCase().includes(search) || (c.business_sign?.toLowerCase().includes(search) ?? false))
      .slice(0, 8)
      .map(c => ({ ...c, matchedMachine: null as null | typeof allMachines[0] }));
    
    // Find machines matching the serial search
    const machinesFound = allMachines.filter(m =>
      m.serial_number?.toLowerCase().includes(search)
    );
    
    // Add clients owning those machines (deduped)
    const nameIds = new Set(byName.map(c => c.id));
    const bySerial: typeof byName = [];
    for (const machine of machinesFound) {
      if (machine.client_id && !nameIds.has(machine.client_id)) {
        const client = clients.find(c => c.id === machine.client_id);
        if (client) {
          nameIds.add(client.id);
          bySerial.push({ ...client, matchedMachine: machine });
        }
      }
    }
    
    return [...byName, ...bySerial].slice(0, 12);
  }, [clientSearch, clients, allMachines]);

  // Handle selecting machine from serial search
  const handleSelectMachineBySerial = (machine: typeof allMachines[0]) => {
    setSerialSearch('');
    setShowSerialResults(false);
    setSelectedMachineId(machine.id);
    if (machine.client_id) {
      setSelectedClientId(machine.client_id);
      setCurrentStep('machine');
    } else {
      setCurrentStep('machine');
    }
  };

  // Handle selecting client from search
  const handleSelectClient = (client: typeof filteredClients[0]) => {
    setClientSearch(client.company_name);
    setShowClientResults(false);
    setSelectedClientId(client.id);
    // Auto-select machine if found via serial number
    if (client.matchedMachine) {
      setSelectedMachineId(client.matchedMachine.id);
    }
  };

  // Handle selecting existing contact
  const handleSelectContact = (contact: ClientContact) => {
    setFormData(prev => ({
      ...prev,
      requester_name: `${contact.first_name} ${contact.last_name}`,
      requester_phone: contact.phone || contact.mobile || '',
      requester_email: contact.email || '',
    }));
  };

  // Handle creating new contact
  const handleCreateNewContact = async () => {
    if (!selectedClientId || !newContact.first_name || !newContact.last_name) return;
    
    try {
      const createdContact = await createClientContact.mutateAsync({
        client_id: selectedClientId,
        first_name: newContact.first_name,
        last_name: newContact.last_name,
        phone: newContact.phone || undefined,
        email: newContact.email || undefined,
      });
      
      setFormData(prev => ({
        ...prev,
        requester_name: `${createdContact.first_name} ${createdContact.last_name}`,
        requester_phone: createdContact.phone || '',
        requester_email: createdContact.email || '',
      }));
      
      setShowNewContactForm(false);
      setNewContact({ first_name: '', last_name: '', phone: '', email: '' });
    } catch (error) {
      console.error('Error creating contact:', error);
    }
  };

  const technicians = employees.filter(e => 
    e.is_technician === true || e.company_role === 'tecnico' || e.job_title?.toLowerCase().includes('tecnico')
  );

  const toggleSecondaryTech = (techId: string) => {
    setSecondaryTechIds(prev =>
      prev.includes(techId) ? prev.filter(id => id !== techId) : [...prev, techId]
    );
  };

  useEffect(() => {
    if (open) {
      if (preselectedTechId) {
        setFormData(prev => ({ ...prev, assigned_to: preselectedTechId }));
      }
      if (preselectedClientId) {
        setSelectedClientId(preselectedClientId);
        if (preselectedMachineId) {
          setSelectedMachineId(preselectedMachineId);
          setCurrentStep('type');
        } else {
          setCurrentStep('machine');
        }
      } else {
        setCurrentStep('client');
      }
    }
  }, [open, preselectedClientId, preselectedMachineId, preselectedTechId]);

  // Auto-fill client contact info
  useEffect(() => {
    if (selectedClientId) {
      const client = clients.find(c => c.id === selectedClientId);
      if (client) {
        setFormData(prev => ({
          ...prev,
          requester_name: client.tech_contact_name || client.admin_contact_name || '',
          requester_phone: client.tech_contact_phone || client.admin_contact_phone || '',
          requester_email: client.tech_contact_email || client.admin_contact_email || '',
        }));
      }
    }
  }, [selectedClientId, clients]);

  // Auto-select vehicle when technician changes
  useEffect(() => {
    if (formData.assigned_to && companyVehicles.length > 0) {
      const techVehicle = companyVehicles.find(v => v.assigned_employee_id === formData.assigned_to);
      if (techVehicle) {
        setSelectedVehicleId(techVehicle.id);
      }
    }
  }, [formData.assigned_to, companyVehicles]);

  // Apply template (without auto-advancing to next step)
  const applyTemplate = useCallback((template: LogTemplate) => {
    // Toggle: if same template is clicked, deselect it
    if (selectedTemplate?.id === template.id) {
      setSelectedTemplate(null);
      return;
    }
    setSelectedTemplate(template);
    setFormData(prev => ({
      ...prev,
      subject: template.subject,
      description: template.description,
      ticket_type: template.type,
      priority: template.priority,
    }));
    // Don't auto-advance - user will click "Avanti" when ready
  }, [selectedTemplate?.id]);

  const handleNext = useCallback(() => {
    const stepIndex = WIZARD_STEPS.findIndex(s => s.key === currentStep);
    if (stepIndex < WIZARD_STEPS.length - 1) {
      setCurrentStep(WIZARD_STEPS[stepIndex + 1].key);
    }
  }, [currentStep]);

  const handleBack = useCallback(() => {
    const stepIndex = WIZARD_STEPS.findIndex(s => s.key === currentStep);
    if (stepIndex > 0) {
      setCurrentStep(WIZARD_STEPS[stepIndex - 1].key);
    }
  }, [currentStep]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      
      // Template shortcuts (1-6) on type step
      if (currentStep === 'type' && e.key >= '1' && e.key <= '6') {
        const template = LOG_TEMPLATES.find(t => t.shortcut === e.key);
        if (template) {
          applyTemplate(template);
        }
      }
      
      // Enter to proceed (if possible)
      if (e.key === 'Enter' && canProceed()) {
        if (currentStep === 'review') {
          handleSubmit();
        } else {
          handleNext();
        }
      }
      
      // Escape to go back
      if (e.key === 'Escape' && currentStep !== 'client') {
        e.preventDefault();
        handleBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, currentStep, applyTemplate, handleNext, handleBack]);

  // Calculate step progress percentage
  const progressPercentage = useMemo(() => {
    const stepIndex = WIZARD_STEPS.findIndex(s => s.key === currentStep);
    return ((stepIndex + 1) / WIZARD_STEPS.length) * 100;
  }, [currentStep]);

  const handleSubmit = async () => {
    // Determine contract: prefer user selection, then displayed primary active contract,
    // then legacy machine_id, then contract_machines junction
    let resolvedContractId = selectedContractId ?? preferredActiveContractId;

    if (!resolvedContractId && selectedClientId) {
      const { data: liveActiveContracts } = await supabase
        .from("contracts")
        .select("id, contract_type, created_at")
        .eq("client_id", selectedClientId)
        .eq("status", "attivo")
        .order("created_at", { ascending: false });

      if (liveActiveContracts && liveActiveContracts.length > 0) {
        const liveCarnetContract = liveActiveContracts.find(
          (contract) => contract.contract_type === "carnet_ore"
        );
        resolvedContractId =
          liveCarnetContract?.id ?? liveActiveContracts[0].id;
      }
    }

    if (!resolvedContractId) {
      if (selectedMachineId) {
        // Legacy: direct machine_id on contract
        const legacyContract = contracts.find(c => c.machine_id === selectedMachineId && c.status === 'attivo');
        if (legacyContract) {
          resolvedContractId = legacyContract.id;
        } else {
          // Check contract_machines junction for non-primary machines
          const { data: cmData } = await supabase
            .from("contract_machines")
            .select("contract_id")
            .eq("machine_id", selectedMachineId)
            .is("end_date", null)
            .limit(1)
            .maybeSingle();
          if (cmData) {
            const junctionContract = contracts.find(c => c.id === cmData.contract_id && c.status === 'attivo');
            if (junctionContract) {
              resolvedContractId = junctionContract.id;
            }
          }
        }
      }
    }

    // Calculate end time if we have scheduling info
    let scheduled_end_time: string | undefined;
    if (preselectedDate && preselectedTime) {
      const [h, m] = preselectedTime.split(":").map(Number);
      const endMin = h * 60 + m + 60; // default 60 min
      scheduled_end_time = `${String(Math.floor(endMin / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    }

    const result = await createLog.mutateAsync({
      client_id: selectedClientId,
      machine_id: selectedMachineId || undefined,
      contract_id: resolvedContractId || undefined,
      subject: formData.subject,
      description: formData.description,
      ticket_type: formData.ticket_type,
      priority: formData.priority,
      requester_name: formData.requester_name || undefined,
      requester_phone: formData.requester_phone || undefined,
      requester_email: formData.requester_email || undefined,
      assigned_to: formData.assigned_to || undefined,
      notes: formData.notes || undefined,
      client_location_id: selectedLocationId || undefined,
      scheduled_date: appointmentDate || undefined,
      scheduled_time: appointmentDate ? (appointmentTime || undefined) : undefined,
      scheduled_end_time: scheduled_end_time,
      status: initialStatus || undefined,
      vehicle_id: (showVehicleSelector && selectedVehicleId) ? selectedVehicleId : undefined,
      intervention_type: formData.intervention_location,
      appointment_confirmed: !!appointmentDate,
      appointment_notes: appointmentDate ? `Appuntamento ${appointmentDate}${appointmentTime ? ` ore ${appointmentTime}` : ''}` : undefined,
    });

    // Save multi-tech assignments if any
    if (secondaryTechIds.length > 0 && formData.assigned_to && result?.id) {
      try {
        await saveAssignments.mutateAsync({
          ticketId: result.id,
          primaryEmployeeId: formData.assigned_to,
          secondaryEmployeeIds: secondaryTechIds,
        });
      } catch (e) {
        console.error("Error saving ticket assignments:", e);
      }
    }

    onOpenChange(false);
    resetForm();
  };

  const resetForm = () => {
    setCurrentStep('client');
    setSelectedClientId('');
    setSelectedMachineId('');
    setSelectedTemplate(null);
    setSerialSearch('');
    setClientSearch('');
    setShowSerialResults(false);
    setShowClientResults(false);
    setShowNewContactForm(false);
    setNewContact({ first_name: '', last_name: '', phone: '', email: '' });
    setFormData({
      subject: '',
      description: '',
      ticket_type: 'guasto',
      priority: 'normale',
      requester_name: '',
      requester_phone: '',
      requester_email: '',
      assigned_to: '',
      notes: '',
      intervention_location: 'on_site',
    });
    setSelectedContractId(null);
    setSelectedLocationId('');
    setShowCancelConfirm(false);
    setSecondaryTechIds([]);
    setSelectedVehicleId('');
    setAppointmentDate('');
    setAppointmentTime('');
  };

  // Check if form has any data entered
  const hasFormData = useMemo(() => {
    return !!(
      selectedClientId ||
      selectedMachineId ||
      formData.subject ||
      formData.description ||
      formData.requester_name ||
      formData.notes ||
      selectedTemplate
    );
  }, [selectedClientId, selectedMachineId, formData, selectedTemplate]);

  // Handle dialog close with confirmation
  const handleDialogClose = useCallback((shouldClose: boolean) => {
    if (!shouldClose) {
      // If trying to close and form has data, show confirmation
      if (hasFormData) {
        setShowCancelConfirm(true);
      } else {
        resetForm();
        onOpenChange(false);
      }
    }
  }, [hasFormData, onOpenChange]);

  // Confirm cancel
  const handleConfirmCancel = useCallback(() => {
    setShowCancelConfirm(false);
    resetForm();
    onOpenChange(false);
  }, [onOpenChange]);

  const canProceed = () => {
    switch (currentStep) {
      case 'client': return !!selectedClientId;
      case 'machine': return true;
      case 'type': return !!formData.subject;
      case 'details': return !!formData.subject;
      case 'review': return true;
      default: return false;
    }
  };

  const selectedClient = clients.find(c => c.id === selectedClientId);
  const selectedMachine = machines.find(m => m.id === selectedMachineId) || 
    allMachines.find(m => m.id === selectedMachineId);
  const currentStepIndex = WIZARD_STEPS.findIndex(s => s.key === currentStep);

  return (
    <TooltipProvider>
      {/* Cancel Confirmation Dialog */}
      <Dialog open={showCancelConfirm} onOpenChange={setShowCancelConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Annullare la creazione?
            </DialogTitle>
            <DialogDescription>
              Hai inserito dei dati che andranno persi. Sei sicuro di voler annullare?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setShowCancelConfirm(false)}>
              Continua a compilare
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel}>
              Annulla LOG
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Main Wizard Dialog */}
      <Dialog open={open} onOpenChange={handleDialogClose}>
        <DialogContent 
          className="max-w-2xl h-[90vh] flex flex-col p-0 gap-0"
          isDirty={hasFormData}
          onInteractOutside={(e) => {
            e.preventDefault();
          }}
        >
          {/* Header with progress bar */}
          <div className="relative">
            {/* Animated progress bar */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-muted overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-primary via-primary to-primary/70 transition-all duration-500 ease-out"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            
            <DialogHeader className="px-6 pt-6 pb-4 border-b bg-gradient-to-b from-muted/30 to-transparent">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "flex items-center justify-center w-11 h-11 rounded-xl transition-all",
                    fromQRScan 
                      ? "bg-primary/10 text-primary" 
                      : "bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-lg shadow-primary/25"
                  )}>
                    {fromQRScan ? <QrCode className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                  </div>
                  <div>
                    <DialogTitle className="text-xl font-semibold">
                      {fromQRScan ? 'LOG da QR Code' : 'Nuovo LOG'}
                    </DialogTitle>
                    <DialogDescription className="text-sm flex items-center gap-2">
                      Passo {currentStepIndex + 1} di {WIZARD_STEPS.length}
                      <span className="text-muted-foreground/50">•</span>
                      <span className="font-medium text-foreground/80">
                        {WIZARD_STEPS[currentStepIndex]?.label}
                      </span>
                    </DialogDescription>
                  </div>
                </div>
                
                {/* Keyboard hint */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/50 text-muted-foreground cursor-help">
                      <Keyboard className="h-3.5 w-3.5" />
                      <span className="text-[10px] font-medium">Shortcuts</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="left" className="text-xs max-w-xs">
                    <div className="space-y-1">
                      <p><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">Enter</kbd> Procedi</p>
                      <p><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">Esc</kbd> Indietro</p>
                      <p><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">1-6</kbd> Template (step Tipo)</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </div>
            </DialogHeader>
          </div>

          {/* Progress Steps - Compact Stepper */}
          <div className="px-6 py-3 border-b bg-muted/10">
            <div className="flex items-center gap-1.5">
              {WIZARD_STEPS.map((step, index) => {
                const StepIcon = step.icon;
                const isActive = step.key === currentStep;
                const isPast = currentStepIndex > index;
                const isClickable = isPast;
                
                return (
                  <div key={step.key} className="flex items-center flex-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button 
                          type="button"
                          disabled={!isClickable}
                          onClick={() => isClickable && setCurrentStep(step.key)}
                          className={cn(
                            "flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200 w-full",
                            isActive && "bg-primary text-primary-foreground shadow-md",
                            isPast && "bg-green-500/10 text-green-600 hover:bg-green-500/20 cursor-pointer",
                            !isActive && !isPast && "bg-muted/50 text-muted-foreground",
                          )}
                        >
                          <div className={cn(
                            "flex items-center justify-center w-7 h-7 rounded-lg shrink-0",
                            isActive && "bg-primary-foreground/20",
                            isPast && "bg-green-500/20",
                            !isActive && !isPast && "bg-background/50"
                          )}>
                            {isPast ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <span className="text-xs font-bold">{index + 1}</span>
                            )}
                          </div>
                          <span className={cn(
                            "text-xs font-medium truncate hidden sm:block",
                            isActive && "font-semibold"
                          )}>
                            {step.shortLabel}
                          </span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p className="text-xs">{step.label}</p>
                        {isPast && <p className="text-[10px] text-muted-foreground">Clicca per tornare</p>}
                      </TooltipContent>
                    </Tooltip>
                    {index < WIZARD_STEPS.length - 1 && (
                      <ChevronRight className={cn(
                        "h-4 w-4 shrink-0 mx-1",
                        isPast ? "text-green-500" : "text-muted-foreground/30"
                      )} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step Content - Scrollable area with fixed height */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <ScrollArea className="h-full">
              <div className="p-6 animate-fade-in">
            {/* Step 1: Client Selection */}
            {currentStep === 'client' && (
              <div className="space-y-6">
                {/* Quick Search by Serial */}
                <Card className="border-2 border-dashed border-primary/30 bg-primary/5">
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 rounded-lg bg-primary/10">
                        <Hash className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-medium text-sm">Ricerca Rapida</h4>
                        <p className="text-xs text-muted-foreground">Trova la macchina per matricola</p>
                      </div>
                    </div>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Matricola, modello o marca..."
                        value={serialSearch}
                        onChange={(e) => {
                          setSerialSearch(e.target.value);
                          setShowSerialResults(e.target.value.length >= 2);
                        }}
                        onFocus={() => setShowSerialResults(serialSearch.length >= 2)}
                        className="pl-10 bg-background"
                      />
                      {showSerialResults && filteredMachinesBySerial.length > 0 && (
                        <Card className="absolute z-50 w-full mt-1 shadow-xl border-2">
                          <ScrollArea className="max-h-64">
                            {filteredMachinesBySerial.map(machine => (
                              <div
                                key={machine.id}
                                className="p-3 hover:bg-primary/5 cursor-pointer border-b last:border-0 flex items-center gap-3 transition-colors"
                                onClick={() => handleSelectMachineBySerial(machine)}
                              >
                                <div className="p-2 rounded-lg bg-muted">
                                  <Printer className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm">{machine.brand} {machine.model}</p>
                                  <p className="text-xs text-muted-foreground font-mono">{machine.serial_number}</p>
                                  {machine.client && (
                                    <p className="text-xs text-primary mt-0.5">{machine.client.company_name}</p>
                                  )}
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              </div>
                            ))}
                          </ScrollArea>
                        </Card>
                      )}
                      {showSerialResults && serialSearch.length >= 2 && filteredMachinesBySerial.length === 0 && (
                        <Card className="absolute z-50 w-full mt-1 shadow-lg p-4 text-center">
                          <p className="text-sm text-muted-foreground">Nessuna macchina trovata</p>
                        </Card>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <div className="relative flex items-center gap-4 py-2">
                  <Separator className="flex-1" />
                  <span className="text-xs text-muted-foreground bg-background px-3">oppure seleziona cliente</span>
                  <Separator className="flex-1" />
                </div>

                {/* Client Search */}
                <div className="space-y-3">
                  <Label className="flex items-center gap-2 text-sm font-medium">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    Cliente <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Cerca cliente o matricola..."
                      value={clientSearch}
                      onChange={(e) => {
                        setClientSearch(e.target.value);
                        setShowClientResults(true);
                        setSelectedClientId('');
                      }}
                      onFocus={() => setShowClientResults(true)}
                      className="pl-10"
                    />
                    {showClientResults && clientSearch.length >= 2 && (
                      <Card className="absolute z-50 w-full mt-1 shadow-xl border-2">
                        <ScrollArea className="max-h-64">
                          {filteredClients.length > 0 ? (
                            filteredClients.map(client => (
                              <div
                                key={client.id}
                                className="p-3 hover:bg-primary/5 cursor-pointer border-b last:border-0 flex items-center gap-3 transition-colors"
                                onClick={() => handleSelectClient(client)}
                              >
                                <div className="p-2 rounded-lg bg-muted">
                                  <Building2 className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                   <p className="font-medium text-sm">{client.company_name}</p>
                                     {client.block_type && client.block_type !== 'none' && (
                                       <ClientBlockBadge blockInfo={{
                                         block_type: client.block_type,
                                         block_reason: client.block_reason,
                                         block_amount: client.block_amount,
                                         blocked_at: client.blocked_at,
                                       }} />
                                     )}
                                   </div>
                                   {client.matchedMachine ? (
                                     <Badge variant="outline" className="text-[10px] font-mono mt-0.5">
                                       <Printer className="h-3 w-3 mr-1" />
                                       Matricola: {client.matchedMachine.serial_number}
                                     </Badge>
                                   ) : client.tech_contact_name ? (
                                     <p className="text-xs text-muted-foreground">{client.tech_contact_name}</p>
                                   ) : null}
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              </div>
                            ))
                          ) : (
                            <div className="p-4 text-center text-sm text-muted-foreground">
                              Nessun cliente trovato
                            </div>
                          )}
                        </ScrollArea>
                      </Card>
                    )}
                  </div>
                </div>

                {/* Selected Client Display */}
                {selectedClient && (
                  <div className="space-y-3">
                    {/* Client Block Warning */}
                    {selectedClient.block_type && selectedClient.block_type !== 'none' && (
                      <ClientBlockAlert 
                        blockInfo={{
                          block_type: selectedClient.block_type,
                          block_reason: selectedClient.block_reason,
                          block_amount: selectedClient.block_amount,
                          blocked_at: selectedClient.blocked_at,
                        }}
                      />
                    )}

                    <Card className="border-primary/50 bg-gradient-to-br from-primary/5 to-transparent">
                      <CardContent className="pt-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2.5 rounded-xl bg-primary/10">
                            <Building2 className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{selectedClient.company_name}</span>
                              <Badge variant="secondary" className="text-[10px]">
                                <Check className="h-3 w-3 mr-1" />
                                Selezionato
                              </Badge>
                            </div>
                            {selectedClient.tech_contact_name && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {selectedClient.tech_contact_name}
                                {selectedClient.tech_contact_phone && ` • ${selectedClient.tech_contact_phone}`}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Machine Selection */}
            {currentStep === 'machine' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-medium">Seleziona Macchina</h3>
                    <p className="text-xs text-muted-foreground">Facoltativo - puoi procedere senza selezionare</p>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setShowNewMachineDialog(true)}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Nuovo MIF
                  </Button>
                </div>
                
                {machines.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="py-10 text-center space-y-3">
                      <div className="mx-auto w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                        <Printer className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Nessuna macchina</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Clicca "Nuovo MIF" per aggiungerne una
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-2">
                    {machines.map(machine => {
                      const isSelected = selectedMachineId === machine.id;
                      return (
                        <Card 
                          key={machine.id}
                          className={cn(
                            "cursor-pointer transition-all duration-200",
                            isSelected 
                              ? "ring-2 ring-primary bg-primary/5 shadow-lg" 
                              : "hover:bg-muted/50 hover:shadow"
                          )}
                          onClick={() => setSelectedMachineId(isSelected ? '' : machine.id)}
                        >
                          <CardContent className="p-3 flex items-center gap-3">
                            <div className={cn(
                              "p-2 rounded-lg transition-colors",
                              isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                            )}>
                              <Printer className="h-4 w-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm">{machine.brand} {machine.model}</p>
                              <p className="text-xs text-muted-foreground font-mono">{machine.serial_number}</p>
                            </div>
                            {isSelected && (
                              <div className="p-1.5 rounded-full bg-primary text-primary-foreground">
                                <Check className="h-3.5 w-3.5" />
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}

                {/* MPS Monitor Info */}
                {selectedMachineId && (() => {
                  const machine =
                    machines.find(m => m.id === selectedMachineId) ||
                    allMachines.find(m => m.id === selectedMachineId);
                  const isPrinterType = machine?.category &&
                    ['stampante', 'multifunzione', 'plotter'].includes(machine.category);

                  if (isPrinterType) {
                    return (
                      <div className="mt-4">
                        <Label className="text-xs text-muted-foreground mb-2 block">
                          Dati MPS Monitor
                        </Label>
                        <MPSDataDisplay
                          mpsDeviceId={machine?.mps_device_id}
                          serialNumber={machine?.serial_number}
                        />
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Billing Class Info */}
                {selectedClientId && (
                  <div className="mt-4">
                    <Label className="text-xs text-muted-foreground mb-2 block">
                      Classe di Addebito
                    </Label>
                    <BillingClassInfo
                      contracts={contracts}
                      machine={machines.find(m => m.id === selectedMachineId) || allMachines.find(m => m.id === selectedMachineId)}
                      selectedContractId={selectedContractId}
                      onContractSelect={setSelectedContractId}
                      compact
                    />
                  </div>
                )}

                {/* Intervention Location - always visible */}
                <div className="mt-4">
                  <InterventionLocationSelect
                    value={formData.intervention_location}
                    onChange={(location) => setFormData(prev => ({ ...prev, intervention_location: location }))}
                  />
                </div>

                {/* Show machine's installation address as sede (read-only) when MIF is selected */}
                {selectedMachineId && (() => {
                  const machine = machines.find(m => m.id === selectedMachineId) || allMachines.find(m => m.id === selectedMachineId);
                  const machineAddress = [machine?.installation_address, machine?.installation_city].filter(Boolean).join(', ');
                  if (machineAddress) {
                    return (
                      <div className="mt-4 p-3 rounded-lg border bg-muted/30">
                        <Label className="text-sm font-medium flex items-center gap-2 mb-1">
                          <MapPin className="h-4 w-4" />
                          Sede Intervento (dal MIF)
                        </Label>
                        <p className="text-sm text-muted-foreground">{machineAddress}</p>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* Client Location selector - only when NO machine is selected */}
                {!selectedMachineId && selectedClientId && clientLocations.length === 0 && (
                  <div className="mt-4 p-3 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span>Nessuna sede registrata per questo cliente. Puoi aggiungerla dalla scheda cliente.</span>
                    </div>
                  </div>
                )}
                {!selectedMachineId && selectedClientId && clientLocations.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <Label className="text-sm font-medium flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Sede Intervento
                    </Label>
                    <Select value={selectedLocationId} onValueChange={setSelectedLocationId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona la sede del cliente..." />
                      </SelectTrigger>
                      <SelectContent>
                        {clientLocations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">{loc.location_name || 'Sede'}</span>
                              {loc.address && (
                                <span className="text-xs text-muted-foreground">
                                  {loc.address}{loc.city ? `, ${loc.city}` : ''}{loc.province ? ` (${loc.province})` : ''}
                                </span>
                              )}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <MachineFormDialog
                  open={showNewMachineDialog}
                  onOpenChange={setShowNewMachineDialog}
                  defaultClientId={selectedClientId}
                  onMachineCreated={(newMachine) => {
                    setSelectedMachineId(newMachine.id);
                  }}
                />
              </div>
            )}

            {/* Step 3: Template/Type Selection */}
            {currentStep === 'type' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium mb-1">Tipo di Intervento</h3>
                    <p className="text-xs text-muted-foreground">Scegli un template rapido o personalizza</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] gap-1">
                    <Keyboard className="h-3 w-3" />
                    Premi 1-6
                  </Badge>
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {LOG_TEMPLATES.map(template => {
                    const TemplateIcon = template.icon;
                    const isSelected = selectedTemplate?.id === template.id;
                    return (
                      <Card 
                        key={template.id}
                        className={cn(
                          "cursor-pointer transition-all duration-200 border-2 group relative overflow-hidden",
                          isSelected 
                            ? "ring-2 ring-primary ring-offset-2 shadow-lg scale-[1.02]" 
                            : "hover:shadow-md hover:scale-[1.01] border-transparent",
                          template.color
                        )}
                        onClick={() => applyTemplate(template)}
                      >
                        <CardContent className="p-3.5 text-center relative">
                          {/* Shortcut badge */}
                          <div className="absolute top-1.5 right-1.5">
                            <span className={cn(
                              "text-[9px] font-mono px-1.5 py-0.5 rounded",
                              isSelected ? "bg-primary text-primary-foreground" : "bg-background/80 text-muted-foreground"
                            )}>
                              {template.shortcut}
                            </span>
                          </div>
                          
                          <div className={cn(
                            "w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-2 transition-transform group-hover:scale-110",
                            isSelected && "animate-pulse"
                          )}>
                            <TemplateIcon className="h-5 w-5" />
                          </div>
                          <span className="font-medium text-xs block">{template.name}</span>
                          
                          {/* Selected indicator */}
                          {isSelected && (
                            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2">
                              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {/* Template preview when selected */}
                {selectedTemplate && (
                  <Card className="bg-gradient-to-br from-muted/50 to-transparent border-dashed animate-fade-in">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "p-2 rounded-lg shrink-0",
                          selectedTemplate.color.split(' ')[1]
                        )}>
                          <selectedTemplate.icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{selectedTemplate.subject}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{selectedTemplate.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="outline" className="text-[10px] capitalize">
                              {selectedTemplate.type}
                            </Badge>
                            <Badge 
                              variant={selectedTemplate.priority === 'fermo_macchina' ? 'destructive' : 'secondary'}
                              className="text-[10px] capitalize"
                            >
                              {selectedTemplate.priority === 'fermo_macchina' ? '🔴 Urgente' : selectedTemplate.priority}
                            </Badge>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTemplate(null);
                          }}
                        >
                          Modifica
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Separator className="my-4" />

                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Settings className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Personalizza</span>
                    {selectedTemplate && (
                      <Badge variant="secondary" className="text-[10px]">
                        Modificando template
                      </Badge>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs flex items-center gap-1.5">
                        <FileText className="h-3 w-3 text-muted-foreground" />
                        Tipo
                      </Label>
                      <Select 
                        value={formData.ticket_type} 
                        onValueChange={(v) => setFormData(prev => ({ ...prev, ticket_type: v as TicketType }))}
                      >
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="guasto">🔧 Guasto</SelectItem>
                          <SelectItem value="manutenzione">⚙️ Manutenzione</SelectItem>
                          <SelectItem value="installazione">📦 Installazione</SelectItem>
                          <SelectItem value="consulenza">💬 Consulenza</SelectItem>
                          <SelectItem value="consegna_toner">📦 Consegna toner</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs flex items-center gap-1.5">
                        <AlertTriangle className="h-3 w-3 text-muted-foreground" />
                        Priorità
                      </Label>
                      <Select 
                        value={formData.priority} 
                        onValueChange={(v) => setFormData(prev => ({ ...prev, priority: v as TicketPriority }))}
                      >
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bassa">🟢 Bassa</SelectItem>
                          <SelectItem value="normale">🟡 Normale</SelectItem>
                          <SelectItem value="alta">🟠 Alta</SelectItem>
                          <SelectItem value="fermo_macchina">🔴 Fermo Macchina</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1.5">
                      Oggetto <span className="text-destructive">*</span>
                    </Label>
                    <Input 
                      value={formData.subject}
                      onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                      placeholder="Descrivi brevemente il problema..."
                      className="font-medium h-10"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Descrizione</Label>
                    <Textarea 
                      value={formData.description}
                      onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Dettagli aggiuntivi sul problema..."
                      rows={3}
                      className="resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Contact & Assignment Details */}
            {currentStep === 'details' && (
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-medium">Richiedente</h3>
                      <p className="text-xs text-muted-foreground">Chi ha segnalato il problema</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowNewContactForm(!showNewContactForm)}
                      className="gap-1.5"
                    >
                      {showNewContactForm ? (
                        <><Users className="h-3.5 w-3.5" /> Seleziona</>
                      ) : (
                        <><UserPlus className="h-3.5 w-3.5" /> Nuovo</>
                      )}
                    </Button>
                  </div>

                  {/* Existing Contacts Selection */}
                  {!showNewContactForm && clientContacts.length > 0 && (
                    <div className="grid gap-2 mb-4 max-h-36 overflow-y-auto">
                      {clientContacts.map(contact => {
                        const isSelected = formData.requester_name === `${contact.first_name} ${contact.last_name}`;
                        return (
                          <Card 
                            key={contact.id}
                            className={cn(
                              "cursor-pointer transition-all",
                              isSelected ? "ring-2 ring-primary bg-primary/5" : "hover:bg-muted/50"
                            )}
                            onClick={() => handleSelectContact(contact)}
                          >
                            <CardContent className="p-2.5 flex items-center gap-2">
                              <div className={cn(
                                "p-1.5 rounded-lg",
                                isSelected ? "bg-primary text-primary-foreground" : "bg-muted"
                              )}>
                                <User className="h-3.5 w-3.5" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm">
                                  {contact.first_name} {contact.last_name}
                                  {contact.is_primary && (
                                    <Badge variant="secondary" className="ml-2 text-[10px]">Principale</Badge>
                                  )}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {[contact.phone || contact.mobile, contact.email].filter(Boolean).join(' • ')}
                                </p>
                              </div>
                              {isSelected && <Check className="h-4 w-4 text-primary" />}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  )}

                  {/* New Contact Form */}
                  {showNewContactForm && (
                    <Card className="border-dashed mb-4">
                      <CardContent className="p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <Input 
                            value={newContact.first_name}
                            onChange={(e) => setNewContact(prev => ({ ...prev, first_name: e.target.value }))}
                            placeholder="Nome *"
                          />
                          <Input 
                            value={newContact.last_name}
                            onChange={(e) => setNewContact(prev => ({ ...prev, last_name: e.target.value }))}
                            placeholder="Cognome *"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Input 
                            value={newContact.phone}
                            onChange={(e) => setNewContact(prev => ({ ...prev, phone: e.target.value }))}
                            placeholder="Telefono"
                          />
                          <Input 
                            value={newContact.email}
                            onChange={(e) => setNewContact(prev => ({ ...prev, email: e.target.value }))}
                            placeholder="Email"
                          />
                        </div>
                        <Button 
                          type="button"
                          size="sm" 
                          onClick={handleCreateNewContact}
                          disabled={!newContact.first_name || !newContact.last_name || createClientContact.isPending}
                          className="w-full"
                        >
                          {createClientContact.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <><Plus className="h-4 w-4 mr-1" /> Salva Contatto</>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  )}

                  {/* Manual Entry */}
                  {!showNewContactForm && (
                    <div className="space-y-3">
                      <Input 
                        value={formData.requester_name}
                        onChange={(e) => setFormData(prev => ({ ...prev, requester_name: e.target.value }))}
                        placeholder="Nome richiedente"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input 
                            value={formData.requester_phone}
                            onChange={(e) => setFormData(prev => ({ ...prev, requester_phone: e.target.value }))}
                            placeholder="Telefono"
                            className="pl-9"
                          />
                        </div>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input 
                            value={formData.requester_email}
                            onChange={(e) => setFormData(prev => ({ ...prev, requester_email: e.target.value }))}
                            placeholder="Email"
                            className="pl-9"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Assegna a Tecnico</Label>
                    <Select 
                      value={formData.assigned_to} 
                      onValueChange={(v) => setFormData(prev => ({ ...prev, assigned_to: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Seleziona tecnico..." />
                      </SelectTrigger>
                      <SelectContent>
                        {technicians.map(tech => (
                          <SelectItem key={tech.id} value={tech.id}>
                            {tech.first_name} {tech.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Note Interne</Label>
                    <Textarea 
                      value={formData.notes}
                      onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Note visibili solo internamente..."
                      rows={2}
                    />
                  </div>

                  {/* Secondary Technicians */}
                  {formData.assigned_to && (
                    <div className="space-y-2">
                      <Separator />
                      <Label className="text-xs flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        Tecnici Aggiuntivi (opzionale)
                      </Label>
                      <p className="text-xs text-muted-foreground">Seleziona altri tecnici che parteciperanno all'intervento</p>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {technicians
                          .filter(t => t.id !== formData.assigned_to)
                          .map((tech) => {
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
                      </div>
                    </div>
                  )}

                  {/* Vehicle Selector - only for on-site / laboratorio */}
                  {showVehicleSelector && (
                    <>
                      <Separator />
                      <div className="space-y-1.5">
                        <Label className="text-xs flex items-center gap-1.5">
                          <Truck className="h-3.5 w-3.5" />
                          Automezzo
                        </Label>
                        <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                          <SelectTrigger>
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
                    </>
                  )}

                  {/* Appointment */}
                  <Separator />
                  <div className="space-y-2">
                    <Label className="text-xs flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Appuntamento (opzionale)
                    </Label>
                    <p className="text-xs text-muted-foreground">Se è stato preso un appuntamento con il cliente</p>
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        type="date"
                        value={appointmentDate}
                        onChange={(e) => setAppointmentDate(e.target.value)}
                        placeholder="Data appuntamento"
                      />
                      <Input
                        type="time"
                        value={appointmentTime}
                        onChange={(e) => setAppointmentTime(e.target.value)}
                        placeholder="Orario"
                      />
                    </div>
                  </div>

                </div>
              </div>
            )}

            {/* Step 5: Review */}
            {currentStep === 'review' && (
              <div className="space-y-4">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-green-500/30">
                    <Check className="h-8 w-8 text-white" />
                  </div>
                  <h3 className="font-semibold text-lg">Riepilogo LOG</h3>
                  <p className="text-sm text-muted-foreground">Verifica i dettagli prima di confermare</p>
                </div>

                <Card className="overflow-hidden">
                  <CardContent className="p-0">
                    {/* Client & Machine */}
                    <div className="p-4 bg-muted/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Cliente</span>
                        <span className="font-medium text-sm">{selectedClient?.company_name}</span>
                      </div>
                      {selectedMachine && (
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Macchina</span>
                          <span className="font-medium text-sm">
                            {selectedMachine.brand} {selectedMachine.model}
                          </span>
                        </div>
                      )}
                    </div>

                    <Separator />

                    {/* Type & Priority */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Tipo</span>
                        <Badge variant="outline" className="capitalize">{formData.ticket_type}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">Priorità</span>
                        <Badge 
                          variant={formData.priority === 'fermo_macchina' ? 'destructive' : 'secondary'}
                          className="capitalize"
                        >
                          {formData.priority === 'fermo_macchina' ? '🔴 Fermo Macchina' : formData.priority}
                        </Badge>
                      </div>
                    </div>

                    <Separator />

                    {/* Subject & Description */}
                    <div className="p-4 space-y-2">
                      <div>
                        <span className="text-xs text-muted-foreground">Oggetto</span>
                        <p className="font-medium">{formData.subject}</p>
                      </div>
                      {formData.description && (
                        <div>
                          <span className="text-xs text-muted-foreground">Descrizione</span>
                          <p className="text-sm text-muted-foreground">{formData.description}</p>
                        </div>
                          )}
                          {showVehicleSelector && selectedVehicleId && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Automezzo</span>
                              <span className="text-sm font-medium">
                                {(() => {
                                  const v = companyVehicles.find(v => v.id === selectedVehicleId);
                                  return v ? `${v.license_plate} — ${v.brand} ${v.model}` : '—';
                                })()}
                              </span>
                            </div>
                          )}
                        </div>

                    {/* Requester & Assignment - always show if tech is assigned */}
                    {(formData.requester_name || formData.assigned_to || true) && (
                      <>
                        <Separator />
                        <div className="p-4 space-y-2">
                          {formData.requester_name && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Richiedente</span>
                              <span className="text-sm">{formData.requester_name}</span>
                            </div>
                          )}
                          {formData.assigned_to && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Assegnato a</span>
                              <span className="text-sm">
                                {technicians.find(t => t.id === formData.assigned_to)?.first_name}{' '}
                                {technicians.find(t => t.id === formData.assigned_to)?.last_name}
                              </span>
                            </div>
                          )}
                          {secondaryTechIds.length > 0 && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Tecnici agg.</span>
                              <span className="text-sm">{secondaryTechIds.length} secondario/i</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Luogo intervento</span>
                            <Badge variant="outline" className="text-xs">
                              {formData.intervention_location === 'on_site' ? '📍 On-Site' : '🖥️ Da Remoto'}
                            </Badge>
                          </div>
                          {/* Sede: from machine or from client location */}
                          {(() => {
                            if (selectedMachineId) {
                              const machine = machines.find(m => m.id === selectedMachineId) || allMachines.find(m => m.id === selectedMachineId);
                              const addr = [machine?.installation_address, machine?.installation_city].filter(Boolean).join(', ');
                              if (addr) {
                                return (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">Sede intervento</span>
                                    <span className="text-sm">{addr}</span>
                                  </div>
                                );
                              }
                            } else if (selectedLocationId) {
                              const loc = clientLocations.find(l => l.id === selectedLocationId);
                              if (loc) {
                                return (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">Sede intervento</span>
                                    <span className="text-sm">
                                      {loc.location_name || 'Sede'}{loc.address ? ` - ${loc.address}` : ''}{loc.city ? `, ${loc.city}` : ''}
                                    </span>
                                  </div>
                                );
                              }
                            }
                            return null;
                          })()}
                          {appointmentDate && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">📅 Appuntamento</span>
                              <span className="text-sm font-medium">
                                {appointmentDate}{appointmentTime ? ` ore ${appointmentTime}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
              </div>
            </ScrollArea>
          </div>

          {/* Footer */}
          <DialogFooter className="px-6 py-4 border-t bg-gradient-to-t from-muted/30 to-transparent">
            <div className="flex justify-between items-center w-full gap-3">
              {/* Back button */}
              <Button 
                variant="outline" 
                onClick={handleBack}
                disabled={currentStep === 'client' || createLog.isPending}
                className="gap-1.5 h-10"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Indietro</span>
              </Button>
              
              {/* Step indicator for mobile */}
              <div className="flex items-center gap-1.5 sm:hidden">
                {WIZARD_STEPS.map((_, idx) => (
                  <div 
                    key={idx}
                    className={cn(
                      "w-2 h-2 rounded-full transition-all",
                      idx < currentStepIndex && "bg-green-500",
                      idx === currentStepIndex && "bg-primary w-4",
                      idx > currentStepIndex && "bg-muted"
                    )}
                  />
                ))}
              </div>

              {/* Next/Submit button */}
              {currentStep === 'review' ? (
                <Button 
                  onClick={handleSubmit}
                  disabled={createLog.isPending}
                  className="gap-2 min-w-[140px] h-10 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 shadow-lg shadow-green-500/25"
                >
                  {createLog.isPending ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Creazione...</>
                  ) : (
                    <><Check className="h-4 w-4" /> Crea LOG</>
                  )}
                </Button>
              ) : (
                <Button 
                  onClick={handleNext}
                  disabled={!canProceed()}
                  className="gap-1.5 min-w-[110px] h-10"
                >
                  <span>Avanti</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
