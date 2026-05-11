import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
import {
  ArrowLeft,
  Edit,
  FileText,
  Printer as PrinterIcon,
  Download,
  ChevronDown,
  ClipboardCheck,
  Calendar,
  Building2,
  Printer,
  Package,
  BarChart3,
  Wrench,
  Receipt,
  History,
  Copy,
  PauseCircle,
  Play,
  Ban,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Monitor,
  Euro,
  Landmark,
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { calculateMaturityDate } from "@/utils/contractEndDate";

import { useContract, useUpdateContract, type ContractStatus } from "@/hooks/useContracts";
import { useClients } from "@/hooks/useClients";
import { useMachines } from "@/hooks/useMachines";
import { useActiveContractMachines, useAddContractMachine } from "@/hooks/useContractMachines";
import { useContractHistory } from "@/hooks/useContractHistory";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { downloadRentalContractPdf, printRentalContractPdf } from "@/lib/rentalContractPdfGenerator";
import { EditableField } from "@/components/ui/EditableField";
import { downloadInstallationReportPdf, printInstallationReportPdf } from "@/lib/installationReportPdfGenerator";
import { downloadComputerInstallationReportPdf, printComputerInstallationReportPdf } from "@/lib/computerInstallationReportPdfGenerator";
import { downloadCarnetContractPdf, printCarnetContractPdf } from "@/lib/carnetContractPdfGenerator";
import { CarnetManager } from "@/components/contratti/CarnetManager";
import { useCarnetBalance } from "@/hooks/useCarnetTransactions";
import { Clock } from "lucide-react";

import { ContractSummaryTab } from "@/components/contratti/tabs/ContractSummaryTab";
import { ContractMachinesTab } from "@/components/contratti/tabs/ContractMachinesTab";
import { ContractMeterReadingsTab } from "@/components/contratti/tabs/ContractMeterReadingsTab";
import { ContractTicketsTab } from "@/components/contratti/tabs/ContractTicketsTab";
import { ContractBillingTab } from "@/components/contratti/tabs/ContractBillingTab";
import { ContractBalanceTab } from "@/components/contratti/tabs/ContractBalanceTab";
import { ContractHistoryTimeline } from "@/components/audit/ContractHistoryTimeline";
import { DuplicateContractDialog } from "@/components/contratti/DuplicateContractDialog";
import { SuspendContractDialog } from "@/components/contratti/SuspendContractDialog";
import { ContractCounterGroupsTab } from "@/components/contratti/tabs/ContractCounterGroupsTab";
import { ContractFeesTab } from "@/components/contratti/tabs/ContractFeesTab";
import { ContractCopyCostsTab } from "@/components/contratti/tabs/ContractCopyCostsTab";
import { ContractLaborTab } from "@/components/contratti/tabs/ContractLaborTab";
import { ContractExtraChargesTab } from "@/components/contratti/tabs/ContractExtraChargesTab";
import { ContractNotesTab } from "@/components/contratti/tabs/ContractNotesTab";
import { ContractDetailsTab } from "@/components/contratti/tabs/ContractDetailsTab";
import { ContractExcludedPartsTab } from "@/components/contratti/tabs/ContractExcludedPartsTab";
import { ContractFeeBillingRowsTab } from "@/components/contratti/tabs/ContractFeeBillingRowsTab";
import { ContractCustomPropertiesTab } from "@/components/contratti/tabs/ContractCustomPropertiesTab";
import { ContractFreeBillingRowsTab } from "@/components/contratti/tabs/ContractFreeBillingRowsTab";
import { ContractReadingsTab } from "@/components/contratti/tabs/ContractReadingsTab";
import { ContractCopyBillingRowsTab } from "@/components/contratti/tabs/ContractCopyBillingRowsTab";
import { ContractDocumentsTab } from "@/components/contratti/tabs/ContractDocumentsTab";
import { ContractPlannedServicesTab } from "@/components/contratti/tabs/ContractPlannedServicesTab";
import { ContractAttachmentsTab } from "@/components/contratti/tabs/ContractAttachmentsTab";
import { ContractSignaturesTab } from "@/components/contratti/tabs/ContractSignaturesTab";
import { ContractAnalyticsTab } from "@/components/contratti/tabs/ContractAnalyticsTab";
import { ContractClausesTab } from "@/components/contratti/tabs/ContractClausesTab";
import { FirewallChecklistTab } from "@/components/contratti/tabs/FirewallChecklistTab";
import { FirewallDocumentsTab } from "@/components/contratti/tabs/FirewallDocumentsTab";
import { ContractGroupTab } from "@/components/contratti/tabs/ContractGroupTab";
import { AssignGroupDialog } from "@/components/contratti/AssignGroupDialog";
import { SignatureRequestDialog } from "@/components/contratti/SignatureRequestDialog";
import { GenerateInvoicesDialog } from "@/components/fatturazione/GenerateInvoicesDialog";
import { ClipboardList, Shield } from "lucide-react";
import { useContractAttachments } from "@/hooks/useContractAttachments";
import { useContractSignatures } from "@/hooks/useContractSignatures";
import { useCopyCounterGroups } from "@/hooks/useCopyCounterGroups";
import { useCopyCounterGroupsWithTiers } from "@/hooks/useCopyCounterGroupsWithTiers";
import { useMeterReadingsByMachine } from "@/hooks/useMeterReadings";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuthContext } from "@/contexts/AuthContext";
import { Paperclip, FileSignature, Send } from "lucide-react";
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
  noleggio_computer: "Noleggio Computer",
  assistenza_firewall: "Assistenza Firewall",
};

function getContractDisplayStatus(contract: { status: ContractStatus; end_date: string }): ContractStatus {
  if (contract.status === "attivo") {
    const daysToEnd = differenceInDays(new Date(contract.end_date), new Date());
    if (daysToEnd <= 0) return "scaduto";
  }
  return contract.status;
}

export default function ContrattoDettaglio() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { currentCompany } = useCompanyContext();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';
  
  const { data: contract, isLoading } = useContract(id || null);
  const { data: clients = [] } = useClients();
  const { data: machines = [] } = useMachines();
  const { activeMachines: contractMachines = [], data: allContractMachines } = useActiveContractMachines(id || undefined);
  const addContractMachine = useAddContractMachine();
  const { data: historyEvents = [], isLoading: historyLoading } = useContractHistory(id || null);
  const isCarnet = contract?.contract_type === "carnet_ore";
  const isComputer = (contract?.contract_type as string) === "noleggio_computer" || (contract?.contract_type as string) === "assistenza_firewall";
  const isFirewall = (contract?.contract_type as string) === "assistenza_firewall";
  const hidesCopiesAndCounters = isCarnet || isComputer;
  const { data: carnetBalance } = useCarnetBalance(isCarnet ? id || null : null);
  const updateContract = useUpdateContract();

  const [activeTab, setActiveTab] = useState("riepilogo");
  const [duplicateDialogOpen, setDuplicateDialogOpen] = useState(false);
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false);
  const [terminateDialogOpen, setTerminateDialogOpen] = useState(false);
  const [signatureDialogOpen, setSignatureDialogOpen] = useState(false);
  const [generateInvoiceDialogOpen, setGenerateInvoiceDialogOpen] = useState(false);
  const [assignGroupOpen, setAssignGroupOpen] = useState(false);

  // Auto-sync: if contract has machine_id but no contract_machines entries, create one
  const syncAttempted = useRef(false);
  useEffect(() => {
    if (
      !currentCompany?.id ||
      !contract?.machine_id ||
      allContractMachines === undefined ||
      allContractMachines.length > 0 ||
      syncAttempted.current ||
      addContractMachine.isPending
    ) {
      return;
    }

    syncAttempted.current = true;
    addContractMachine.mutate(
      {
        contract_id: contract.id,
        machine_id: contract.machine_id,
        start_date: contract.start_date,
        is_primary: true,
        included_copies_bw: contract.included_copies_bw || 0,
        included_copies_color: contract.included_copies_color || 0,
        extra_copy_cost_bw: contract.extra_copy_cost_bw || 0.01,
        extra_copy_cost_color: contract.extra_copy_cost_color || 0.08,
      },
      {
        onError: () => {
          syncAttempted.current = false;
        },
      }
    );
  }, [contract, allContractMachines, currentCompany?.id]);

  const { data: attachments = [] } = useContractAttachments(id || "");
  const { data: signatures = [] } = useContractSignatures(id || "");
  const { groups: counterGroups = [] } = useCopyCounterGroups(id || "");
  const { data: counterGroupsWithTiers = [] } = useCopyCounterGroupsWithTiers(id || "");
  const { data: meterReadings = [] } = useMeterReadingsByMachine(contract?.machine_id || null);

  // Find installation reading for primary machine (legacy support)
  const installationReading = meterReadings.find(r => r.source === 'installazione');

  // Fetch installation readings for ALL contract machines
  const machineIds = contractMachines?.map(m => m.machine_id) || [];
  const { data: allInstallationReadings = [] } = useQuery({
    queryKey: ["installation-readings", machineIds],
    queryFn: async () => {
      if (machineIds.length === 0) return [];
      
      const { data, error } = await supabase
        .from("meter_readings")
        .select("machine_id, counter_bw, counter_color, reading_date")
        .in("machine_id", machineIds)
        .eq("source", "installazione");
      
      if (error) throw error;
      return data || [];
    },
    enabled: machineIds.length > 0,
  });

  if (isLoading || !contract) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const displayStatus = getContractDisplayStatus(contract);
  const status = statusConfig[displayStatus];
  const StatusIcon = status.icon;

  const fullClient = clients.find(c => c.id === contract.client_id);
  const fullMachine = machines.find(m => m.id === contract.machine_id);

  const buildPdfData = async () => {
    // Fetch customer_code for portal credentials — verify account actually exists
    let portalCredentials: { customerCode: string; vatNumber: string; portalUrl: string } | undefined;
    if (fullClient?.vat_number) {
      const { data: clientWithCode } = await supabase
        .from("clients")
        .select("customer_code")
        .eq("id", contract.client_id)
        .single();
      if (clientWithCode?.customer_code) {
        // Verify the customer_users record actually exists before printing credentials
        const { data: cuExists } = await supabase
          .from("customer_users")
          .select("id")
          .eq("client_id", contract.client_id)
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
              body: { client_id: contract.client_id, company_id: contract.company_id },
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

    return {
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
        installation_city: fullMachine.installation_city,
        machine_type: fullMachine.machine_type,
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
    counterGroups: counterGroupsWithTiers.map(g => {
      // Find machine label if machine_id is set
      const cm = contractMachines.find(cm => cm.id === g.machine_id);
      const machineLabel = cm?.machine ? `${cm.machine.brand} ${cm.machine.model}` : undefined;
      return {
        id: g.id,
        name: g.name,
        counter_type: g.counter_type,
        billing_frequency: g.billing_frequency,
        processing_frequency: g.processing_frequency,
        priceTiers: g.priceTiers,
        machine_id: g.machine_id,
        machine_label: machineLabel,
        page_format: (g as any).page_format,
      };
    }),
    installationReading: installationReading ? {
      counter_bw: installationReading.counter_bw,
      counter_color: installationReading.counter_color,
      reading_date: installationReading.reading_date,
    } : null,
    // Include all contract machines (MIFs) with their installation readings
    contractMachines: await Promise.all(contractMachines.map(async (cm) => {
      // Find installation reading for this specific machine
      const machineInstallationReading = allInstallationReadings.find(r => r.machine_id === cm.machine_id);
      
      // Fetch accessories for this machine
      const { data: accessories } = await supabase
        .from("machine_accessories")
        .select("code, description, category, serial_number")
        .eq("machine_id", cm.machine_id)
        .neq("status", "rimosso");
      
      return {
        id: cm.id,
        machine_id: cm.machine_id,
        is_primary: cm.is_primary,
        location_address: cm.location_address,
        machine: cm.machine ? {
          id: cm.machine.id,
          brand: cm.machine.brand,
          model: cm.machine.model,
          serial_number: cm.machine.serial_number,
          machine_type: cm.machine.machine_type,
          installation_address: (cm.machine as any).installation_address,
          installation_city: (cm.machine as any).installation_city,
        } : undefined,
        installationReading: machineInstallationReading ? {
          counter_bw: machineInstallationReading.counter_bw,
          counter_color: machineInstallationReading.counter_color,
          reading_date: machineInstallationReading.reading_date,
        } : null,
        accessories: accessories || [],
      };
    })),
    portalCredentials,
  };
  };

  const handleReactivate = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        status: "attivo",
      } as any);
      toast.success("Contratto riattivato");
    } catch (error) {
      console.error(error);
    }
  };

  const confirmTerminate = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        status: "cessato",
      });
      toast.success("Contratto terminato");
      setTerminateDialogOpen(false);
    } catch (error) {
      console.error(error);
    }
  };

  const daysToExpiry = differenceInDays(new Date(contract.end_date), new Date());
  const isExpiring = daysToExpiry > 0 && daysToExpiry <= 30;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/contratti")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold font-mono">{contract.contract_number}</h1>
              <Badge variant="outline" className={status.className}>
                <StatusIcon className="h-3 w-3 mr-1" />
                {status.label}
              </Badge>
              {(contract as any).is_gift && (
                <Badge className="bg-green-600 hover:bg-green-700 text-white">🎁 OMAGGIO</Badge>
              )}
              {isExpiring && (
                <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Scade tra {daysToExpiry} giorni
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground flex items-center gap-2 mt-1">
              <Building2 className="h-4 w-4" />
              {contract.client?.company_name || "Cliente non specificato"}
              <span className="text-muted-foreground/50">•</span>
              <Badge variant="secondary" className="text-xs">
                {typeLabels[contract.contract_type] || contract.contract_type}
              </Badge>
              {(contract as any).contract_group_id && (
                <Badge variant="outline" className="bg-violet-500/10 text-violet-600 border-violet-500/20 text-xs">
                  Bundle
                </Badge>
              )}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {/* Print/Download actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <PrinterIcon className="h-4 w-4" />
                Stampa
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={async () => {
                const pdfData = await buildPdfData();
                if (isCarnet) {
                  printCarnetContractPdf(pdfData);
                } else {
                  printRentalContractPdf(pdfData);
                }
              }}>
                <FileText className="h-4 w-4 mr-2" />
                Stampa Contratto
              </DropdownMenuItem>
              {!isCarnet && (
                <DropdownMenuItem onClick={async () => {
                  const pdfData = await buildPdfData();
                  if ((contract.contract_type as string) === "noleggio_computer") {
                    printComputerInstallationReportPdf(pdfData as any);
                  } else {
                    printInstallationReportPdf(pdfData);
                  }
                }}>
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  {(contract.contract_type as string) === "noleggio_computer"
                    ? "Stampa Verbale Consegna Computer"
                    : "Stampa Verbale Installazione"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <Download className="h-4 w-4" />
                Scarica
                <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={async () => {
                const pdfData = await buildPdfData();
                if (isCarnet) {
                  downloadCarnetContractPdf(pdfData);
                } else {
                  downloadRentalContractPdf(pdfData);
                }
              }}>
                <FileText className="h-4 w-4 mr-2" />
                Scarica Contratto PDF
              </DropdownMenuItem>
              {!isCarnet && (
                <DropdownMenuItem onClick={async () => {
                  const pdfData = await buildPdfData();
                  if ((contract.contract_type as string) === "noleggio_computer") {
                    downloadComputerInstallationReportPdf(pdfData as any);
                  } else {
                    downloadInstallationReportPdf(pdfData);
                  }
                }}>
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  {(contract.contract_type as string) === "noleggio_computer"
                    ? "Scarica Verbale Consegna Computer"
                    : "Scarica Verbale Installazione"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {!isCommerciale && (
            <>
              {/* Contract actions */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    Azioni
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setDuplicateDialogOpen(true)}>
                    <Copy className="h-4 w-4 mr-2" />
                    Duplica / Rinnova
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setAssignGroupOpen(true)}>
                    <Package className="h-4 w-4 mr-2" />
                    {(contract as any).contract_group_id ? "Gestisci Gruppo" : "Assegna a Gruppo"}
                  </DropdownMenuItem>
                  {!hidesCopiesAndCounters && (contract.status === "attivo" || contract.status === "sospeso") && (
                    <DropdownMenuItem onClick={() => navigate(`/fatturazione/genera?contractId=${contract.id}`)}>
                      <Receipt className="h-4 w-4 mr-2" />
                      Genera Fattura
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  {contract.status === "sospeso" && (
                    <DropdownMenuItem onClick={handleReactivate}>
                      <Play className="h-4 w-4 mr-2" />
                      Riattiva
                    </DropdownMenuItem>
                  )}
                  {contract.status === "attivo" && (
                    <DropdownMenuItem onClick={() => setSuspendDialogOpen(true)}>
                      <PauseCircle className="h-4 w-4 mr-2" />
                      Sospendi
                    </DropdownMenuItem>
                  )}
                  {(contract.status === "attivo" || contract.status === "sospeso") && (
                    <DropdownMenuItem onClick={() => setTerminateDialogOpen(true)} className="text-amber-600">
                      <Ban className="h-4 w-4 mr-2" />
                      Termina Contratto
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button onClick={() => navigate(`/contratti/${contract.id}/modifica`)} className="gap-2">
                <Edit className="h-4 w-4" />
                Modifica
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Durata
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{contract.duration_months} mesi</div>
            <p className="text-xs text-muted-foreground">
              {format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })} - {format(new Date(contract.end_date), "dd/MM/yyyy", { locale: it })}
            </p>
            {(() => {
              const maturity = calculateMaturityDate(new Date(contract.start_date), contract.duration_months);
              const effective = new Date(contract.end_date);
              const aligned = maturity.toDateString() !== effective.toDateString();
              if (!aligned) return null;
              return (
                <p className="text-[10px] text-muted-foreground mt-1">
                  Scadenza naturale: <strong>{format(maturity, "dd/MM/yyyy", { locale: it })}</strong>
                  {" • "}fine fatturazione allineata
                </p>
              );
            })()}
          </CardContent>
        </Card>

        {isCarnet ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Ore Totali
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{carnetBalance?.total || contract.carnet_hours || 0}h</div>
                <p className="text-xs text-muted-foreground">pacchetto carnet</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Ore Residue
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">{carnetBalance?.remaining || contract.carnet_hours_remaining || 0}h</div>
                <p className="text-xs text-muted-foreground">disponibili</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Receipt className="h-4 w-4" />
                  Tariffa Oraria
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(contract.carnet_hourly_rate || 0) === 0 ? (
                    <span className="text-green-600">OMAGGIO</span>
                  ) : (
                    <>€ {(contract.carnet_hourly_rate || 0).toLocaleString("it-IT", { minimumFractionDigits: 2 })}</>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">/ ora</p>
              </CardContent>
            </Card>
          </>
        ) : isComputer ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Receipt className="h-4 w-4" />
                  Canone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {(contract as any).is_gift ? (
                    <span className="text-green-600">🎁 OMAGGIO</span>
                  ) : (
                    <>€ {contract.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">/ mese</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Monitor className="h-4 w-4" />
                  Dispositivi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{contractMachines.length}</div>
                <p className="text-xs text-muted-foreground">associati al contratto</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Euro className="h-4 w-4" />
                  Valore Totale
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(contract as any).is_gift ? (
                    <span className="text-green-600">🎁 OMAGGIO</span>
                  ) : (
                    <>€ {(contract.monthly_fee * contract.duration_months).toLocaleString("it-IT", { minimumFractionDigits: 2 })}</>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">canone × {contract.duration_months} mesi</p>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Receipt className="h-4 w-4" />
                  Canone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-primary">
                  {(contract as any).is_gift ? (
                    <span className="text-green-600">🎁 OMAGGIO</span>
                  ) : (
                    <>€ {contract.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">/ mese</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  {contract.threshold_type === "absolute" ? "Soglia Assoluta" : "Copie Incluse"}
                  {contract.threshold_type === "absolute" && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Contrattuale</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold">
                    {(contract.threshold_type === "absolute"
                      ? contract.absolute_threshold_mono
                      : contract.included_copies_bw
                    )?.toLocaleString("it-IT") || 0}
                  </span>
                  <span className="text-muted-foreground text-sm">B/N</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  + {(contract.threshold_type === "absolute"
                    ? contract.absolute_threshold_color
                    : contract.included_copies_color
                  )?.toLocaleString("it-IT") || 0} colore
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Printer className="h-4 w-4" />
                  Macchina
                </CardTitle>
              </CardHeader>
              <CardContent>
                {contract.machine ? (
                  <>
                    <div className="text-lg font-bold truncate">{contract.machine.model}</div>
                    <p className="text-xs text-muted-foreground font-mono">{contract.machine.serial_number}</p>
                  </>
                ) : (
                  <p className="text-muted-foreground">Nessuna macchina</p>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Financing Info - Only for noleggio_finanziato */}
      {(contract.contract_type === "noleggio_finanziato" || (isComputer && (contract as any).financing_type === "finanziato")) && (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Dati Finanziamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <EditableField
                label="Numero Pratica Banca"
                value={contract.bank_practice_number}
                placeholder="Es: PRX-2024-00123"
                onSave={async (val) => {
                  await updateContract.mutateAsync({ id: contract.id, bank_practice_number: val });
                }}
              />
              <EditableField
                label="Importo Ricevuto dalla Banca"
                value={(contract as any).bank_received_amount}
                type="currency"
                placeholder="0,00"
                onSave={async (val) => {
                  await updateContract.mutateAsync({ id: contract.id, bank_received_amount: val } as any);
                }}
              />
              <div>
                <p className="text-xs text-muted-foreground">Proprietario Finanziario</p>
                <p className="font-medium">
                  {fullMachine?.financing_bank?.name || <span className="text-muted-foreground italic">Non specificato</span>}
                </p>
              </div>
              <EditableField
                label="Top-Up (costo aggiuntivo)"
                value={(contract as any).top_up}
                type="currency"
                placeholder="0,00"
                onSave={async (val) => {
                  await updateContract.mutateAsync({ id: contract.id, top_up: val || null } as any);
                }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              Il Top-Up è un costo fisso aggiuntivo che riduce il margine reale nelle Analisi del contratto.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Top-Up Card (always visible for non-financed contracts) */}
      {!(contract.contract_type === "noleggio_finanziato" || (isComputer && (contract as any).financing_type === "finanziato")) && (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Euro className="h-4 w-4" />
              Top-Up Costi Aggiuntivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <EditableField
                label="Importo Top-Up"
                value={(contract as any).top_up}
                type="currency"
                placeholder="0,00"
                onSave={async (val) => {
                  await updateContract.mutateAsync({ id: contract.id, top_up: val || null } as any);
                }}
              />
              <p className="text-[11px] text-muted-foreground md:pt-6">
                Costo fisso aggiuntivo (es. provvigioni, oneri, costi una tantum) che viene sommato ai costi del contratto e riduce il margine nelle Analisi.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="overflow-x-auto -mx-1 px-1"><TabsList className="inline-flex w-max h-auto gap-1 p-1">
          <TabsTrigger value="riepilogo" className="gap-2">
            <FileText className="h-4 w-4" />
            Riepilogo
          </TabsTrigger>
          <TabsTrigger value="dettagli" className="gap-2">
            <Calendar className="h-4 w-4" />
            Dettagli
          </TabsTrigger>
          {isCarnet ? (
            <TabsTrigger value="carnet" className="gap-2">
              <Clock className="h-4 w-4" />
              Carnet
            </TabsTrigger>
          ) : isComputer ? (
            <TabsTrigger value="dispositivi" className="gap-2">
              <Monitor className="h-4 w-4" />
              Dispositivi
            </TabsTrigger>
          ) : (
            <TabsTrigger value="macchine-contatori" className="gap-2">
              <Printer className="h-4 w-4" />
              Macchine & Contatori
            </TabsTrigger>
          )}
          {!isCarnet && (
            <TabsTrigger value="costi-canoni" className="gap-2">
              <Receipt className="h-4 w-4" />
              Costi & Canoni
            </TabsTrigger>
          )}
          {!isCarnet && (
            <TabsTrigger value="fatturazione-section" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              Fatturazione
            </TabsTrigger>
          )}
          <TabsTrigger value="assistenza" className="gap-2">
            <Wrench className="h-4 w-4" />
            Assistenza
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics
          </TabsTrigger>
          {(contract as any)?.contract_group_id && (
            <TabsTrigger value="gruppo" className="gap-2">
              <Package className="h-4 w-4" />
              Gruppo
            </TabsTrigger>
          )}
          <TabsTrigger value="archivio" className="gap-2">
            <Paperclip className="h-4 w-4" />
            Archivio
            {(attachments.length > 0 || signatures.filter(s => s.status === 'pending').length > 0) && (
              <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                {attachments.length + signatures.filter(s => s.status === 'pending').length}
              </Badge>
            )}
          </TabsTrigger>
          {isFirewall && (
            <>
              <TabsTrigger value="checklist-fw" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                Checklist
              </TabsTrigger>
              <TabsTrigger value="documenti-fw" className="gap-2">
                <Shield className="h-4 w-4" />
                Documenti FW
              </TabsTrigger>
            </>
          )}
        </TabsList></div>

        {/* === RIEPILOGO === */}
        <TabsContent value="riepilogo" className="mt-6">
          <ContractSummaryTab contract={contract} client={fullClient} machine={fullMachine} />
        </TabsContent>

        {/* === DETTAGLI === */}
        <TabsContent value="dettagli" className="mt-6">
          <Tabs defaultValue="informazioni">
            <TabsList className="mb-4">
              <TabsTrigger value="informazioni">Informazioni</TabsTrigger>
              <TabsTrigger value="caratteristiche">Caratteristiche</TabsTrigger>
              <TabsTrigger value="clausole">Clausole</TabsTrigger>
              <TabsTrigger value="annotazioni">Annotazioni</TabsTrigger>
            </TabsList>
            <TabsContent value="informazioni">
              <ContractDetailsTab contract={contract} />
            </TabsContent>
            <TabsContent value="caratteristiche">
              <ContractCustomPropertiesTab contractId={contract.id} />
            </TabsContent>
            <TabsContent value="clausole">
              <ContractClausesTab contract={contract} />
            </TabsContent>
            <TabsContent value="annotazioni">
              <ContractNotesTab contract={contract} />
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* === CARNET (solo per carnet_ore) === */}
        {isCarnet && (
          <TabsContent value="carnet" className="mt-6">
            <CarnetManager contract={contract} />
          </TabsContent>
        )}

        {/* === MACCHINE & CONTATORI (nascosto per carnet) === */}
        {!hidesCopiesAndCounters && (
          <TabsContent value="macchine-contatori" className="mt-6">
            <Tabs defaultValue="macchine">
              <TabsList className="mb-4">
                <TabsTrigger value="macchine">Macchine</TabsTrigger>
                <TabsTrigger value="contatori">Contatori</TabsTrigger>
                <TabsTrigger value="letture">Letture</TabsTrigger>
              </TabsList>
              <TabsContent value="macchine">
                <ContractMachinesTab contract={contract} />
              </TabsContent>
              <TabsContent value="contatori">
                <ContractMeterReadingsTab contractId={contract.id} machineId={contract.machine_id} />
              </TabsContent>
              <TabsContent value="letture">
                <ContractReadingsTab contractId={contract.id} />
              </TabsContent>
            </Tabs>
          </TabsContent>
        )}

        {/* === DISPOSITIVI (solo per computer) === */}
        {isComputer && (
          <TabsContent value="dispositivi" className="mt-6">
            <ContractMachinesTab contract={contract} />
          </TabsContent>
        )}

        {/* === COSTI & CANONI === */}
        {!isCarnet && (
          <TabsContent value="costi-canoni" className="mt-6">
            {isComputer ? (
              <Tabs defaultValue="canoni">
                <TabsList className="mb-4">
                  <TabsTrigger value="canoni">Canoni</TabsTrigger>
                  <TabsTrigger value="righe-libere">Righe Libere</TabsTrigger>
                  <TabsTrigger value="ricambi-esclusi">Ricambi Esclusi</TabsTrigger>
                </TabsList>
                <TabsContent value="canoni">
                  <ContractFeesTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-libere">
                  <ContractFreeBillingRowsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="ricambi-esclusi">
                  <ContractExcludedPartsTab contractId={contract.id} />
                </TabsContent>
              </Tabs>
            ) : (
              <Tabs defaultValue="canoni">
                <TabsList className="mb-4">
                  <TabsTrigger value="canoni">Canoni</TabsTrigger>
                  <TabsTrigger value="costi-copia">Costi Copia</TabsTrigger>
                  <TabsTrigger value="gruppi-contatori">Gruppi Contatori</TabsTrigger>
                  <TabsTrigger value="righe-libere">Righe Libere</TabsTrigger>
                  <TabsTrigger value="ricambi-esclusi">Ricambi Esclusi</TabsTrigger>
                  <TabsTrigger value="manodopera">Manodopera</TabsTrigger>
                  <TabsTrigger value="costi-extra">Costi Extra</TabsTrigger>
                </TabsList>
                <TabsContent value="canoni">
                  <ContractFeesTab contract={contract} />
                </TabsContent>
                <TabsContent value="costi-copia">
                  <ContractCopyCostsTab contract={contract} />
                </TabsContent>
                <TabsContent value="gruppi-contatori">
                  <ContractCounterGroupsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="righe-libere">
                  <ContractFreeBillingRowsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="ricambi-esclusi">
                  <ContractExcludedPartsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="manodopera">
                  <ContractLaborTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="costi-extra">
                  <ContractExtraChargesTab contractId={contract.id} />
                </TabsContent>
              </Tabs>
            )}
          </TabsContent>
        )}



        {/* === FATTURAZIONE === */}
        {!isCarnet && (
          <TabsContent value="fatturazione-section" className="mt-6">
            {isComputer ? (
              <Tabs defaultValue="fatturazione">
                <TabsList className="mb-4">
                  <TabsTrigger value="fatturazione">Fatturazione</TabsTrigger>
                  <TabsTrigger value="bilancio">Bilancio</TabsTrigger>
                  <TabsTrigger value="righe-canoni">Righe Canoni</TabsTrigger>
                  <TabsTrigger value="righe-libere">Righe Libere</TabsTrigger>
                  <TabsTrigger value="documenti">Doc. Scarico</TabsTrigger>
                </TabsList>
                <TabsContent value="fatturazione">
                  <ContractBillingTab contract={contract} />
                </TabsContent>
                <TabsContent value="bilancio">
                  <ContractBalanceTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-canoni">
                  <ContractFeeBillingRowsTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-libere">
                  <ContractFreeBillingRowsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="documenti">
                  <ContractDocumentsTab contractId={contract.id} />
                </TabsContent>
              </Tabs>
            ) : (
              <Tabs defaultValue="fatturazione">
                <TabsList className="mb-4">
                  <TabsTrigger value="fatturazione">Fatturazione</TabsTrigger>
                  <TabsTrigger value="bilancio">Bilancio</TabsTrigger>
                  <TabsTrigger value="righe-canoni">Righe Canoni</TabsTrigger>
                  <TabsTrigger value="righe-copia">Righe Copia</TabsTrigger>
                  <TabsTrigger value="righe-libere">Righe Libere</TabsTrigger>
                  <TabsTrigger value="documenti">Doc. Scarico</TabsTrigger>
                </TabsList>
                <TabsContent value="fatturazione">
                  <ContractBillingTab contract={contract} />
                </TabsContent>
                <TabsContent value="bilancio">
                  <ContractBalanceTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-canoni">
                  <ContractFeeBillingRowsTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-copia">
                  <ContractCopyBillingRowsTab contract={contract} />
                </TabsContent>
                <TabsContent value="righe-libere">
                  <ContractFreeBillingRowsTab contractId={contract.id} />
                </TabsContent>
                <TabsContent value="documenti">
                  <ContractDocumentsTab contractId={contract.id} />
                </TabsContent>
              </Tabs>
            )}
          </TabsContent>
        )}

        {/* === ASSISTENZA === */}
        <TabsContent value="assistenza" className="mt-6">
          <Tabs defaultValue="interventi">
            <TabsList className="mb-4">
              <TabsTrigger value="interventi">Interventi</TabsTrigger>
              <TabsTrigger value="servizi-pianificati">Servizi Pianificati</TabsTrigger>
            </TabsList>
            <TabsContent value="interventi">
              <ContractTicketsTab contractId={contract.id} />
            </TabsContent>
            <TabsContent value="servizi-pianificati">
              <ContractPlannedServicesTab 
                contractId={contract.id} 
                contractStartDate={contract.start_date}
                contractEndDate={contract.end_date}
              />
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* === ANALYTICS === */}
        <TabsContent value="analytics" className="mt-6">
          <ContractAnalyticsTab contractId={contract.id} />
        </TabsContent>

        {/* === GRUPPO === */}
        {(contract as any)?.contract_group_id && (
          <TabsContent value="gruppo" className="mt-6">
            <ContractGroupTab contractGroupId={(contract as any).contract_group_id} currentContractId={contract.id} />
          </TabsContent>
        )}

        {/* === ARCHIVIO === */}
        <TabsContent value="archivio" className="mt-6">
          <Tabs defaultValue="allegati">
            <TabsList className="mb-4">
              <TabsTrigger value="allegati">
                Allegati
                {attachments.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                    {attachments.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="firme">
                Firme
                {signatures.filter(s => s.status === 'pending').length > 0 && (
                  <Badge variant="outline" className="ml-1 bg-amber-500/10 text-amber-600 border-amber-500/20">
                    {signatures.filter(s => s.status === 'pending').length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="cronologia">Cronologia</TabsTrigger>
            </TabsList>
            <TabsContent value="allegati">
              <ContractAttachmentsTab contractId={contract.id} />
            </TabsContent>
            <TabsContent value="firme">
              <ContractSignaturesTab 
                contractId={contract.id} 
                contractNumber={contract.contract_number}
                clientEmail={fullClient?.decision_maker_email || undefined}
                clientName={fullClient?.company_name}
              />
            </TabsContent>
            <TabsContent value="cronologia">
              <ContractHistoryTimeline 
                events={historyEvents} 
                isLoading={historyLoading}
                maxHeight="600px"
              />
            </TabsContent>
          </Tabs>
        </TabsContent>

        {/* === CHECKLIST FIREWALL === */}
        {isFirewall && (
          <TabsContent value="checklist-fw" className="mt-6">
            <FirewallChecklistTab contractId={contract.id} />
          </TabsContent>
        )}

        {/* === DOCUMENTI FIREWALL === */}
        {isFirewall && (
          <TabsContent value="documenti-fw" className="mt-6">
            <FirewallDocumentsTab contract={contract} client={fullClient} />
          </TabsContent>
        )}
      </Tabs>

      {/* Dialogs */}
      <DuplicateContractDialog 
        open={duplicateDialogOpen}
        onOpenChange={setDuplicateDialogOpen}
        contract={contract}
      />

      <SuspendContractDialog
        open={suspendDialogOpen}
        onOpenChange={setSuspendDialogOpen}
        contract={contract}
      />

      <SignatureRequestDialog
        open={signatureDialogOpen}
        onOpenChange={setSignatureDialogOpen}
        contractId={contract.id}
        contractNumber={contract.contract_number}
        clientEmail={fullClient?.decision_maker_email || undefined}
        clientName={fullClient?.company_name || ""}
      />

      <GenerateInvoicesDialog
        open={generateInvoiceDialogOpen}
        onOpenChange={setGenerateInvoiceDialogOpen}
        preselectedContractId={contract.id}
      />

      <AlertDialog open={terminateDialogOpen} onOpenChange={setTerminateDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terminare il contratto?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione imposterà lo stato del contratto a "Cessato". Il contratto non potrà più essere fatturato ma i dati storici saranno mantenuti.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmTerminate} className="bg-amber-600 hover:bg-amber-700">
              Termina Contratto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AssignGroupDialog
        open={assignGroupOpen}
        onOpenChange={setAssignGroupOpen}
        contractId={contract.id}
        clientId={contract.client_id}
        currentGroupId={(contract as any).contract_group_id || null}
      />
    </div>
  );
}
