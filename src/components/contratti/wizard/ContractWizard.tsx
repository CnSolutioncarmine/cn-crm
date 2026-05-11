import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useNavigationGuard } from "@/hooks/useNavigationGuard";
import { UnsavedChangesDialog } from "@/components/ui/UnsavedChangesDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, Check, FileText, Loader2 } from "lucide-react";
import { format, addMonths } from "date-fns";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { useCreateContract, type ContractType, type ContractStatus, type SlaType, type BillingFrequency, type ThresholdType } from "@/hooks/useContracts";
import { useAddContractMachine } from "@/hooks/useContractMachines";
import { useCopyCounterGroups } from "@/hooks/useCopyCounterGroups";
import { BILLING_FREQUENCY_MULTIPLIERS, calculateIncludedCopiesPerPeriod } from "@/hooks/useContractCalculations";
import { useCreateContractGroup } from "@/hooks/useContractGroups";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { calculateEffectiveEndDate } from "@/utils/contractEndDate";

import { WizardStep1ClientMachine } from "./WizardStep1ClientMachine";
import { WizardStep2TypeDuration } from "./WizardStep2TypeDuration";
import { WizardStep3Pricing } from "./WizardStep3Pricing";
import { WizardStep4Options } from "./WizardStep4Options";
import { CarnetStep1Client } from "./CarnetStep1Client";
import { CarnetStep2Config } from "./CarnetStep2Config";
import { CarnetStep3Duration } from "./CarnetStep3Duration";
import { CarnetStep4Summary } from "./CarnetStep4Summary";
import { ComputerStep1Client } from "./ComputerStep1Client";
import { ComputerStep2Devices } from "./ComputerStep2Devices";
import { ComputerStep2Config } from "./ComputerStep2Config";
import { ComputerStep3Options } from "./ComputerStep3Options";
import { ComputerStep4Summary } from "./ComputerStep4Summary";
import { FirewallStepSLA } from "./FirewallStepSLA";
import { FirewallStepReferenti } from "./FirewallStepReferenti";
import { FirewallStepTecnici } from "./FirewallStepTecnici";

export interface ContractFormData {
  // Step 1
  client_id: string;
  machine_id: string;
  machine_ids: string[];
  // Step 2
  contract_type: ContractType;
  status: ContractStatus;
  start_date: Date;
  duration_months: number;
  bank_practice_number: string;
  bank_received_amount: number;
  top_up: number;
  // Bundle/Group
  is_bundle: boolean;
  contract_group_id: string;
  group_fee_share: number;
  new_group_name: string;
  new_group_total_fee: number;
  new_group_financing_type: string;
  new_group_bank_practice: string;
  new_group_bank_amount: number;
  // Step 3
  monthly_fee: number;
  included_copies_bw: number;
  included_copies_color: number;
  extra_copy_cost_bw: number;
  extra_copy_cost_color: number;
  fee_billing_frequency: BillingFrequency;
  copies_billing_frequency_mono: BillingFrequency;
  copies_billing_frequency_color: BillingFrequency;
  installation_cost: number;
  default_page_format: "a4" | "a5";
  // Step 4
  toner_included: boolean;
  assistance_included: boolean;
  parts_included: boolean;
  sla: SlaType | "";
  istat_indexed: boolean;
  istat_percentage: number;
  early_termination_penalty: number;
  auto_renewal: boolean;
  renewal_months: number;
  billing_day: number;
  notes: string;
  threshold_type: ThresholdType;
  threshold_type_mono: ThresholdType;
  threshold_type_color: ThresholdType;
  absolute_threshold_mono: number;
  absolute_threshold_color: number;
  excess_copies_billing_frequency: BillingFrequency;
  carnet_hours: number;
  carnet_hourly_rate: number;
  // Recovery
  recovery_enabled: boolean;
  recovery_percentage: number;
  recovery_value_bw: number;
  recovery_value_color: number;
  // Carnet-specific
  carnet_name: string;
  carnet_alert_threshold: number;
  carnet_allow_negative: boolean;
  carnet_priority_rule: string;
  carnet_activity_types: string[];
  carnet_validity_months: number | null;
  carnet_is_gift: boolean;
  // Gift (any contract type)
  is_gift: boolean;
  // Computer-specific
  financing_type: string;
  bank_name: string;
  // Firewall-specific
  firewall_sla_critical_hours: number;
  firewall_sla_medium_hours: number;
  firewall_sla_low_hours: number;
  firewall_ticket_channels: string[];
  firewall_service_hours: string;
  firewall_foro_competente: string;
  firewall_authorized_contacts: Array<{ name: string; role: string; email: string; phone: string; authorization_type: string }>;
  firewall_escalation_contacts: Array<{ name: string; role: string; phone: string }>;
  firewall_data_breach_contacts: Array<{ name: string; role: string; phone: string; email: string }>;
  firewall_selected_technician_ids: string[];
}

const STEPS = [
  { id: 1, title: "Cliente & Macchina", description: "Seleziona cliente e macchina" },
  { id: 2, title: "Tipo & Durata", description: "Configura tipo contratto" },
  { id: 3, title: "Canoni & Copie", description: "Definisci i costi" },
  { id: 4, title: "Opzioni & Note", description: "Configura opzioni aggiuntive" },
];

const CARNET_STEPS = [
  { id: 1, title: "Cliente", description: "Seleziona il cliente" },
  { id: 2, title: "Configurazione", description: "Ore, tariffa e attività" },
  { id: 3, title: "Durata & Validità", description: "Date e soglie alert" },
  { id: 4, title: "Opzioni & Riepilogo", description: "Opzioni e riepilogo finale" },
];

const COMPUTER_STEPS = [
  { id: 1, title: "Cliente", description: "Seleziona il cliente" },
  { id: 2, title: "Dispositivi", description: "Associa dispositivi" },
  { id: 3, title: "Configurazione", description: "Canone, durata e finanziamento" },
  { id: 4, title: "Assistenza & Opzioni", description: "SLA, rinnovo e note" },
  { id: 5, title: "Riepilogo", description: "Conferma e crea contratto" },
];

const FIREWALL_STEPS = [
  { id: 1, title: "Cliente", description: "Seleziona il cliente" },
  { id: 2, title: "Dispositivi", description: "Associa firewall" },
  { id: 3, title: "Configurazione", description: "Canone, durata e finanziamento" },
  { id: 4, title: "Assistenza", description: "SLA, rinnovo e note" },
  { id: 5, title: "SLA & Servizio", description: "Tempi e canali" },
  { id: 6, title: "Referenti", description: "Contatti autorizzati" },
  { id: 7, title: "Tecnici", description: "Tecnici autorizzati" },
  { id: 8, title: "Riepilogo", description: "Conferma e crea contratto" },
];

const initialFormData: ContractFormData = {
  client_id: "",
  machine_id: "",
  machine_ids: [],
  contract_type: "noleggio_diretto",
  status: "bozza",
  start_date: new Date(),
  duration_months: 36,
  bank_practice_number: "",
  bank_received_amount: 0,
  top_up: 0,
  // Bundle
  is_bundle: false,
  contract_group_id: "",
  group_fee_share: 0,
  new_group_name: "",
  new_group_total_fee: 0,
  new_group_financing_type: "diretto",
  new_group_bank_practice: "",
  new_group_bank_amount: 0,
  //
  monthly_fee: 0,
  included_copies_bw: 0,
  included_copies_color: 0,
  extra_copy_cost_bw: 0.01,
  extra_copy_cost_color: 0.08,
  fee_billing_frequency: "trimestrale",
  copies_billing_frequency_mono: "trimestrale",
  copies_billing_frequency_color: "trimestrale",
  installation_cost: 0,
  default_page_format: "a4",
  toner_included: true,
  assistance_included: true,
  parts_included: true,
  sla: "",
  istat_indexed: false,
  istat_percentage: 0,
  early_termination_penalty: 0,
  auto_renewal: false,
  renewal_months: 12,
  billing_day: 1,
  notes: "",
  threshold_type: "relative",
  threshold_type_mono: "relative",
  threshold_type_color: "relative",
  absolute_threshold_mono: 0,
  absolute_threshold_color: 0,
  excess_copies_billing_frequency: "trimestrale",
  carnet_hours: 0,
  carnet_hourly_rate: 0,
  recovery_enabled: false,
  recovery_percentage: 20,
  recovery_value_bw: 0.002,
  recovery_value_color: 0.02,
  carnet_name: "",
  carnet_alert_threshold: 1,
  carnet_allow_negative: false,
  carnet_priority_rule: "fifo_date",
  carnet_activity_types: [],
  carnet_validity_months: null,
  carnet_is_gift: false,
  is_gift: false,
  financing_type: "diretto",
  bank_name: "",
  firewall_sla_critical_hours: 4,
  firewall_sla_medium_hours: 8,
  firewall_sla_low_hours: 24,
  firewall_ticket_channels: ["pec", "email", "portale", "telefono"],
  firewall_service_hours: "Lun-Ven 9:00-18:00",
  firewall_foro_competente: "Napoli",
  firewall_authorized_contacts: [],
  firewall_escalation_contacts: [],
  firewall_data_breach_contacts: [],
  firewall_selected_technician_ids: [],
};

export default function ContractWizard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fromCommissionId = searchParams.get("from_commission");
  const fromQuoteId = searchParams.get("from_quote");
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<ContractFormData>(initialFormData);
  
  // Track successful submission to bypass navigation guard
  const isSubmittedRef = useRef(false);
  
  // Navigation guard - dirty if user has selected a client and hasn't submitted
  const isDirty = !!formData.client_id && !isSubmittedRef.current;
  const { showDialog: showNavGuard, confirmLeave: confirmNavLeave, cancelLeave: cancelNavLeave } = useNavigationGuard(isDirty);
  
  const { data: clients = [], refetch: refetchClients } = useClients();
  const { data: machines = [], refetch: refetchMachines } = useMachines();
  const createContract = useCreateContract();
  const createContractGroup = useCreateContractGroup();
  const addContractMachine = useAddContractMachine();

  // Pre-populate from commission
  useEffect(() => {
    if (fromCommissionId) {
      supabase.from("sales_commissions").select("*, sales_commission_lines(*)").eq("id", fromCommissionId).single()
        .then(({ data }) => {
          if (data) {
            const lines = data.sales_commission_lines || [];
            const monthlyFee = lines.filter((l: any) => (l.tipo || "noleggio") === "noleggio").reduce((sum: number, l: any) => {
              const mult: Record<string, number> = { M: 1, T: 1/3, S: 1/6, A: 1/12 };
              return sum + ((l.importo_rata || 0) * (mult[l.frequenza_fatturazione] || 1));
            }, 0);
            const totalMonths = lines.find((l: any) => l.nr_rate > 0)?.nr_rate || 36;
            setFormData(prev => ({
              ...prev,
              client_id: data.client_id || "",
              monthly_fee: monthlyFee,
              duration_months: totalMonths,
              included_copies_bw: data.copie_bw_incluse || 0,
              included_copies_color: data.copie_colore_incluse || 0,
              extra_copy_cost_bw: data.eccedenza_bw || 0.01,
              extra_copy_cost_color: data.eccedenza_colore || 0.08,
              notes: `Creato da commissione ${data.commission_number || ""}`,
            }));
          }
        });
    }
  }, [fromCommissionId]);

  // Pre-populate from rental quote
  useEffect(() => {
    if (fromQuoteId) {
      supabase.from("rental_quotes").select("*").eq("id", fromQuoteId).single()
        .then(({ data: quote }) => {
          if (quote) {
            setFormData(prev => ({
              ...prev,
              client_id: quote.client_id || "",
              monthly_fee: Number(quote.monthly_fee) || 0,
              duration_months: quote.duration_months || 36,
              included_copies_bw: quote.included_copies_bw || 0,
              included_copies_color: quote.included_copies_color || 0,
              extra_copy_cost_bw: Number(quote.copy_cost_bw) || 0.01,
              extra_copy_cost_color: Number(quote.copy_cost_color) || 0.08,
              notes: `Creato da preventivo ${quote.quote_number || ""}`,
            }));
          }
        });
    }
  }, [fromQuoteId]);

  // Get selected machine type (use primary/first machine)
  const selectedMachine = machines.find(m => m.id === formData.machine_ids[0]);
  const selectedMachineType = selectedMachine?.machine_type;

  const isCarnetMode = formData.contract_type === "carnet_ore";
  const isFirewallMode = (formData.contract_type as string) === "assistenza_firewall";
  const isComputerMode = (formData.contract_type as string) === "noleggio_computer" || isFirewallMode;
  const currentSteps = isFirewallMode ? FIREWALL_STEPS : isComputerMode ? COMPUTER_STEPS : isCarnetMode ? CARNET_STEPS : STEPS;

  const updateFormData = (updates: Partial<ContractFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const validateStep = (step: number): boolean => {
    if (isCarnetMode) {
      switch (step) {
        case 1:
          if (!formData.client_id) { toast.error("Seleziona un cliente"); return false; }
          return true;
        case 2:
          if (formData.carnet_hours <= 0) { toast.error("Inserisci le ore del carnet"); return false; }
          return true;
        case 3:
          if (!formData.start_date) { toast.error("Inserisci la data di inizio"); return false; }
          return true;
        case 4:
          return true;
        default:
          return true;
      }
    }
    if (isComputerMode) {
      switch (step) {
        case 1:
          if (!formData.client_id) { toast.error("Seleziona un cliente"); return false; }
          return true;
        case 2:
          return true; // Devices are optional
        case 3:
          if (!formData.is_gift && formData.monthly_fee <= 0) { toast.error("Inserisci un canone valido"); return false; }
          return true;
        case 4:
          return true;
        case 5:
          return true;
        default:
          return true;
      }
    }
    switch (step) {
      case 1:
        if (!formData.client_id) { toast.error("Seleziona un cliente"); return false; }
        return true;
      case 2:
        if (!formData.contract_type) { toast.error("Seleziona il tipo di contratto"); return false; }
        return true;
      case 3:
        if (!formData.is_gift && formData.monthly_fee <= 0) { toast.error("Inserisci un canone valido"); return false; }
        return true;
      case 4:
        return true;
      default:
        return true;
    }
  };

  const maxStep = currentSteps.length;
  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, maxStep));
    }
  };

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  // Generate counter groups, price tiers, and machine associations
  const generateCounterGroups = async (contractId: string, companyId: string, contractMachineIds: string[]) => {
    const endDate = calculateEffectiveEndDate(
      formData.start_date,
      formData.duration_months,
      formData.fee_billing_frequency
    );
    const startDateStr = format(formData.start_date, "yyyy-MM-dd");
    const endDateStr = format(endDate, "yyyy-MM-dd");

    const includedBwPerPeriod = calculateIncludedCopiesPerPeriod(
      formData.included_copies_bw, 
      formData.copies_billing_frequency_mono
    );
    const includedColorPerPeriod = calculateIncludedCopiesPerPeriod(
      formData.included_copies_color, 
      formData.copies_billing_frequency_color
    );

    const isAbsoluteMono = formData.threshold_type_mono === "absolute";
    const isAbsoluteColor = formData.threshold_type_color === "absolute";

    // Build group definitions with ALL fields
    const groupDefs: Array<{
      record: Record<string, unknown>;
      includedCopies: number;
      extraCost: number;
      absoluteThreshold: number;
      isAbsolute: boolean;
    }> = [];

    // B/W counter group
    if (formData.included_copies_bw > 0 || formData.extra_copy_cost_bw > 0 || (isAbsoluteMono && formData.absolute_threshold_mono > 0)) {
      groupDefs.push({
        record: {
          contract_id: contractId,
          company_id: companyId,
          name: "Gruppo B/N",
          counter_type: "bw",
          page_format: formData.default_page_format,
          billing_frequency: formData.copies_billing_frequency_mono,
          processing_frequency: formData.copies_billing_frequency_mono,
          threshold_type: isAbsoluteMono ? "absolute" : "period",
          absolute_threshold: isAbsoluteMono ? formData.absolute_threshold_mono : null,
          adjustment_type: "both",
          solar_year: false,
          start_date: startDateStr,
          end_date: endDateStr,
          description: isAbsoluteMono
            ? `Soglia assoluta: ${formData.absolute_threshold_mono.toLocaleString("it-IT")} copie`
            : `Copie incluse: ${includedBwPerPeriod.toLocaleString("it-IT")} per periodo`,
        },
        includedCopies: includedBwPerPeriod,
        extraCost: formData.extra_copy_cost_bw,
        absoluteThreshold: formData.absolute_threshold_mono,
        isAbsolute: isAbsoluteMono,
      });
    }

    // Color counter group
    if (selectedMachineType !== "mono" && (formData.included_copies_color > 0 || formData.extra_copy_cost_color > 0 || (isAbsoluteColor && formData.absolute_threshold_color > 0))) {
      groupDefs.push({
        record: {
          contract_id: contractId,
          company_id: companyId,
          name: "Gruppo Colore",
          counter_type: "color",
          page_format: formData.default_page_format,
          billing_frequency: formData.copies_billing_frequency_color,
          processing_frequency: formData.copies_billing_frequency_color,
          threshold_type: isAbsoluteColor ? "absolute" : "period",
          absolute_threshold: isAbsoluteColor ? formData.absolute_threshold_color : null,
          adjustment_type: "both",
          solar_year: false,
          start_date: startDateStr,
          end_date: endDateStr,
          description: isAbsoluteColor
            ? `Soglia assoluta: ${formData.absolute_threshold_color.toLocaleString("it-IT")} copie`
            : `Copie incluse: ${includedColorPerPeriod.toLocaleString("it-IT")} per periodo`,
        },
        includedCopies: includedColorPerPeriod,
        extraCost: formData.extra_copy_cost_color,
        absoluteThreshold: formData.absolute_threshold_color,
        isAbsolute: isAbsoluteColor,
      });
    }

    if (groupDefs.length === 0) return;

    // 1. Insert groups and get IDs back
    const { data: createdGroups, error: groupError } = await supabase
      .from("copy_counter_groups")
      .insert(groupDefs.map(g => g.record) as any)
      .select("id");

    if (groupError || !createdGroups) {
      console.error("Error creating counter groups:", groupError);
      return;
    }

    // 2. Create price tiers for each group
    const priceTiers: Array<Record<string, unknown>> = [];
    createdGroups.forEach((group, index) => {
      const def = groupDefs[index];
      if (def.isAbsolute) {
        // Absolute threshold: tier 1 = 0..threshold (free), tier 2 = threshold+1..∞ (excess)
        if (def.absoluteThreshold > 0) {
          priceTiers.push({
            counter_group_id: group.id,
            from_copies: 0,
            to_copies: def.absoluteThreshold,
            price_per_copy: 0,
            invoice_description: "Copie incluse (soglia assoluta)",
            position: 1,
          });
        }
        priceTiers.push({
          counter_group_id: group.id,
          from_copies: def.absoluteThreshold > 0 ? def.absoluteThreshold + 1 : 0,
          to_copies: null,
          price_per_copy: def.extraCost,
          invoice_description: "Copie eccedenti",
          position: def.absoluteThreshold > 0 ? 2 : 1,
        });
      } else {
        // Relative/period threshold: tier 1 = 0..included (free), tier 2 = included+1..∞ (excess)
        if (def.includedCopies > 0) {
          priceTiers.push({
            counter_group_id: group.id,
            from_copies: 0,
            to_copies: def.includedCopies,
            price_per_copy: 0,
            invoice_description: "Copie incluse nel canone",
            position: 1,
          });
        }
        priceTiers.push({
          counter_group_id: group.id,
          from_copies: def.includedCopies > 0 ? def.includedCopies + 1 : 0,
          to_copies: null,
          price_per_copy: def.extraCost,
          invoice_description: "Copie eccedenti",
          position: def.includedCopies > 0 ? 2 : 1,
        });
      }
    });

    if (priceTiers.length > 0) {
      const { error: tierError } = await supabase.from("copy_price_tiers").insert(priceTiers as any);
      if (tierError) {
        console.error("Error creating price tiers:", tierError);
        throw tierError;
      }
    }

    // 3. Associate machines to each counter group
    if (contractMachineIds.length > 0) {
      const machineLinks: Array<Record<string, unknown>> = [];
      for (const group of createdGroups) {
        for (const cmId of contractMachineIds) {
          machineLinks.push({
            counter_group_id: group.id,
            contract_machine_id: cmId,
            multiplier: 1,
            start_date: startDateStr,
          });
        }
      }
      const { error: linkError } = await supabase.from("counter_group_machines").insert(machineLinks as any);
      if (linkError) console.error("Error linking machines to groups:", linkError);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(currentStep)) return;

    const durationMonths = formData.carnet_validity_months || formData.duration_months || 12;
    // Carnet: addMonths puro (no allineamento calendariale).
    // Altri contratti: allineato al periodo di fatturazione del canone.
    const endDate = isCarnetMode
      ? addMonths(formData.start_date, durationMonths)
      : calculateEffectiveEndDate(
          formData.start_date,
          durationMonths,
          formData.fee_billing_frequency
        );

    if (isCarnetMode) {
      // Handle bundle for carnet
      let resolvedGroupId: string | null = null;
      let resolvedFeeShare: number | null = null;

      if (formData.is_bundle) {
        if (formData.contract_group_id === "__new__") {
          try {
            const newGroup = await createContractGroup.mutateAsync({
              client_id: formData.client_id,
              group_name: formData.new_group_name || `Bundle ${clients.find(c => c.id === formData.client_id)?.company_name || ""}`,
              total_monthly_fee: formData.new_group_total_fee,
              duration_months: durationMonths,
              start_date: format(formData.start_date, "yyyy-MM-dd"),
              end_date: format(endDate, "yyyy-MM-dd"),
              financing_type: formData.new_group_financing_type,
              bank_practice_number: formData.new_group_bank_practice || null,
              bank_received_amount: formData.new_group_bank_amount || 0,
              billing_type: null,
              payment_terms: null,
              notes: null,
            });
            resolvedGroupId = newGroup.id;
          } catch (err) {
            console.error("Error creating contract group:", err);
            toast.error("Errore nella creazione del gruppo contratto");
            return;
          }
        } else if (formData.contract_group_id) {
          resolvedGroupId = formData.contract_group_id;
        }
        resolvedFeeShare = formData.group_fee_share > 0 ? formData.group_fee_share : null;
      }

      // --- CARNET PAYLOAD ---
      const payload = {
        client_id: formData.client_id,
        machine_id: null,
        contract_type: formData.contract_type,
        status: formData.status,
        start_date: format(formData.start_date, "yyyy-MM-dd"),
        end_date: format(endDate, "yyyy-MM-dd"),
        duration_months: durationMonths,
        monthly_fee: 0,
        carnet_hours: formData.carnet_hours,
        carnet_hourly_rate: formData.carnet_is_gift ? 0 : formData.carnet_hourly_rate,
        carnet_name: formData.carnet_name || `Carnet ${formData.carnet_hours}h`,
        carnet_alert_threshold: formData.carnet_alert_threshold,
        carnet_allow_negative: formData.carnet_allow_negative,
        carnet_priority_rule: formData.carnet_priority_rule,
        carnet_activity_types: formData.carnet_activity_types.length > 0 ? formData.carnet_activity_types : null,
        carnet_validity_months: formData.carnet_validity_months,
        carnet_is_gift: formData.carnet_is_gift,
        is_gift: formData.is_gift || formData.carnet_is_gift,
        auto_renewal: formData.auto_renewal,
        notes: formData.notes || null,
        contract_group_id: resolvedGroupId,
        group_fee_share: resolvedFeeShare,
      };

      try {
        const contract = await createContract.mutateAsync(payload);
        toast.success("Contratto Carnet creato con successo!");
        isSubmittedRef.current = true;
        navigate(`/contratti/${contract.id}`);
      } catch (error) {
        console.error(error);
      }
      return;
    }

    if (isComputerMode) {
      // --- COMPUTER PAYLOAD ---
      const isFinanziato = formData.financing_type === "finanziato";
      const autoCalculatedPenalty = formData.monthly_fee * formData.duration_months;
      const computerEndDate = calculateEffectiveEndDate(
        formData.start_date,
        formData.duration_months,
        formData.fee_billing_frequency
      );

      // Handle bundle: create new group if needed, or use existing
      let resolvedGroupId: string | null = null;
      let resolvedFeeShare: number | null = null;

      if (formData.is_bundle) {
        if (formData.contract_group_id === "__new__") {
          try {
            const newGroup = await createContractGroup.mutateAsync({
              client_id: formData.client_id,
              group_name: formData.new_group_name || `Bundle ${clients.find(c => c.id === formData.client_id)?.company_name || ""}`,
              total_monthly_fee: formData.new_group_total_fee,
              duration_months: formData.duration_months,
              start_date: format(formData.start_date, "yyyy-MM-dd"),
              end_date: format(computerEndDate, "yyyy-MM-dd"),
              financing_type: formData.new_group_financing_type,
              bank_practice_number: formData.new_group_bank_practice || null,
              bank_received_amount: formData.new_group_bank_amount || 0,
              billing_type: null,
              payment_terms: null,
              notes: null,
            });
            resolvedGroupId = newGroup.id;
          } catch (err) {
            console.error("Error creating contract group:", err);
            toast.error("Errore nella creazione del gruppo contratto");
            return;
          }
        } else if (formData.contract_group_id) {
          resolvedGroupId = formData.contract_group_id;
        }
        resolvedFeeShare = formData.group_fee_share > 0 ? formData.group_fee_share : null;
      }
      
      const payload: Record<string, any> = {
        client_id: formData.client_id,
        machine_id: null,
        contract_type: formData.contract_type,
        status: formData.status,
        start_date: format(formData.start_date, "yyyy-MM-dd"),
        end_date: format(computerEndDate, "yyyy-MM-dd"),
        duration_months: formData.duration_months,
        monthly_fee: formData.is_gift ? 0 : formData.monthly_fee,
        is_gift: formData.is_gift,
        financing_type: formData.financing_type || "diretto",
        assistance_included: formData.assistance_included,
        sla: formData.sla || null,
        auto_renewal: formData.auto_renewal,
        renewal_months: formData.renewal_months,
        istat_indexed: formData.istat_indexed,
        istat_percentage: formData.istat_percentage,
        early_termination_penalty: autoCalculatedPenalty,
        notes: formData.notes || null,
        bank_practice_number: isFinanziato && !formData.is_bundle ? (formData.bank_practice_number || null) : null,
        bank_received_amount: isFinanziato && !formData.is_bundle ? (formData.bank_received_amount || null) : null,
        top_up: formData.top_up > 0 ? formData.top_up : null,
        bank_name: isFinanziato && !formData.is_bundle ? (formData.bank_name || null) : null,
        contract_group_id: resolvedGroupId,
        group_fee_share: resolvedFeeShare,
      };

      // Add firewall-specific fields
      if (isFirewallMode) {
        payload.foro_competente = formData.firewall_foro_competente || null;
        payload.ticket_channels = formData.firewall_ticket_channels.length > 0 ? formData.firewall_ticket_channels : null;
        payload.service_hours = formData.firewall_service_hours || null;
        payload.sla_critical_hours = formData.firewall_sla_critical_hours || null;
        payload.sla_medium_hours = formData.firewall_sla_medium_hours || null;
        payload.sla_low_hours = formData.firewall_sla_low_hours || null;
        payload.escalation_contacts = formData.firewall_escalation_contacts.length > 0 ? formData.firewall_escalation_contacts : null;
        payload.data_breach_contacts = formData.firewall_data_breach_contacts.length > 0 ? formData.firewall_data_breach_contacts : null;
      }

      try {
        const contract = await createContract.mutateAsync(payload as any);

        // Link selected devices to contract_machines
        if (formData.machine_ids.length > 0 && contract.id) {
          // Determine ownership based on financing type
          const ownershipType = formData.financing_type === "finanziato" ? "bank" : "company";
          
          for (let i = 0; i < formData.machine_ids.length; i++) {
            const machineId = formData.machine_ids[i];
            try {
              await addContractMachine.mutateAsync({
                contract_id: contract.id,
                machine_id: machineId,
                start_date: format(formData.start_date, "yyyy-MM-dd"),
                is_primary: i === 0,
                sla_enabled: !!formData.sla,
                included_copies_bw: 0,
                included_copies_color: 0,
                extra_copy_cost_bw: 0,
                extra_copy_cost_color: 0,
                ownership_type: ownershipType,
              });
            } catch (machineError) {
              console.error("Error associating device:", machineError);
            }
          }
        }

        // Save firewall-specific related data
        if (isFirewallMode && contract.id) {
          // Save authorized contacts
          if (formData.firewall_authorized_contacts.length > 0) {
            const contactRows = formData.firewall_authorized_contacts.map(c => ({
              contract_id: contract.id,
              company_id: contract.company_id,
              name: c.name,
              role: c.role || null,
              email: c.email || null,
              phone: c.phone || null,
              authorization_type: c.authorization_type || 'tecnico',
            }));
            await supabase.from('contract_authorized_contacts').insert(contactRows as any);
          }
        }

        toast.success((formData.contract_type as string) === "assistenza_firewall" ? "Contratto Assistenza Firewall creato con successo!" : "Contratto Computer creato con successo!");
        isSubmittedRef.current = true;
        navigate(`/contratti/${contract.id}`);
      } catch (error) {
        console.error(error);
      }
      return;
    }

    // --- STANDARD PAYLOAD ---
    const autoCalculatedPenalty = formData.monthly_fee * formData.duration_months;

    // Handle bundle: create new group if needed, or use existing
    let resolvedGroupId: string | null = null;
    let resolvedFeeShare: number | null = null;

    if (formData.is_bundle) {
      if (formData.contract_group_id === "__new__") {
        // Create new group
        try {
          const newGroup = await createContractGroup.mutateAsync({
            client_id: formData.client_id,
            group_name: formData.new_group_name || `Bundle ${clients.find(c => c.id === formData.client_id)?.company_name || ""}`,
            total_monthly_fee: formData.new_group_total_fee,
            duration_months: formData.duration_months,
            start_date: format(formData.start_date, "yyyy-MM-dd"),
            end_date: format(endDate, "yyyy-MM-dd"),
            financing_type: formData.new_group_financing_type,
            bank_practice_number: formData.new_group_bank_practice || null,
            bank_received_amount: formData.new_group_bank_amount || 0,
            billing_type: null,
            payment_terms: null,
            notes: null,
          });
          resolvedGroupId = newGroup.id;
        } catch (err) {
          console.error("Error creating contract group:", err);
          toast.error("Errore nella creazione del gruppo contratto");
          return;
        }
      } else if (formData.contract_group_id) {
        resolvedGroupId = formData.contract_group_id;
      }
      resolvedFeeShare = formData.group_fee_share > 0 ? formData.group_fee_share : null;
    }
    
    const payload: Record<string, any> = {
      client_id: formData.client_id,
      machine_id: formData.machine_ids[0] || null,
      contract_type: formData.contract_type,
      status: formData.status,
      start_date: format(formData.start_date, "yyyy-MM-dd"),
      end_date: format(endDate, "yyyy-MM-dd"),
      duration_months: formData.duration_months,
      monthly_fee: formData.is_gift ? 0 : formData.monthly_fee,
      is_gift: formData.is_gift,
      included_copies_bw: formData.included_copies_bw,
      included_copies_color: selectedMachineType === "mono" ? 0 : formData.included_copies_color,
      extra_copy_cost_bw: formData.extra_copy_cost_bw,
      extra_copy_cost_color: selectedMachineType === "mono" ? 0 : formData.extra_copy_cost_color,
      toner_included: formData.toner_included,
      assistance_included: formData.assistance_included,
      parts_included: formData.parts_included,
      sla: formData.sla || null,
      istat_indexed: formData.istat_indexed,
      istat_percentage: formData.istat_percentage,
      early_termination_penalty: autoCalculatedPenalty,
      auto_renewal: formData.auto_renewal,
      renewal_months: formData.renewal_months,
      billing_day: formData.billing_day,
      notes: formData.notes || null,
      installation_cost: formData.installation_cost,
      default_page_format: formData.default_page_format,
      fee_billing_frequency: formData.fee_billing_frequency,
      copies_billing_frequency_mono: formData.copies_billing_frequency_mono,
      copies_billing_frequency_color: formData.copies_billing_frequency_color,
      threshold_type: (formData.threshold_type_mono === "absolute" || formData.threshold_type_color === "absolute" ? "absolute" : "relative") as ThresholdType,
      threshold_type_mono: formData.threshold_type_mono,
      threshold_type_color: formData.threshold_type_color,
      absolute_threshold_mono: formData.threshold_type_mono === "absolute" ? formData.absolute_threshold_mono : null,
      absolute_threshold_color: formData.threshold_type_color === "absolute" && selectedMachineType !== "mono" ? formData.absolute_threshold_color : null,
      excess_copies_billing_frequency: formData.excess_copies_billing_frequency,
      carnet_hours: formData.carnet_hours,
      carnet_hourly_rate: formData.carnet_hourly_rate,
      bank_practice_number: formData.bank_practice_number || null,
      bank_received_amount: formData.contract_type === "noleggio_finanziato" ? (formData.bank_received_amount || null) : null,
      top_up: formData.top_up > 0 ? formData.top_up : null,
      skip_machine_link: true,
      contract_group_id: resolvedGroupId,
      group_fee_share: resolvedFeeShare,
    };

    try {
      const contract = await createContract.mutateAsync(payload as any);
      
      // Auto-associate all machines to contract_machines table
      if (formData.machine_ids.length > 0 && contract.id) {
        // Determine ownership from contract type
        const stdOwnership = formData.contract_type === "noleggio_finanziato" ? "bank" as const : "company" as const;
        
        for (let i = 0; i < formData.machine_ids.length; i++) {
          const machineId = formData.machine_ids[i];
          const machine = machines.find(m => m.id === machineId);
          const machineType = machine?.machine_type || "colore";
          try {
            await addContractMachine.mutateAsync({
              contract_id: contract.id,
              machine_id: machineId,
              start_date: format(formData.start_date, "yyyy-MM-dd"),
              is_primary: i === 0,
              sla_enabled: !!formData.sla,
              included_copies_bw: calculateIncludedCopiesPerPeriod(formData.included_copies_bw, formData.copies_billing_frequency_mono),
              included_copies_color: machineType !== "mono" ? calculateIncludedCopiesPerPeriod(formData.included_copies_color, formData.copies_billing_frequency_color) : 0,
              extra_copy_cost_bw: formData.extra_copy_cost_bw,
              extra_copy_cost_color: machineType !== "mono" ? formData.extra_copy_cost_color : 0,
              machine_type: machineType,
              ownership_type: stdOwnership,
            });
          } catch (machineError) {
            console.error("Error associating machine:", machineError);
          }
        }
      }

      // Fetch actual contract_machine IDs from DB
      let contractMachineIds: string[] = [];
      if (contract.id) {
        const { data: cmRows } = await supabase
          .from("contract_machines")
          .select("id")
          .eq("contract_id", contract.id);
        contractMachineIds = (cmRows || []).map(r => r.id);
      }

      // Generate counter groups with price tiers and machine associations
      if (contract.id && contract.company_id) {
        try {
          await generateCounterGroups(contract.id, contract.company_id, contractMachineIds);
        } catch (counterError) {
          console.error("Error generating counter groups:", counterError);
        }
      }

      toast.success("Contratto creato con successo!");
      isSubmittedRef.current = true;
      navigate(`/contratti/${contract.id}`);
    } catch (error) {
      console.error(error);
    }
  };

  const filteredMachines = formData.client_id
    ? machines.filter(m => m.client_id === formData.client_id)
    : machines;

  const progress = (currentStep / maxStep) * 100;

  return (
    <>
    <UnsavedChangesDialog open={showNavGuard} onStay={cancelNavLeave} onLeave={confirmNavLeave} />
    <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto pb-36 sm:pb-6">
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Button variant="ghost" size="icon" className="shrink-0" onClick={() => navigate("/contratti")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 sm:h-6 sm:w-6 shrink-0" />
            <span className="truncate">
              Nuovo Contratto{isCarnetMode ? " — Carnet" : isComputerMode ? (formData.contract_type as string) === "assistenza_firewall" ? " — Firewall" : " — Computer" : ""}
            </span>
          </h1>
          <p className="text-muted-foreground text-xs sm:text-sm">
            Step {currentStep} di {maxStep}: {currentSteps[currentStep - 1].description}
          </p>
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex justify-between gap-1">
          {currentSteps.map((step) => (
            <div
              key={step.id}
              className={`flex flex-col items-center flex-1 min-w-0 ${
                step.id === currentStep
                  ? "text-primary"
                  : step.id < currentStep
                  ? "text-muted-foreground"
                  : "text-muted-foreground/50"
              }`}
            >
              <div
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-medium border-2 ${
                  step.id < currentStep
                    ? "bg-primary border-primary text-primary-foreground"
                    : step.id === currentStep
                    ? "border-primary text-primary"
                    : "border-muted text-muted-foreground"
                }`}
              >
                {step.id < currentStep ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : step.id}
              </div>
              <span className="text-[10px] sm:text-xs mt-1 hidden sm:block truncate max-w-full text-center">{step.title}</span>
            </div>
          ))}
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Content */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          {isComputerMode ? (
            <>
              {currentStep === 1 && (
                <ComputerStep1Client
                  formData={formData}
                  updateFormData={updateFormData}
                  clients={clients}
                  onClientsRefresh={() => refetchClients()}
                />
              )}
              {currentStep === 2 && (
                <ComputerStep2Devices
                  formData={formData}
                  updateFormData={updateFormData}
                  clients={clients}
                />
              )}
              {currentStep === 3 && (
                <ComputerStep2Config formData={formData} updateFormData={updateFormData} />
              )}
              {currentStep === 4 && (
                <ComputerStep3Options formData={formData} updateFormData={updateFormData} />
              )}
              {isFirewallMode ? (
                <>
                  {currentStep === 5 && (
                    <FirewallStepSLA formData={formData} updateFormData={updateFormData} />
                  )}
                  {currentStep === 6 && (
                    <FirewallStepReferenti formData={formData} updateFormData={updateFormData} />
                  )}
                  {currentStep === 7 && (
                    <FirewallStepTecnici formData={formData} updateFormData={updateFormData} />
                  )}
                  {currentStep === 8 && (
                    <ComputerStep4Summary
                      formData={formData}
                      clientName={clients.find(c => c.id === formData.client_id)?.company_name || ""}
                      machines={machines}
                    />
                  )}
                </>
              ) : (
                currentStep === 5 && (
                  <ComputerStep4Summary
                    formData={formData}
                    clientName={clients.find(c => c.id === formData.client_id)?.company_name || ""}
                    machines={machines}
                  />
                )
              )}
            </>
          ) : isCarnetMode ? (
            <>
              {currentStep === 1 && (
                <CarnetStep1Client
                  formData={formData}
                  updateFormData={updateFormData}
                  clients={clients}
                  onClientsRefresh={() => refetchClients()}
                />
              )}
              {currentStep === 2 && (
                <CarnetStep2Config formData={formData} updateFormData={updateFormData} />
              )}
              {currentStep === 3 && (
                <CarnetStep3Duration formData={formData} updateFormData={updateFormData} />
              )}
              {currentStep === 4 && (
                <CarnetStep4Summary
                  formData={formData}
                  updateFormData={updateFormData}
                  clientName={clients.find(c => c.id === formData.client_id)?.company_name || ""}
                />
              )}
            </>
          ) : (
            <>
              {currentStep === 1 && (
                <WizardStep1ClientMachine
                  formData={formData}
                  updateFormData={updateFormData}
                  clients={clients}
                  machines={filteredMachines}
                  onClientsRefresh={() => refetchClients()}
                  onMachinesRefresh={() => refetchMachines()}
                />
              )}
              {currentStep === 2 && (
                <WizardStep2TypeDuration formData={formData} updateFormData={updateFormData} />
              )}
              {currentStep === 3 && (
                <WizardStep3Pricing
                  formData={formData}
                  updateFormData={updateFormData}
                  selectedMachineType={selectedMachineType}
                />
              )}
              {currentStep === 4 && (
                <WizardStep4Options
                  formData={formData}
                  updateFormData={updateFormData}
                  durationMonths={formData.duration_months}
                  monthlyFee={formData.monthly_fee}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigation - fixed on mobile, above bottom tab bar */}
      <div className="fixed bottom-14 left-0 right-0 z-40 bg-background border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-between gap-2 sm:static sm:bottom-auto sm:border-0 sm:p-0 sm:pb-0 sm:bg-transparent">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentStep === 1}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Indietro
        </Button>

        {currentStep < maxStep ? (
          <Button onClick={handleNext}>
            Avanti
            <ArrowRight className="h-4 w-4 ml-2" />
          </Button>
        ) : (
          <Button 
            onClick={handleSubmit} 
            disabled={createContract.isPending}
            className="bg-primary"
          >
            {createContract.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creazione...
              </>
            ) : (
              <>
                <Check className="h-4 w-4 mr-2" />
                Crea Contratto
              </>
            )}
          </Button>
        )}
      </div>
    </div>
    </>
  );
}
