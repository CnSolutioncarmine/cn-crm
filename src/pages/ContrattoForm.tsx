import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
  Building2, 
  FileText, 
  Printer,
  Monitor,
  ArrowLeft,
  Save,
  Edit2,
  Check,
  X,
  Download,
  ClipboardCheck,
  ChevronDown
} from "lucide-react";
import { downloadRentalContractPdf, printRentalContractPdf } from "@/lib/rentalContractPdfGenerator";
import { downloadInstallationReportPdf, printInstallationReportPdf } from "@/lib/installationReportPdfGenerator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { useActiveContractMachines } from "@/hooks/useContractMachines";
import { calculateMaturityDate, calculateEffectiveEndDate } from "@/utils/contractEndDate";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { 
  useContract,
  useCreateContract, 
  useUpdateContract, 
  type ContractType, 
  type ContractStatus, 
  type SlaType,
  type BillingFrequency,
  type ThresholdType
} from "@/hooks/useContracts";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const contractTypes: { value: ContractType; label: string; prefix: string }[] = [
  { value: "noleggio_finanziato", label: "Noleggio Finanziato", prefix: "FIN" },
  { value: "noleggio_diretto", label: "Noleggio Diretto", prefix: "NOL" },
  { value: "noleggio_computer" as ContractType, label: "Noleggio Computer", prefix: "CMP" },
  { value: "assistenza_firewall" as ContractType, label: "Assistenza Firewall", prefix: "FWL" },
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

export default function ContrattoForm() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditing = !!id && id !== "nuovo";
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  
  const { data: contract, isLoading: contractLoading } = useContract(isEditing ? id : undefined);
  const { data: clients = [] } = useClients();
  const { data: machines = [] } = useMachines();
  const { activeMachines: contractMachines = [] } = useActiveContractMachines(isEditing ? id : undefined);
  const createContract = useCreateContract();
  const updateContract = useUpdateContract();

  // Redirect commerciale users - they can only view, not edit/create
  useEffect(() => {
    if (isCommerciale) navigate("/contratti", { replace: true });
  }, [isCommerciale, navigate]);

  const [editingContractNumber, setEditingContractNumber] = useState(false);
  const [contractNumber, setContractNumber] = useState("");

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
    bank_practice_number: "",
    bank_received_amount: 0,
    top_up: 0,
  });

  const isCarnetContract = formData.contract_type === "carnet_ore";
  const isComputerContract = (formData.contract_type as string) === "noleggio_computer" || (formData.contract_type as string) === "assistenza_firewall";
  const showPrinterSpecificFields = !isCarnetContract && !isComputerContract;

  useEffect(() => {
    if (contract) {
      setContractNumber(contract.contract_number);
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
        bank_practice_number: contract.bank_practice_number || "",
        bank_received_amount: (contract as any).bank_received_amount || 0,
        top_up: (contract as any).top_up || 0,
      });
    }
  }, [contract]);

  const isCarnetForm = formData.contract_type === "carnet_ore";
  const maturityDate = calculateMaturityDate(formData.start_date, formData.duration_months);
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

    if (!isCarnetContract && formData.monthly_fee <= 0) {
      toast.error("Inserisci un canone valido");
      return;
    }

    if (isCarnetContract && formData.carnet_hours <= 0) {
      toast.error("Inserisci le ore del carnet");
      return;
    }

    if (isComputerContract && !formData.machine_id) {
      toast.error("Seleziona almeno un dispositivo per il contratto computer");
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
      monthly_fee: formData.monthly_fee,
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
      bank_practice_number: formData.contract_type === "noleggio_finanziato" ? (formData.bank_practice_number || null) : null,
      bank_received_amount: formData.contract_type === "noleggio_finanziato" ? (formData.bank_received_amount || null) : null,
      top_up: formData.top_up > 0 ? formData.top_up : null,
      ...(isEditing && contractNumber !== contract?.contract_number ? { contract_number: contractNumber } : {}),
    };

    try {
      if (isEditing && contract) {
        await updateContract.mutateAsync({ id: contract.id, ...payload });
        toast.success("Contratto aggiornato");
      } else {
        await createContract.mutateAsync(payload);
        toast.success("Contratto creato");
      }
      navigate("/contratti");
    } catch (error) {
      console.error(error);
    }
  };

  const isPending = createContract.isPending || updateContract.isPending;

  if (isEditing && contractLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/contratti")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <FileText className="h-6 w-6" />
              {isEditing ? "Modifica Contratto" : "Nuovo Contratto"}
            </h1>
            <p className="text-muted-foreground text-sm">
              {isEditing ? "Modifica i dati del contratto" : "Compila i dati per creare un nuovo contratto"}
            </p>
          </div>
        </div>
        
        {/* PDF Actions - only when editing */}
        {isEditing && contract && (() => {
          const fullClient = clients.find(c => c.id === contract.client_id);
          const fullMachine = machines.find(m => m.id === contract.machine_id);
          const pdfData = {
            contract: {
              ...contract,
              client: fullClient ? {
                id: fullClient.id,
                company_name: fullClient.company_name,
                legal_address: fullClient.legal_address,
                installation_address: fullClient.installation_address,
                vat_number: fullClient.vat_number,
                fiscal_code: fullClient.fiscal_code,
              } : contract.client,
              machine: fullMachine ? {
                id: fullMachine.id,
                brand: fullMachine.brand,
                model: fullMachine.model,
                serial_number: fullMachine.serial_number,
                installation_address: fullMachine.installation_address,
              } : contract.machine,
            },
            companyInfo: currentCompany ? {
              name: currentCompany.name || "CN SOLUTION S.R.L.",
              address: `${currentCompany.address || ""} - ${currentCompany.city || ""} (${currentCompany.province || ""})`.trim(),
              phone: currentCompany.phone ? `Tel. ${currentCompany.phone}` : "",
              email: currentCompany.email || "",
              capitaleSociale: "Euro 4.500 interamente versato",
              logo_url: currentCompany.logo_url,
            } : undefined,
            // Include all contract machines (MIFs)
            contractMachines: contractMachines.map(cm => ({
              id: cm.id,
              machine_id: cm.machine_id,
              is_primary: cm.is_primary,
              location_address: cm.location_address,
              machine: cm.machine ? {
                id: cm.machine.id,
                brand: cm.machine.brand,
                model: cm.machine.model,
                serial_number: cm.machine.serial_number,
              } : undefined,
            })),
          };
          return (
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" className="gap-2">
                    <Printer className="h-4 w-4" />
                    Stampa
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => printRentalContractPdf(pdfData)}>
                    <FileText className="h-4 w-4 mr-2" />
                    Stampa Contratto
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => printInstallationReportPdf(pdfData)}>
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    Stampa Verbale Installazione
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    Scarica
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => downloadRentalContractPdf(pdfData)}>
                    <FileText className="h-4 w-4 mr-2" />
                    Scarica Contratto PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => downloadInstallationReportPdf(pdfData)}>
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    Scarica Verbale Installazione PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        })()}
      </div>

      <form onSubmit={handleSubmit}>
        {/* Contract Number (only show when editing) */}
        {isEditing && contract && (
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Label className="text-muted-foreground">Numero Contratto:</Label>
                  {editingContractNumber ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={contractNumber}
                        onChange={(e) => setContractNumber(e.target.value)}
                        className="w-48 h-9 font-mono"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setEditingContractNumber(false)}
                      >
                        <Check className="h-4 w-4 text-green-500" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => {
                          setContractNumber(contract.contract_number);
                          setEditingContractNumber(false);
                        }}
                      >
                        <X className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-base px-3 py-1">
                        {contractNumber}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setEditingContractNumber(true)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 1: Contract Type & Client */}
        <Card className="mb-6">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">1</div>
              Tipo Contratto e Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
              
              {!isEditing && (
                <div className="space-y-2">
                  <Label>Codice Contratto</Label>
                  <div className="h-11 px-3 flex items-center bg-muted rounded-md border font-mono text-sm">
                    {getContractNumberPreview()}
                  </div>
                  <p className="text-xs text-muted-foreground">Generato automaticamente</p>
                </div>
              )}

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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  {isComputerContract ? <Monitor className="h-4 w-4" /> : <Printer className="h-4 w-4" />}
                  {isComputerContract ? "Dispositivo" : "Macchina"}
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
          </CardContent>
        </Card>

        {/* SECTION: Bank Practice Number (only for noleggio_finanziato) */}
        {formData.contract_type === "noleggio_finanziato" && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Building2 className="h-5 w-5 text-primary" />
                Dati Finanziamento
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Numero Pratica Banca</Label>
                  <Input
                    value={formData.bank_practice_number}
                    onChange={(e) => setFormData((p) => ({ ...p, bank_practice_number: e.target.value }))}
                    placeholder="Es. FIN-2024-00123"
                    className="h-11 font-mono"
                  />
                  <p className="text-xs text-muted-foreground">
                    Numero identificativo della pratica presso l'ente finanziatore
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Importo Ricevuto dalla Banca (€)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.bank_received_amount || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, bank_received_amount: parseFloat(e.target.value) || 0 }))}
                    placeholder="Es. 15000.00"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    Importo una tantum ricevuto dalla banca (ricavo effettivo)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Top-Up (€, opzionale)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.top_up || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, top_up: parseFloat(e.target.value) || 0 }))}
                    placeholder="Es. 500.00"
                    className="h-11"
                  />
                  <p className="text-xs text-muted-foreground">
                    Eventuale integrazione pagata dall'azienda (conteggiato come costo)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Proprietario Finanziario</Label>
                  <div className="h-11 px-3 flex items-center bg-muted rounded-md border text-sm">
                    {formData.machine_id ? (
                      (() => {
                        const selectedMachine = machines.find(m => m.id === formData.machine_id);
                        return selectedMachine?.financing_bank?.name || <span className="text-muted-foreground italic">Da impostare sulla macchina</span>;
                      })()
                    ) : (
                      <span className="text-muted-foreground italic">Seleziona una macchina</span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Configurato nella scheda della macchina (MIF)
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 2: Duration & Dates */}
        <Card className="mb-6">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">2</div>
              Durata e Date
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                <Label>Giorno Fatturazione</Label>
                <Select
                  value={String(formData.billing_day)}
                  onValueChange={(v) => setFormData((p) => ({ ...p, billing_day: parseInt(v) }))}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 5, 10, 15, 20, 25].map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SECTION 3: Carnet (only for carnet contracts) */}
        {isCarnetContract && (
          <Card className="mb-6">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">3</div>
                Carnet Ore
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Ore Incluse *</Label>
                  <Input
                    type="number"
                    min={0}
                    value={formData.carnet_hours || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, carnet_hours: parseFloat(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tariffa Oraria (€)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    value={formData.carnet_hourly_rate || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, carnet_hourly_rate: parseFloat(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* SECTION 4: Fees & Billing */}
        <Card className="mb-6">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">{isCarnetContract ? "4" : "3"}</div>
              Canone e Fatturazione
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Canone Mensile (€) *</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={formData.monthly_fee || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, monthly_fee: parseFloat(e.target.value) || 0 }))}
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label>Frequenza Canone</Label>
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
                <Label>Costo Installazione (€)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={formData.installation_cost || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, installation_cost: parseFloat(e.target.value) || 0 }))}
                  className="h-11"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* SECTION 5: Copies & Thresholds */}
        {showPrinterSpecificFields && (
          <Card className="mb-6">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">4</div>
                Copie Incluse e Soglie
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Copie B/N Incluse</Label>
                  <Input
                    type="number"
                    min={0}
                    value={formData.included_copies_bw || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, included_copies_bw: parseInt(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Copie Colore Incluse</Label>
                  <Input
                    type="number"
                    min={0}
                    value={formData.included_copies_color || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, included_copies_color: parseInt(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Costo Copia B/N Extra (€)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.001}
                    value={formData.extra_copy_cost_bw || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, extra_copy_cost_bw: parseFloat(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Costo Copia Colore Extra (€)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.001}
                    value={formData.extra_copy_cost_color || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, extra_copy_cost_color: parseFloat(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <Label>Tipo Soglia</Label>
                <RadioGroup
                  value={formData.threshold_type}
                  onValueChange={(v) => setFormData((p) => ({ ...p, threshold_type: v as ThresholdType }))}
                  className="flex gap-6"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="relative" id="relative" />
                    <Label htmlFor="relative" className="font-normal">Relativa (% periodo)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="absolute" id="absolute" />
                    <Label htmlFor="absolute" className="font-normal">Assoluta (numero fisso)</Label>
                  </div>
                </RadioGroup>
              </div>

              {formData.threshold_type === "absolute" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Soglia Assoluta B/N</Label>
                    <Input
                      type="number"
                      min={0}
                      value={formData.absolute_threshold_mono || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, absolute_threshold_mono: parseInt(e.target.value) || 0 }))}
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Soglia Assoluta Colore</Label>
                    <Input
                      type="number"
                      min={0}
                      value={formData.absolute_threshold_color || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, absolute_threshold_color: parseInt(e.target.value) || 0 }))}
                      className="h-11"
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* SECTION 6: Services & Options */}
        <Card className="mb-6">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">
                {isCarnetContract ? "5" : showPrinterSpecificFields ? "5" : "4"}
              </div>
              Servizi e Opzioni
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className={`grid grid-cols-1 ${isComputerContract ? "md:grid-cols-1" : "md:grid-cols-3"} gap-4`}>
              {!isComputerContract && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <Label htmlFor="toner" className="font-normal">Toner Incluso</Label>
                  <Switch
                    id="toner"
                    checked={formData.toner_included}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, toner_included: c }))}
                  />
                </div>
              )}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <Label htmlFor="assist" className="font-normal">Assistenza Inclusa</Label>
                <Switch
                  id="assist"
                  checked={formData.assistance_included}
                  onCheckedChange={(c) => setFormData((p) => ({ ...p, assistance_included: c }))}
                />
              </div>
              {!isComputerContract && (
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <Label htmlFor="parts" className="font-normal">Ricambi Inclusi</Label>
                  <Switch
                    id="parts"
                    checked={formData.parts_included}
                    onCheckedChange={(c) => setFormData((p) => ({ ...p, parts_included: c }))}
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <Label>Penale Recesso Anticipato (€)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={formData.early_termination_penalty || ""}
                  onChange={(e) => setFormData((p) => ({ ...p, early_termination_penalty: parseFloat(e.target.value) || 0 }))}
                  className="h-11"
                />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <Label htmlFor="istat" className="font-normal">Indicizzazione ISTAT</Label>
                <Switch
                  id="istat"
                  checked={formData.istat_indexed}
                  onCheckedChange={(c) => setFormData((p) => ({ ...p, istat_indexed: c }))}
                />
              </div>
              {formData.istat_indexed && (
                <div className="space-y-2">
                  <Label>Percentuale ISTAT (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.1}
                    value={formData.istat_percentage || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, istat_percentage: parseFloat(e.target.value) || 0 }))}
                    className="h-11"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <Label htmlFor="renewal" className="font-normal">Rinnovo Automatico</Label>
                <Switch
                  id="renewal"
                  checked={formData.auto_renewal}
                  onCheckedChange={(c) => setFormData((p) => ({ ...p, auto_renewal: c }))}
                />
              </div>
              {formData.auto_renewal && (
                <div className="space-y-2">
                  <Label>Mesi Rinnovo</Label>
                  <Input
                    type="number"
                    min={1}
                    value={formData.renewal_months || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, renewal_months: parseInt(e.target.value) || 12 }))}
                    className="h-11"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* SECTION 7: Notes */}
        <Card className="mb-6">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">{isCarnetContract ? "6" : showPrinterSpecificFields ? "6" : "5"}</div>
              Note
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              placeholder="Note aggiuntive sul contratto..."
              value={formData.notes}
              onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
              rows={4}
            />
          </CardContent>
        </Card>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 sticky bottom-0 bg-background py-4 border-t">
          <Button type="button" variant="outline" onClick={() => navigate("/contratti")}>
            Annulla
          </Button>
          <Button type="submit" disabled={isPending} className="gap-2">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEditing ? "Salva Modifiche" : "Crea Contratto"}
          </Button>
        </div>
      </form>
    </div>
  );
}
