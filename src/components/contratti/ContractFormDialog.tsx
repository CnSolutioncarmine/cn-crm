import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  CalendarIcon, 
  Loader2, 
  Clock, 
  Building2, 
  FileText, 
  Euro, 
  Printer, 
  Settings
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { GiftToggleCard } from "@/components/contratti/wizard/GiftToggleCard";
import { calculateEffectiveEndDate } from "@/utils/contractEndDate";
import { 
  useCreateContract, 
  useUpdateContract, 
  type Contract, 
  type ContractType, 
  type ContractStatus, 
  type SlaType,
  type BillingFrequency,
  type ThresholdType
} from "@/hooks/useContracts";
import { toast } from "sonner";

interface ContractFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract?: Contract | null;
}

const contractTypes: { value: ContractType; label: string; prefix: string }[] = [
  { value: "noleggio_finanziato", label: "Noleggio Finanziato", prefix: "FIN" },
  { value: "noleggio_diretto", label: "Noleggio Diretto", prefix: "NOL" },
  { value: "carnet_ore", label: "Carnet ad Ore", prefix: "CAR" },
  { value: "noleggio", label: "Noleggio", prefix: "NOL" },
  { value: "full_service", label: "Full Service", prefix: "FUL" },
  { value: "pay_per_copy", label: "Pay per Copy", prefix: "COP" },
  { value: "assistenza", label: "Assistenza", prefix: "MAN" },
];

const contractStatuses: { value: ContractStatus; label: string }[] = [
  { value: "bozza", label: "Bozza" },
  { value: "attivo", label: "Attivo" },
  { value: "sospeso", label: "Sospeso" },
  { value: "scaduto", label: "Scaduto" },
  { value: "cessato", label: "Cessato" },
];

const slaOptions: { value: SlaType; label: string }[] = [
  { value: "8h", label: "8 ore" },
  { value: "24h", label: "24 ore" },
  { value: "48h", label: "48 ore" },
];

const billingFrequencies: { value: BillingFrequency; label: string }[] = [
  { value: "mensile", label: "Mensile" },
  { value: "trimestrale", label: "Trimestrale" },
  { value: "semestrale", label: "Semestrale" },
  { value: "annuale", label: "Annuale" },
  { value: "biennale", label: "Biennale" },
  { value: "quinquennale", label: "Quinquennale" },
];

const durationOptions = [12, 24, 36, 48, 60];

export function ContractFormDialog({ open, onOpenChange, contract }: ContractFormDialogProps) {
  const [isDirty, setIsDirty] = useState(false);
  const { data: clients = [] } = useClients();
  const { data: machines = [] } = useMachines();
  const createContract = useCreateContract();
  const updateContract = useUpdateContract();

  const [formData, setFormData] = useState({
    client_id: "",
    machine_id: "",
    contract_type: "noleggio_diretto" as ContractType,
    status: "bozza" as ContractStatus,
    start_date: new Date(),
    duration_months: 36,
    monthly_fee: 0,
    included_copies_bw: 0,
    included_copies_color: 0,
    extra_copy_cost_bw: 0.01,
    extra_copy_cost_color: 0.08,
    toner_included: true,
    assistance_included: true,
    parts_included: true,
    sla: "" as SlaType | "",
    istat_indexed: false,
    istat_percentage: 0,
    early_termination_penalty: 0,
    auto_renewal: false,
    renewal_months: 12,
    billing_day: 1,
    notes: "",
    installation_cost: 0,
    fee_billing_frequency: "mensile" as BillingFrequency,
    copies_billing_frequency_mono: "mensile" as BillingFrequency,
    copies_billing_frequency_color: "mensile" as BillingFrequency,
    threshold_type: "relative" as ThresholdType,
    absolute_threshold_mono: 0,
    absolute_threshold_color: 0,
    excess_copies_billing_frequency: "mensile" as BillingFrequency,
    carnet_hours: 0,
    carnet_hourly_rate: 0,
    excess_notification_enabled: false,
    excess_notification_threshold_bw: null as number | null,
    excess_notification_threshold_color: null as number | null,
    is_gift: false,
    default_page_format: "a4" as "a4" | "a5",
  });

  const isEditing = !!contract;
  const isCarnetContract = formData.contract_type === "carnet_ore";

  useEffect(() => {
    if (contract) {
      setFormData({
        client_id: contract.client_id,
        machine_id: contract.machine_id || "",
        contract_type: contract.contract_type,
        status: contract.status,
        start_date: new Date(contract.start_date),
        duration_months: contract.duration_months,
        monthly_fee: contract.monthly_fee,
        included_copies_bw: contract.included_copies_bw,
        included_copies_color: contract.included_copies_color,
        extra_copy_cost_bw: contract.extra_copy_cost_bw,
        extra_copy_cost_color: contract.extra_copy_cost_color,
        toner_included: contract.toner_included,
        assistance_included: contract.assistance_included,
        parts_included: contract.parts_included,
        sla: contract.sla || "",
        istat_indexed: contract.istat_indexed,
        istat_percentage: contract.istat_percentage,
        early_termination_penalty: contract.early_termination_penalty,
        auto_renewal: contract.auto_renewal,
        renewal_months: contract.renewal_months,
        billing_day: contract.billing_day,
        notes: contract.notes || "",
        installation_cost: contract.installation_cost || 0,
        fee_billing_frequency: contract.fee_billing_frequency || "mensile",
        copies_billing_frequency_mono: contract.copies_billing_frequency_mono || "mensile",
        copies_billing_frequency_color: contract.copies_billing_frequency_color || "mensile",
        threshold_type: contract.threshold_type || "relative",
        absolute_threshold_mono: contract.absolute_threshold_mono || 0,
        absolute_threshold_color: contract.absolute_threshold_color || 0,
        excess_copies_billing_frequency: contract.excess_copies_billing_frequency || "mensile",
        carnet_hours: contract.carnet_hours || 0,
        carnet_hourly_rate: contract.carnet_hourly_rate || 0,
        excess_notification_enabled: (contract as any).excess_notification_enabled || false,
        excess_notification_threshold_bw: (contract as any).excess_notification_threshold_bw || null,
        excess_notification_threshold_color: (contract as any).excess_notification_threshold_color || null,
        is_gift: (contract as any).is_gift ?? false,
        default_page_format: (((contract as any).default_page_format === 'a5') ? 'a5' : 'a4') as 'a4' | 'a5',
      });
    } else {
      setFormData({
        client_id: "",
        machine_id: "",
        contract_type: "noleggio_diretto",
        status: "bozza",
        start_date: new Date(),
        duration_months: 36,
        monthly_fee: 0,
        included_copies_bw: 0,
        included_copies_color: 0,
        extra_copy_cost_bw: 0.01,
        extra_copy_cost_color: 0.08,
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
        installation_cost: 0,
        fee_billing_frequency: "mensile",
        copies_billing_frequency_mono: "mensile",
        copies_billing_frequency_color: "mensile",
        threshold_type: "relative",
        absolute_threshold_mono: 0,
        absolute_threshold_color: 0,
        excess_copies_billing_frequency: "mensile",
        carnet_hours: 0,
        carnet_hourly_rate: 0,
        excess_notification_enabled: false,
        excess_notification_threshold_bw: null,
        excess_notification_threshold_color: null,
        is_gift: false,
        default_page_format: 'a4',
      });
    }
    setIsDirty(false);
  }, [contract, open]);

  const isCarnetForm = formData.contract_type === "carnet_ore";
  const endDate = isCarnetForm
    ? (() => {
        const d = new Date(formData.start_date);
        d.setMonth(d.getMonth() + formData.duration_months);
        return d;
      })()
    : calculateEffectiveEndDate(
        formData.start_date,
        formData.duration_months,
        formData.fee_billing_frequency
      );

  const getContractNumberPreview = () => {
    const typeConfig = contractTypes.find(t => t.value === formData.contract_type);
    const prefix = typeConfig?.prefix || "CNT";
    const year = new Date().getFullYear().toString().slice(-2);
    return `${prefix}XXXXX/${year}`;
  };

  const filteredMachines = formData.client_id
    ? machines.filter((m) => m.client_id === formData.client_id)
    : machines;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.client_id) {
      toast.error("Seleziona un cliente");
      return;
    }

    if (!isCarnetContract && !formData.is_gift && formData.monthly_fee <= 0) {
      toast.error("Inserisci un canone valido");
      return;
    }

    if (isCarnetContract && formData.carnet_hours <= 0) {
      toast.error("Inserisci le ore del carnet");
      return;
    }

    const payload = {
      client_id: formData.client_id,
      machine_id: formData.machine_id || null,
      contract_type: formData.contract_type,
      status: formData.status,
      start_date: format(formData.start_date, "yyyy-MM-dd"),
      end_date: format(endDate, "yyyy-MM-dd"),
      duration_months: formData.duration_months,
      monthly_fee: formData.is_gift ? 0 : formData.monthly_fee,
      is_gift: formData.is_gift,
      included_copies_bw: formData.included_copies_bw,
      included_copies_color: formData.included_copies_color,
      extra_copy_cost_bw: formData.extra_copy_cost_bw,
      extra_copy_cost_color: formData.extra_copy_cost_color,
      toner_included: formData.toner_included,
      assistance_included: formData.assistance_included,
      parts_included: formData.parts_included,
      sla: formData.sla || null,
      istat_indexed: formData.istat_indexed,
      istat_percentage: formData.istat_percentage,
      early_termination_penalty: formData.early_termination_penalty,
      auto_renewal: formData.auto_renewal,
      renewal_months: formData.renewal_months,
      billing_day: formData.billing_day,
      notes: formData.notes || null,
      installation_cost: formData.installation_cost,
      fee_billing_frequency: formData.fee_billing_frequency,
      copies_billing_frequency_mono: formData.copies_billing_frequency_mono,
      copies_billing_frequency_color: formData.copies_billing_frequency_color,
      threshold_type: formData.threshold_type,
      absolute_threshold_mono: formData.threshold_type === "absolute" ? formData.absolute_threshold_mono : null,
      absolute_threshold_color: formData.threshold_type === "absolute" ? formData.absolute_threshold_color : null,
      excess_copies_billing_frequency: formData.excess_copies_billing_frequency,
      carnet_hours: formData.carnet_hours,
      carnet_hourly_rate: formData.carnet_hourly_rate,
      excess_notification_enabled: formData.excess_notification_enabled,
      excess_notification_threshold_bw: formData.excess_notification_threshold_bw,
      excess_notification_threshold_color: formData.excess_notification_threshold_color,
      default_page_format: formData.default_page_format,
    };

    try {
      if (isEditing) {
        await updateContract.mutateAsync({ id: contract.id, ...payload });
      } else {
        await createContract.mutateAsync(payload);
      }
      onOpenChange(false);
    } catch (error) {
      console.error(error);
    }
  };

  const isPending = createContract.isPending || updateContract.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0" isDirty={isDirty}>
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <FileText className="h-5 w-5" />
            {isEditing ? "Modifica Contratto" : "Nuovo Contratto"}
          </DialogTitle>
          {!isEditing && (
            <p className="text-sm text-muted-foreground mt-1">
              Compila i dati per creare un nuovo contratto. Il codice verrà generato automaticamente.
            </p>
          )}
        </DialogHeader>

        <ScrollArea className="flex-1">
          <form onSubmit={handleSubmit} onChange={() => setIsDirty(true)} className="p-6 space-y-6">
            
            {/* SECTION 1: Contract Type & Client */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">1</div>
                <span>Tipo Contratto e Cliente</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pl-8">
                <div className="space-y-2">
                  <Label>Tipo Contratto *</Label>
                  <Select
                    value={formData.contract_type}
                    onValueChange={(v) => setFormData((p) => ({ ...p, contract_type: v as ContractType }))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {contractTypes.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="font-mono text-xs">{t.prefix}</Badge>
                            {t.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Codice Contratto</Label>
                  <div className="h-11 px-3 flex items-center bg-muted rounded-md border font-mono text-sm">
                    {getContractNumberPreview()}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Stato</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => setFormData((p) => ({ ...p, status: v as ContractStatus }))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {contractStatuses.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-8">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Cliente *
                  </Label>
                  <Select
                    value={formData.client_id}
                    onValueChange={(v) => setFormData((p) => ({ ...p, client_id: v, machine_id: "" }))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Seleziona cliente" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.company_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Printer className="h-4 w-4" />
                    Macchina
                  </Label>
                  <Select
                    value={formData.machine_id || "__none__"}
                    onValueChange={(v) => setFormData((p) => ({ ...p, machine_id: v === "__none__" ? "" : v }))}
                    disabled={!formData.client_id}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Seleziona macchina" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nessuna</SelectItem>
                      {filteredMachines.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.brand} {m.model} - {m.serial_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <Separator />

            {/* SECTION 2: Duration & Dates */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">2</div>
                <span>Durata e Date</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pl-8">
                <div className="space-y-2">
                  <Label>Data Inizio</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full h-11 justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(formData.start_date, "dd/MM/yyyy", { locale: it })}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={formData.start_date}
                        onSelect={(d) => d && setFormData((p) => ({ ...p, start_date: d }))}
                        initialFocus
                        className="p-3 pointer-events-auto"
                        locale={it}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label>Durata (mesi)</Label>
                  <Select
                    value={String(formData.duration_months)}
                    onValueChange={(v) => setFormData((p) => ({ ...p, duration_months: parseInt(v) }))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {durationOptions.map((d) => (
                        <SelectItem key={d} value={String(d)}>
                          {d} mesi ({d / 12} anni)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Data Fine</Label>
                  <div className="h-11 px-3 flex items-center bg-muted rounded-md border text-sm">
                    {format(endDate, "dd/MM/yyyy", { locale: it })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Costo Installazione €</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    className="h-11"
                    value={formData.installation_cost}
                    onChange={(e) => setFormData((p) => ({ ...p, installation_cost: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* SECTION 3: Carnet (only for carnet_ore) */}
            {isCarnetContract && (
              <>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-amber-600 font-semibold">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white text-xs">
                      <Clock className="h-3 w-3" />
                    </div>
                    <span>Configurazione Carnet Ore</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-8">
                    <div className="space-y-2">
                      <Label>Ore Iniziali Carnet *</Label>
                      <Input
                        type="number"
                        step="0.5"
                        min="0"
                        className="h-11"
                        value={formData.carnet_hours}
                        onChange={(e) => setFormData((p) => ({ ...p, carnet_hours: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Tariffa Oraria (€)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="h-11"
                        value={formData.carnet_hourly_rate}
                        onChange={(e) => setFormData((p) => ({ ...p, carnet_hourly_rate: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>
                  
                  {isEditing && contract?.carnet_hours_remaining !== undefined && (
                    <div className="pl-8">
                      <div className="inline-flex items-center gap-2 px-3 py-2 bg-amber-100 dark:bg-amber-900/30 rounded-lg text-amber-700 dark:text-amber-400 text-sm">
                        <Clock className="h-4 w-4" />
                        Ore rimanenti: <strong>{contract.carnet_hours_remaining}h</strong> su {contract.carnet_hours}h
                      </div>
                    </div>
                  )}
                </div>
                <Separator />
              </>
            )}

            {/* SECTION 4: Pricing (only for non-carnet) */}
            {!isCarnetContract && (
              <>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-primary font-semibold">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">
                      <Euro className="h-3 w-3" />
                    </div>
                    <span>Canone e Fatturazione</span>
                  </div>

                  <div className="pl-8">
                    <GiftToggleCard
                      checked={formData.is_gift}
                      onChange={(v) =>
                        setFormData((p) => ({ ...p, is_gift: v, monthly_fee: v ? 0 : p.monthly_fee }))
                      }
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pl-8">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        Canone Mensile (€ + IVA) *
                        {formData.is_gift && (
                          <Badge className="bg-green-600 hover:bg-green-600 text-white">🎁 OMAGGIO</Badge>
                        )}
                      </Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="h-11 text-lg font-semibold"
                        value={formData.monthly_fee}
                        disabled={formData.is_gift}
                        onChange={(e) => setFormData((p) => ({ ...p, monthly_fee: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Frequenza Fatturazione</Label>
                      <Select
                        value={formData.fee_billing_frequency}
                        onValueChange={(v) => setFormData((p) => ({ ...p, fee_billing_frequency: v as BillingFrequency }))}
                      >
                        <SelectTrigger className="h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {billingFrequencies.map((f) => (
                            <SelectItem key={f.value} value={f.value}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Giorno Fatturazione</Label>
                      <Input
                        type="number"
                        min="1"
                        max="28"
                        className="h-11"
                        value={formData.billing_day}
                        onChange={(e) => setFormData((p) => ({ ...p, billing_day: parseInt(e.target.value) || 1 }))}
                      />
                    </div>
                  </div>
                </div>
                
                <Separator />

                {/* SECTION 5: Copies */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-primary font-semibold">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">
                      <Printer className="h-3 w-3" />
                    </div>
                    <span>Copie Incluse e Soglie</span>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-8">
                    <div className="md:col-span-2 p-3 border rounded-lg bg-amber-50/40 dark:bg-amber-900/10 space-y-1">
                      <Label className="text-xs font-medium">Formato di conteggio pagine</Label>
                      <Select
                        value={formData.default_page_format}
                        onValueChange={(v) => setFormData((p) => ({ ...p, default_page_format: v as 'a4' | 'a5' }))}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="a4">A4 — standard (1 click MFP = 1 copia)</SelectItem>
                          <SelectItem value="a5">A5 — 1 click MFP = 2 copie A5</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-[11px] text-muted-foreground">
                        {formData.default_page_format === 'a5'
                          ? 'Copie incluse, soglie e prezzi sono espressi in pagine A5. Conversione automatica dai contatori MFP (sempre A4).'
                          : 'Conteggio standard A4. Cambia in A5 se contrattualmente le pagine sono fatturate a metà.'}
                      </p>
                    </div>
                    <div className="p-4 border rounded-lg space-y-4">
                      <h4 className="font-medium text-sm flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-gray-700"></span>
                        Bianco/Nero{formData.default_page_format === 'a5' ? ' (A5)' : ''}
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Copie Incluse{formData.default_page_format === 'a5' ? ' (A5)' : ''}</Label>
                          <Input
                            type="number"
                            min="0"
                            className="h-9"
                            value={formData.included_copies_bw}
                            onChange={(e) => setFormData((p) => ({ ...p, included_copies_bw: parseInt(e.target.value) || 0 }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Costo Extra €</Label>
                          <Input
                            type="number"
                            step="0.001"
                            min="0"
                            className="h-9"
                            value={formData.extra_copy_cost_bw}
                            onChange={(e) => setFormData((p) => ({ ...p, extra_copy_cost_bw: parseFloat(e.target.value) || 0 }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Frequenza Conguaglio</Label>
                        <Select
                          value={formData.copies_billing_frequency_mono}
                          onValueChange={(v) => setFormData((p) => ({ ...p, copies_billing_frequency_mono: v as BillingFrequency }))}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {billingFrequencies.map((f) => (
                              <SelectItem key={f.value} value={f.value}>
                                {f.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="p-4 border rounded-lg space-y-4">
                      <h4 className="font-medium text-sm flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full bg-gradient-to-r from-cyan-500 via-yellow-500 to-pink-500"></span>
                        Colore{formData.default_page_format === 'a5' ? ' (A5)' : ''}
                      </h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Copie Incluse{formData.default_page_format === 'a5' ? ' (A5)' : ''}</Label>
                          <Input
                            type="number"
                            min="0"
                            className="h-9"
                            value={formData.included_copies_color}
                            onChange={(e) => setFormData((p) => ({ ...p, included_copies_color: parseInt(e.target.value) || 0 }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Costo Extra €</Label>
                          <Input
                            type="number"
                            step="0.001"
                            min="0"
                            className="h-9"
                            value={formData.extra_copy_cost_color}
                            onChange={(e) => setFormData((p) => ({ ...p, extra_copy_cost_color: parseFloat(e.target.value) || 0 }))}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Frequenza Conguaglio</Label>
                        <Select
                          value={formData.copies_billing_frequency_color}
                          onValueChange={(v) => setFormData((p) => ({ ...p, copies_billing_frequency_color: v as BillingFrequency }))}
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {billingFrequencies.map((f) => (
                              <SelectItem key={f.value} value={f.value}>
                                {f.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Threshold Type */}
                  <div className="pl-8 space-y-3">
                    <Label>Tipo Soglia Copie</Label>
                    <RadioGroup
                      value={formData.threshold_type}
                      onValueChange={(v) => setFormData((p) => ({ ...p, threshold_type: v as ThresholdType }))}
                      className="flex gap-6"
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="relative" id="relative" />
                        <Label htmlFor="relative" className="font-normal cursor-pointer">Relativa (mensile)</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="absolute" id="absolute" />
                        <Label htmlFor="absolute" className="font-normal cursor-pointer">Assoluta (totale periodo)</Label>
                      </div>
                    </RadioGroup>

                    {formData.threshold_type === "absolute" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3 p-3 bg-muted/50 rounded-lg">
                        <div className="space-y-1">
                          <Label className="text-xs">Soglia Assoluta B/N</Label>
                          <Input
                            type="number"
                            min="0"
                            className="h-9"
                            value={formData.absolute_threshold_mono}
                            onChange={(e) => setFormData((p) => ({ ...p, absolute_threshold_mono: parseInt(e.target.value) || 0 }))}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Soglia Assoluta Colore</Label>
                          <Input
                            type="number"
                            min="0"
                            className="h-9"
                            value={formData.absolute_threshold_color}
                            onChange={(e) => setFormData((p) => ({ ...p, absolute_threshold_color: parseInt(e.target.value) || 0 }))}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-8">
                    <div className="space-y-2">
                      <Label>Conteggio Copie Eccedenti</Label>
                      <Select
                        value={formData.excess_copies_billing_frequency}
                        onValueChange={(v) => setFormData((p) => ({ ...p, excess_copies_billing_frequency: v as BillingFrequency }))}
                      >
                        <SelectTrigger className="h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {billingFrequencies.map((f) => (
                            <SelectItem key={f.value} value={f.value}>
                              {f.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                
                <Separator />
              </>
            )}

            {/* SECTION: Includes & Options */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">
                  <Settings className="h-3 w-3" />
                </div>
                <span>Servizi Inclusi e Opzioni</span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pl-8">
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Switch
                    checked={formData.toner_included}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, toner_included: c }))}
                  />
                  <Label className="text-sm">Toner incluso</Label>
                </div>
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Switch
                    checked={formData.assistance_included}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, assistance_included: c }))}
                  />
                  <Label className="text-sm">Assistenza</Label>
                </div>
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Switch
                    checked={formData.parts_included}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, parts_included: c }))}
                  />
                  <Label className="text-sm">Ricambi</Label>
                </div>
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Switch
                    checked={formData.auto_renewal}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, auto_renewal: c }))}
                  />
                  <Label className="text-sm">Rinnovo auto</Label>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pl-8">
                <div className="space-y-2">
                  <Label>SLA</Label>
                  <Select
                    value={formData.sla || "__none__"}
                    onValueChange={(v) => setFormData((p) => ({ ...p, sla: v === "__none__" ? "" : v as SlaType }))}
                  >
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Nessuno" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Nessuno</SelectItem>
                      {slaOptions.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          {s.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Mesi Rinnovo</Label>
                  <Input
                    type="number"
                    min="1"
                    className="h-11"
                    value={formData.renewal_months}
                    onChange={(e) => setFormData((p) => ({ ...p, renewal_months: parseInt(e.target.value) || 12 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Penale Recesso €</Label>
                  <Input
                    type="number"
                    min="0"
                    className="h-11"
                    value={formData.early_termination_penalty}
                    onChange={(e) => setFormData((p) => ({ ...p, early_termination_penalty: parseFloat(e.target.value) || 0 }))}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={formData.istat_indexed}
                      onCheckedChange={(c) => setFormData((p) => ({ ...p, istat_indexed: c }))}
                    />
                    <Label>ISTAT</Label>
                  </div>
                  {formData.istat_indexed && (
                    <Input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      className="h-11"
                      placeholder="% ISTAT"
                      value={formData.istat_percentage}
                      onChange={(e) => setFormData((p) => ({ ...p, istat_percentage: parseFloat(e.target.value) || 0 }))}
                    />
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* SECTION: Excess Notifications */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs">7</div>
                <span>Notifiche Eccedenze</span>
              </div>
              
              <div className="pl-8 space-y-4">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.excess_notification_enabled}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, excess_notification_enabled: c }))}
                  />
                  <Label>Abilita notifiche quando le copie eccedenti superano la soglia</Label>
                </div>

                {formData.excess_notification_enabled && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Soglia Copie B/N Eccedenti</Label>
                      <Input
                        type="number"
                        min="0"
                        className="h-11"
                        placeholder="es. 1000"
                        value={formData.excess_notification_threshold_bw || ''}
                        onChange={(e) => setFormData((p) => ({ 
                          ...p, 
                          excess_notification_threshold_bw: e.target.value ? parseInt(e.target.value) : null 
                        }))}
                      />
                      <p className="text-xs text-muted-foreground">
                        Riceverai una notifica quando le copie B/N eccedenti superano questo valore
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>Soglia Copie Colore Eccedenti</Label>
                      <Input
                        type="number"
                        min="0"
                        className="h-11"
                        placeholder="es. 500"
                        value={formData.excess_notification_threshold_color || ''}
                        onChange={(e) => setFormData((p) => ({ 
                          ...p, 
                          excess_notification_threshold_color: e.target.value ? parseInt(e.target.value) : null 
                        }))}
                      />
                      <p className="text-xs text-muted-foreground">
                        Riceverai una notifica quando le copie colore eccedenti superano questo valore
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Notes */}
            <div className="space-y-2 pl-8">
              <Label>Note</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Eventuali note sul contratto..."
                rows={3}
              />
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Annulla
              </Button>
              <Button type="submit" disabled={isPending} className="min-w-32">
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Salvataggio...
                  </>
                ) : isEditing ? (
                  "Salva Modifiche"
                ) : (
                  "Crea Contratto"
                )}
              </Button>
            </div>
          </form>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
