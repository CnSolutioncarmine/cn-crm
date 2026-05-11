import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Plus, 
  Search, 
  FileText, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  XCircle,
  MoreHorizontal,
  Eye,
  Edit,
  Filter,
  PauseCircle,
  Calculator,
  Wrench,
  Settings,
  ExternalLink,
  Trash2,
  Ban,
  Play,
  Download,
  Printer,
  ClipboardCheck,
  ClipboardList
} from "lucide-react";
import { downloadRentalContractPdf, printRentalContractPdf } from "@/lib/rentalContractPdfGenerator";
import { downloadCarnetContractPdf, printCarnetContractPdf } from "@/lib/carnetContractPdfGenerator";
import { downloadInstallationReportPdf, printInstallationReportPdf } from "@/lib/installationReportPdfGenerator";
import { downloadComputerInstallationReportPdf, printComputerInstallationReportPdf } from "@/lib/computerInstallationReportPdfGenerator";
import { useNavigate } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { useCompanyContext } from "@/contexts/CompanyContext";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { useContracts, useUpdateContract, useDeleteContract, type Contract, type ContractStatus } from "@/hooks/useContracts";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { useAuthContext } from "@/contexts/AuthContext";
import { EPPCalculator } from "@/components/contratti/EPPCalculator";
import { ClauseManager } from "@/components/contratti/settings/ClauseManager";
import { ContractConfigTab } from "@/components/contratti/settings/ContractConfigTab";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const statusConfig: Record<ContractStatus, { label: string; icon: React.ElementType; className: string }> = {
  bozza: { label: "Bozza", icon: FileText, className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
  attivo: { label: "Attivo", icon: CheckCircle, className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  sospeso: { label: "Sospeso", icon: PauseCircle, className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  scaduto: { label: "Scaduto", icon: XCircle, className: "bg-red-500/10 text-red-500 border-red-500/20" },
  cessato: { label: "Cessato", icon: Ban, className: "bg-red-500/10 text-red-500 border-red-500/20" },
};

const typeLabels: Record<string, string> = {
  noleggio: "Noleggio",
  noleggio_finanziato: "Noleggio Finanziato",
  noleggio_diretto: "Noleggio Diretto",
  carnet_ore: "Carnet Ore",
  full_service: "Full Service",
  pay_per_copy: "Pay per Copy",
  assistenza: "Assistenza",
};

function getContractDisplayStatus(contract: Contract): ContractStatus {
  if (contract.status === "attivo") {
    const daysToEnd = differenceInDays(new Date(contract.end_date), new Date());
    if (daysToEnd <= 0) return "scaduto";
  }
  return contract.status;
}

export default function Contratti() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  const [activeMainTab, setActiveMainTab] = useState("contracts");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [tipoFilter, setTipoFilter] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);
  
  // Action dialogs
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [terminateDialogOpen, setTerminateDialogOpen] = useState(false);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);

  const { data: contracts = [], isLoading } = useContracts();
  const { data: clients = [] } = useClients();
  const { data: allMachines = [] } = useMachines();
  const updateContract = useUpdateContract();
  const deleteContract = useDeleteContract();

  // Helper function to build PDF data with full client/machine details + contract machines
  const buildPdfDataAsync = async (contratto: Contract) => {
    const fullClient = clients.find(c => c.id === contratto.client_id);
    const fullMachine = allMachines.find(m => m.id === contratto.machine_id);
    
    // Fetch contract machines with their machine details
    const { data: contractMachinesData } = await supabase
      .from("contract_machines")
      .select(`
        id,
        machine_id,
        is_primary,
        location_address,
        end_date,
        machine:machines(
          id,
          brand,
          model,
          serial_number,
          machine_type,
          installation_address,
          installation_city
        )
      `)
      .eq("contract_id", contratto.id)
      .is("end_date", null)
      .order("is_primary", { ascending: false });
    
    // Fetch installation readings for all machines
    const machineIds = (contractMachinesData || []).map(cm => cm.machine_id);
    let installationReadings: any[] = [];
    if (machineIds.length > 0) {
      const { data: readingsData } = await supabase
        .from("meter_readings")
        .select("machine_id, counter_bw, counter_color, reading_date")
        .in("machine_id", machineIds)
        .eq("source", "installazione");
      installationReadings = readingsData || [];
    }
    
    // Fetch accessories for all machines
    let allAccessories: any[] = [];
    if (machineIds.length > 0) {
      const { data: accData } = await supabase
        .from("machine_accessories")
        .select("machine_id, code, description, category, serial_number")
        .in("machine_id", machineIds)
        .neq("status", "rimosso");
      allAccessories = accData || [];
    }
    
    // Map contract machines with their installation readings and accessories
    const contractMachines = (contractMachinesData || []).map(cm => {
      const reading = installationReadings.find(r => r.machine_id === cm.machine_id);
      const accessories = allAccessories.filter(a => a.machine_id === cm.machine_id);
      return {
        id: cm.id,
        machine_id: cm.machine_id,
        is_primary: cm.is_primary,
        location_address: cm.location_address,
        machine: cm.machine ? {
          id: (cm.machine as any).id,
          brand: (cm.machine as any).brand,
          model: (cm.machine as any).model,
          serial_number: (cm.machine as any).serial_number,
          machine_type: (cm.machine as any).machine_type,
          installation_address: (cm.machine as any).installation_address,
          installation_city: (cm.machine as any).installation_city,
        } : undefined,
        installationReading: reading ? {
          counter_bw: reading.counter_bw,
          counter_color: reading.counter_color,
          reading_date: reading.reading_date,
        } : null,
        accessories,
      };
    });
    
    // Fetch customer_code for portal credentials — verify account actually exists
    let portalCredentials: { customerCode: string; vatNumber: string; portalUrl: string } | undefined;
    if (fullClient?.vat_number) {
      const { data: clientWithCode } = await supabase
        .from("clients")
        .select("customer_code")
        .eq("id", contratto.client_id)
        .single();
      if (clientWithCode?.customer_code) {
        // Verify the customer_users record actually exists before printing credentials
        const { data: cuExists } = await supabase
          .from("customer_users")
          .select("id")
          .eq("client_id", contratto.client_id)
          .limit(1)
          .maybeSingle();
        
        if (cuExists) {
          portalCredentials = {
            customerCode: clientWithCode.customer_code,
            vatNumber: fullClient.vat_number,
portalUrl: "https://portale.cnsolution.it/cliente/auth",
          };
        } else {
          // Account doesn't exist — try to create it now
          try {
            const { data: credResult, error: credError } = await supabase.functions.invoke("create-portal-credentials", {
              body: { client_id: contratto.client_id, company_id: contratto.company_id },
            });
            if (!credError && !credResult?.error) {
              portalCredentials = {
                customerCode: clientWithCode.customer_code,
                vatNumber: fullClient.vat_number,
                portalUrl: "https://portale.cnsolution.it/cliente/auth",
              };
            } else {
              console.warn("Portal credentials retry failed, omitting from PDF:", credError || credResult?.error);
            }
          } catch (e) {
            console.warn("Portal credentials retry exception, omitting from PDF:", e);
          }
        }
      }
    }

    // Fetch counter groups with tiers for PDF
    const { data: counterGroupsData } = await supabase
      .from("copy_counter_groups")
      .select("id, name, counter_type, billing_frequency, processing_frequency, machine_id")
      .eq("contract_id", contratto.id);

    let counterGroupTiers: any[] = [];
    if (counterGroupsData && counterGroupsData.length > 0) {
      const groupIds = counterGroupsData.map(g => g.id);
      const { data: tiersData } = await supabase
        .from("copy_price_tiers")
        .select("*")
        .in("counter_group_id", groupIds)
        .order("position");
      counterGroupTiers = tiersData || [];
    }

    const counterGroups = (counterGroupsData || []).map(g => {
      const cm = contractMachines.find(cm => cm.id === g.machine_id);
      const machineLabel = cm?.machine ? `${cm.machine.brand} ${cm.machine.model}` : undefined;
      return {
        id: g.id,
        name: g.name,
        counter_type: g.counter_type as "bw" | "color",
        billing_frequency: g.billing_frequency,
        processing_frequency: g.processing_frequency,
        machine_id: g.machine_id,
        machine_label: machineLabel,
        priceTiers: counterGroupTiers
          .filter(t => t.counter_group_id === g.id)
          .map(t => ({ from_copies: t.from_copies, to_copies: t.to_copies, price_per_copy: t.price_per_copy })),
      };
    });

    return {
      contract: {
        ...contratto,
        client: fullClient ? {
          id: fullClient.id,
          company_name: fullClient.company_name,
          legal_address: fullClient.legal_address,
          installation_address: fullClient.installation_address,
          vat_number: fullClient.vat_number,
          fiscal_code: fullClient.fiscal_code,
        } : contratto.client,
        machine: fullMachine ? {
          id: fullMachine.id,
          brand: fullMachine.brand,
          model: fullMachine.model,
          serial_number: fullMachine.serial_number,
          installation_address: fullMachine.installation_address,
          installation_city: fullMachine.installation_city,
          machine_type: fullMachine.machine_type,
        } : contratto.machine,
      },
      companyInfo: currentCompany ? {
        name: currentCompany.name || "CN SOLUTION S.R.L.",
        address: `${currentCompany.address || ""} - ${currentCompany.city || ""} (${currentCompany.province || ""})`.trim(),
        phone: currentCompany.phone ? `Tel. ${currentCompany.phone}` : "",
        email: currentCompany.email || "",
        capitaleSociale: "Euro 4.500 interamente versato",
        logo_url: currentCompany.logo_url,
      } : undefined,
      counterGroups,
      contractMachines,
      portalCredentials,
    };
  };
  
  // Async handlers for PDF operations
  const handleDownloadContractPdf = async (contratto: Contract) => {
    try {
      const pdfData = await buildPdfDataAsync(contratto);
      if (contratto.contract_type === "carnet_ore") {
        await downloadCarnetContractPdf(pdfData);
      } else {
        await downloadRentalContractPdf(pdfData);
      }
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Errore nella generazione del PDF");
    }
  };
  
  const handlePrintContractPdf = async (contratto: Contract) => {
    try {
      const pdfData = await buildPdfDataAsync(contratto);
      if (contratto.contract_type === "carnet_ore") {
        await printCarnetContractPdf(pdfData);
      } else {
        await printRentalContractPdf(pdfData);
      }
    } catch (error) {
      console.error("Error printing PDF:", error);
      toast.error("Errore nella stampa del PDF");
    }
  };
  
  const handleDownloadInstallationPdf = async (contratto: Contract) => {
    try {
      const pdfData = await buildPdfDataAsync(contratto);
      if ((contratto.contract_type as string) === "noleggio_computer") {
        await downloadComputerInstallationReportPdf(pdfData as any);
      } else {
        await downloadInstallationReportPdf(pdfData);
      }
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Errore nella generazione del PDF");
    }
  };
  
  const handlePrintInstallationPdf = async (contratto: Contract) => {
    try {
      const pdfData = await buildPdfDataAsync(contratto);
      if ((contratto.contract_type as string) === "noleggio_computer") {
        await printComputerInstallationReportPdf(pdfData as any);
      } else {
        await printInstallationReportPdf(pdfData);
      }
    } catch (error) {
      console.error("Error printing PDF:", error);
      toast.error("Errore nella stampa del PDF");
    }
  };

  const filteredContracts = contracts.filter((contract) => {
    const matchesSearch =
      contract.contract_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contract.client?.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (contract.client as any)?.business_sign?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contract.machine?.model?.toLowerCase().includes(searchTerm.toLowerCase());

    const displayStatus = getContractDisplayStatus(contract);
    const matchesStatus = statusFilter === "all" || displayStatus === statusFilter;
    const matchesTipo = tipoFilter === "all" || contract.contract_type === tipoFilter;

    return matchesSearch && matchesStatus && matchesTipo;
  });

  const stats = {
    totali: contracts.length,
    attivi: contracts.filter((c) => c.status === "attivo").length,
    inScadenza: contracts.filter((c) => {
      if (c.status !== "attivo") return false;
      const daysToEnd = differenceInDays(new Date(c.end_date), new Date());
      return daysToEnd > 0 && daysToEnd <= 30;
    }).length,
    valoreCanoni: contracts
      .filter((c) => c.status === "attivo")
      .reduce((acc, c) => acc + c.monthly_fee, 0),
  };

  const hasActiveFilters = statusFilter !== "all" || tipoFilter !== "all" || searchTerm;

  const clearFilters = () => {
    setStatusFilter("all");
    setTipoFilter("all");
    setSearchTerm("");
  };

  const handleEdit = (contract: Contract) => {
    navigate(`/contratti/${contract.id}`);
  };

  const handleNewContract = () => {
    navigate("/contratti/nuovo");
  };

  // Contract actions
  const handleDelete = (contract: Contract) => {
    setSelectedContract(contract);
    setDeleteDialogOpen(true);
  };

  const handleTerminate = (contract: Contract) => {
    setSelectedContract(contract);
    setTerminateDialogOpen(true);
  };

  const handleSuspend = (contract: Contract) => {
    setSelectedContract(contract);
    setSuspendDialogOpen(true);
  };

  const handleReactivate = async (contract: Contract) => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        status: "attivo",
      });
      toast.success("Contratto riattivato");
    } catch (error) {
      console.error(error);
    }
  };

  const confirmDelete = async () => {
    if (!selectedContract) return;
    try {
      await deleteContract.mutateAsync(selectedContract.id);
      setDeleteDialogOpen(false);
      setSelectedContract(null);
    } catch (error) {
      console.error(error);
    }
  };

  const confirmTerminate = async () => {
    if (!selectedContract) return;
    try {
      await updateContract.mutateAsync({
        id: selectedContract.id,
        status: "cessato",
      });
      toast.success("Contratto terminato");
      setTerminateDialogOpen(false);
      setSelectedContract(null);
    } catch (error) {
      console.error(error);
    }
  };

  const confirmSuspend = async () => {
    if (!selectedContract) return;
    try {
      await updateContract.mutateAsync({
        id: selectedContract.id,
        status: "sospeso",
      });
      toast.success("Contratto sospeso per blocco amministrativo");
      setSuspendDialogOpen(false);
      setSelectedContract(null);
    } catch (error) {
      console.error(error);
    }
  };

  // Mobile Card Component
  const ContrattoCard = ({ contratto }: { contratto: Contract }) => {
    const displayStatus = getContractDisplayStatus(contratto);
    const status = statusConfig[displayStatus];
    const StatusIcon = status.icon;

    return (
      <Card className="mb-3">
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground font-mono mb-1 flex items-center gap-2">
                {contratto.contract_number}
                {(contratto as any).is_gift && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-green-100 text-green-800 text-[9px] font-semibold">🎁 OMAGGIO</span>
                )}
              </p>
              <h3 className="font-semibold text-base truncate">{contratto.client?.company_name || "-"}</h3>
              <p className="text-sm text-muted-foreground truncate">
                {contratto.machine ? `${contratto.machine.brand} ${contratto.machine.model}` : "Nessuna macchina"}
              </p>
            </div>
            {!isCommerciale && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleEdit(contratto)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Modifica
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleDownloadContractPdf(contratto)}>
                    <Download className="h-4 w-4 mr-2" />
                    Scarica Contratto PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handlePrintContractPdf(contratto)}>
                    <Printer className="h-4 w-4 mr-2" />
                    Stampa Contratto
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleDownloadInstallationPdf(contratto)}>
                    <ClipboardCheck className="h-4 w-4 mr-2" />
                    {(contratto.contract_type as string) === "noleggio_computer"
                      ? "Scarica Verbale Consegna Computer"
                      : "Scarica Verbale Installazione"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handlePrintInstallationPdf(contratto)}>
                    <Printer className="h-4 w-4 mr-2" />
                    {(contratto.contract_type as string) === "noleggio_computer"
                      ? "Stampa Verbale Consegna Computer"
                      : "Stampa Verbale Installazione"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {contratto.status === "sospeso" && (
                    <DropdownMenuItem onClick={() => handleReactivate(contratto)}>
                      <Play className="h-4 w-4 mr-2" />
                      Riattiva
                    </DropdownMenuItem>
                  )}
                  {contratto.status === "attivo" && (
                    <DropdownMenuItem onClick={() => handleSuspend(contratto)}>
                      <PauseCircle className="h-4 w-4 mr-2" />
                      Sospendi (Blocco Amm.)
                    </DropdownMenuItem>
                  )}
                  {(contratto.status === "attivo" || contratto.status === "sospeso") && (
                    <DropdownMenuItem onClick={() => handleTerminate(contratto)} className="text-amber-600">
                      <Ban className="h-4 w-4 mr-2" />
                      Termina Contratto
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleDelete(contratto)} className="text-destructive">
                    <Trash2 className="h-4 w-4 mr-2" />
                    Elimina
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mb-3">
            <Badge variant="outline">{typeLabels[contratto.contract_type] || contratto.contract_type}</Badge>
            <Badge variant="outline" className={status.className}>
              <StatusIcon className="h-3 w-3 mr-1" />
              {status.label}
            </Badge>
            {(contratto as any).contract_group_id && (
              <Badge variant="outline" className="bg-violet-500/10 text-violet-600 border-violet-500/20">
                Bundle
              </Badge>
            )}
          </div>

          <div className="flex items-center justify-between text-sm">
            <div>
              {contratto.monthly_fee > 0 && (
                <span className="font-semibold text-primary">€ {contratto.monthly_fee.toFixed(2)}/mese</span>
              )}
            </div>
            <div className="text-muted-foreground">
              Scade: {format(new Date(contratto.end_date), "dd/MM/yyyy", { locale: it })}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4 md:space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="p-3 md:p-4">
                <Skeleton className="h-4 w-20" />
              </CardHeader>
              <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <Tabs value={activeMainTab} onValueChange={setActiveMainTab}>
        <div className="overflow-x-auto -mx-1 px-1 hide-scrollbar">
          <TabsList className="mb-4 w-max min-w-full sm:w-auto">
            <TabsTrigger value="contracts" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3">
              <FileText className="h-4 w-4" />
              <span className="hidden xs:inline">Contratti</span>
            </TabsTrigger>
            <TabsTrigger value="epp" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3">
              <Calculator className="h-4 w-4" />
              <span className="hidden xs:inline">Calcolatore EPP</span>
            </TabsTrigger>
            <TabsTrigger value="clausole" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden xs:inline">Clausole</span>
            </TabsTrigger>
            <TabsTrigger value="config" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-3">
              <Settings className="h-4 w-4" />
              <span className="hidden xs:inline">Configurazione</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="contracts" className="space-y-4 md:space-y-6">
      {/* Stats - horizontal scroll on mobile */}
      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
        <div className="flex gap-3 md:grid md:grid-cols-4 md:gap-4 min-w-max md:min-w-0">
          <Card className="min-w-[140px] md:min-w-0 bg-card border-border flex-shrink-0 md:flex-shrink">
            <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">Totale</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
              <div className="text-xl md:text-2xl font-bold">{stats.totali}</div>
            </CardContent>
          </Card>
          <Card className="min-w-[140px] md:min-w-0 bg-card border-border flex-shrink-0 md:flex-shrink">
            <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">Attivi</CardTitle>
              <CheckCircle className="h-4 w-4 text-emerald-500" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
              <div className="text-xl md:text-2xl font-bold text-emerald-500">{stats.attivi}</div>
            </CardContent>
          </Card>
          <Card className="min-w-[140px] md:min-w-0 bg-card border-border flex-shrink-0 md:flex-shrink">
            <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">In Scadenza</CardTitle>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
              <div className="text-xl md:text-2xl font-bold text-amber-500">{stats.inScadenza}</div>
            </CardContent>
          </Card>
          <Card className="min-w-[140px] md:min-w-0 bg-card border-border flex-shrink-0 md:flex-shrink">
            <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-4">
              <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">Canoni</CardTitle>
              <Clock className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent className="p-3 pt-0 md:p-4 md:pt-0">
              <div className="text-xl md:text-2xl font-bold text-primary">€ {stats.valoreCanoni.toFixed(0)}</div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Filters */}
      {isCompact ? (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" size="icon" onClick={() => setShowFilters(true)} className="relative">
            <Filter className="h-4 w-4" />
            {hasActiveFilters && <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />}
          </Button>
          {!isCommerciale && (
            <Button size="icon" onClick={handleNewContract}>
              <Plus className="h-4 w-4" />
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per numero, cliente, macchina..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Stato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti gli stati</SelectItem>
              <SelectItem value="attivo">Attivo</SelectItem>
              <SelectItem value="sospeso">In Scadenza</SelectItem>
              <SelectItem value="scaduto">Scaduto</SelectItem>
              <SelectItem value="bozza">Bozza</SelectItem>
              <SelectItem value="cessato">Cessato</SelectItem>
            </SelectContent>
          </Select>
          <Select value={tipoFilter} onValueChange={setTipoFilter}>
            <SelectTrigger className="w-full sm:w-40">
              <SelectValue placeholder="Tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tutti i tipi</SelectItem>
              <SelectItem value="noleggio">Noleggio</SelectItem>
              <SelectItem value="full_service">Full Service</SelectItem>
              <SelectItem value="pay_per_copy">Pay per Copy</SelectItem>
              <SelectItem value="assistenza">Assistenza</SelectItem>
            </SelectContent>
          </Select>
          {!isCommerciale && (
            <Button className="gap-2" onClick={handleNewContract}>
              <Plus className="h-4 w-4" />
              Nuovo Contratto
            </Button>
          )}
        </div>
      )}

      {/* Content */}
      {isCompact ? (
        <div className="space-y-3">
          {filteredContracts.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Nessun contratto trovato</p>
              </CardContent>
            </Card>
          ) : (
            filteredContracts.map((contratto) => <ContrattoCard key={contratto.id} contratto={contratto} />)
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Contratto</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Macchina</TableHead>
                  <TableHead>Durata</TableHead>
                  <TableHead>Canone</TableHead>
                  <TableHead>Scadenza</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredContracts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      Nessun contratto trovato
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredContracts.map((contratto) => {
                    const displayStatus = getContractDisplayStatus(contratto);
                    const status = statusConfig[displayStatus];
                    const StatusIcon = status.icon;

                    return (
                      <TableRow key={contratto.id} className="cursor-pointer hover:bg-muted/50">
                        <TableCell className="font-mono font-medium">
                          <div className="flex items-center gap-2">
                            {contratto.contract_number}
                            {(contratto as any).is_gift && (
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-200 text-[9px] h-4 px-1">🎁 OMAGGIO</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">{contratto.client?.company_name || "-"}</TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            <Badge variant="outline">{typeLabels[contratto.contract_type] || contratto.contract_type}</Badge>
                            {(contratto as any).contract_group_id && (
                              <Badge variant="outline" className="bg-violet-500/10 text-violet-600 border-violet-500/20 text-[10px]">
                                Bundle
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {contratto.machine ? `${contratto.machine.brand} ${contratto.machine.model}` : "-"}
                        </TableCell>
                        <TableCell>{contratto.duration_months} mesi</TableCell>
                        <TableCell className="font-medium">
                          {(contratto as any).is_gift ? (
                            <span className="text-green-700 font-semibold">OMAGGIO</span>
                          ) : (
                            <>€ {contratto.monthly_fee.toFixed(2)}/mese</>
                          )}
                        </TableCell>
                        <TableCell>{format(new Date(contratto.end_date), "dd/MM/yyyy", { locale: it })}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={status.className}>
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {!isCommerciale && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleEdit(contratto)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Modifica
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDownloadContractPdf(contratto)}>
                                  <Download className="h-4 w-4 mr-2" />
                                  Scarica Contratto PDF
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handlePrintContractPdf(contratto)}>
                                  <Printer className="h-4 w-4 mr-2" />
                                  Stampa Contratto
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleDownloadInstallationPdf(contratto)}>
                                  <ClipboardCheck className="h-4 w-4 mr-2" />
                                  {(contratto.contract_type as string) === "noleggio_computer"
                                    ? "Scarica Verbale Consegna Computer"
                                    : "Scarica Verbale Installazione"}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handlePrintInstallationPdf(contratto)}>
                                  <Printer className="h-4 w-4 mr-2" />
                                  {(contratto.contract_type as string) === "noleggio_computer"
                                    ? "Stampa Verbale Consegna Computer"
                                    : "Stampa Verbale Installazione"}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {contratto.status === "sospeso" && (
                                  <DropdownMenuItem onClick={() => handleReactivate(contratto)}>
                                    <Play className="h-4 w-4 mr-2" />
                                    Riattiva
                                  </DropdownMenuItem>
                                )}
                                {contratto.status === "attivo" && (
                                  <DropdownMenuItem onClick={() => handleSuspend(contratto)}>
                                    <PauseCircle className="h-4 w-4 mr-2" />
                                    Sospendi (Blocco Amm.)
                                  </DropdownMenuItem>
                                )}
                                {(contratto.status === "attivo" || contratto.status === "sospeso") && (
                                  <DropdownMenuItem onClick={() => handleTerminate(contratto)} className="text-amber-600">
                                    <Ban className="h-4 w-4 mr-2" />
                                    Termina Contratto
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleDelete(contratto)} className="text-destructive">
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Elimina
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Mobile Filter Drawer */}
      <Drawer open={showFilters} onOpenChange={setShowFilters}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filtri</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <Label>Stato</Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti gli stati" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli stati</SelectItem>
                  <SelectItem value="attivo">Attivo</SelectItem>
                  <SelectItem value="sospeso">In Scadenza</SelectItem>
                  <SelectItem value="scaduto">Scaduto</SelectItem>
                  <SelectItem value="bozza">Bozza</SelectItem>
                  <SelectItem value="cessato">Cessato</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={tipoFilter} onValueChange={setTipoFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutti i tipi" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti i tipi</SelectItem>
                  <SelectItem value="noleggio">Noleggio</SelectItem>
                  <SelectItem value="full_service">Full Service</SelectItem>
                  <SelectItem value="pay_per_copy">Pay per Copy</SelectItem>
                  <SelectItem value="assistenza">Assistenza</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DrawerFooter>
            <Button onClick={() => setShowFilters(false)}>Applica</Button>
            {hasActiveFilters && (
              <Button
                variant="outline"
                onClick={() => {
                  clearFilters();
                  setShowFilters(false);
                }}
              >
                Pulisci filtri
              </Button>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Mobile FAB */}
      {activeMainTab === "contracts" && isMobile && !isCommerciale && (
        <Button
          size="lg"
          className="fixed bottom-20 right-4 h-14 w-14 rounded-full shadow-lg z-50"
          onClick={handleNewContract}
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}


      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare il contratto?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per eliminare il contratto <strong>{selectedContract?.contract_number}</strong> del cliente{" "}
              <strong>{selectedContract?.client?.company_name}</strong>.
              <br /><br />
              Questa azione è irreversibile e tutti i dati associati verranno eliminati.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Terminate Confirmation Dialog */}
      <AlertDialog open={terminateDialogOpen} onOpenChange={setTerminateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terminare il contratto?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per terminare anticipatamente il contratto <strong>{selectedContract?.contract_number}</strong>.
              <br /><br />
              Il contratto passerà allo stato "Cessato" e non sarà più attivo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmTerminate} className="bg-amber-600 text-white hover:bg-amber-700">
              Termina Contratto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Suspend Confirmation Dialog */}
      <AlertDialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sospendere il contratto?</AlertDialogTitle>
            <AlertDialogDescription>
              Stai per sospendere il contratto <strong>{selectedContract?.contract_number}</strong> per blocco amministrativo.
              <br /><br />
              Il contratto rimarrà sospeso fino a riattivazione manuale. Il cliente non potrà usufruire dei servizi inclusi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSuspend} className="bg-amber-500 text-white hover:bg-amber-600">
              Sospendi
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
        </TabsContent>

        <TabsContent value="epp" className="space-y-4">
          {/* Card scorciatoia PM-KIT */}
          <Card className="border-dashed">
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg flex-shrink-0">
                  <Wrench className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm sm:text-base">Gestione PM-KIT Toshiba</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Configura i kit di manutenzione per il calcolo automatico CPP ricambi
                  </p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size={isMobile ? "sm" : "default"}
                onClick={() => navigate("/impostazioni?tab=toshiba")}
                className="gap-2 w-full sm:w-auto"
              >
                <Settings className="h-4 w-4" />
                Configura
                <ExternalLink className="h-3 w-3" />
              </Button>
            </CardContent>
          </Card>
          
          <EPPCalculator />
        </TabsContent>

        <TabsContent value="clausole" className="space-y-4">
          <ClauseManager />
        </TabsContent>

        <TabsContent value="config" className="space-y-4">
          <ContractConfigTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
