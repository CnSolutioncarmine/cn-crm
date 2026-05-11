import { useParams, useNavigate } from "react-router-dom";
import { useMachine, hasCounters, machineHasColorCounter, MachineCategory } from "@/hooks/useMachines";
import { useMeterReadingsByMachine } from "@/hooks/useMeterReadings";
import { useContracts } from "@/hooks/useContracts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useTicketsByMachine } from "@/hooks/useTickets";
import { useMachineHistory } from "@/hooks/useMachineHistory";
import { useModelSpecs } from "@/hooks/useModelSpecs";
import { useModelSoftware } from "@/hooks/useModelSoftware";
import { useAcronisAgents, useAcronisAlerts, useAcronisResourceStatus, useAcronisActivities, useAcronisHardwareInventory, useAcronisNetworkDevices, matchAgentToMachine, getAgentsList, parseResourceStatus, parseActivities, calculateProtectionScore } from "@/hooks/useAcronis";
import { useUpdateMachine } from "@/hooks/useMachines";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowLeft, Printer, Monitor, Server, Package, Cpu, FileCode, MoreHorizontal, Hash, Building2, FileText, Wrench, Activity, Plus, History, BarChart3, ImageIcon, Gauge, Radio, AlertTriangle, Settings2, ExternalLink, ShieldCheck, ShieldAlert, ShieldX, Shield, HardDrive, Clock, CheckCircle2, XCircle, RefreshCw, Bug, Network, Wifi, WifiOff, KeyRound, Globe, Users, Zap, QrCode, Download } from "lucide-react";
import { useCurrentPrinterQrForMachine, useQrAssignmentLogsReport } from "@/hooks/usePrinterQrAssignment";
import { exportQrAssignmentLogsCsv, exportQrAssignmentLogsPdf, labelAction, labelSource } from "@/lib/qrAssignmentReport";
import { format as formatDate } from "date-fns";
import { it as itLocale } from "date-fns/locale";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MeterReadingsDialog } from "@/components/meter/MeterReadingsDialog";
import { MachineHistoryTimeline } from "@/components/audit/MachineHistoryTimeline";
import { MachineTransferSnapshots } from "@/components/macchine/MachineTransferSnapshots";
import { MachineFullHistoryPanel } from "@/components/machine/MachineFullHistoryPanel";
import { MachineManualsPanel } from "@/components/machine/MachineManualsPanel";
import { MachineQRCode } from "@/components/macchine/MachineQRCode";
import { MachineKPICard } from "@/components/machine/MachineKPICard";
import { MachineConsumptionChart } from "@/components/machine/MachineConsumptionChart";
import { MachineMediaGallery } from "@/components/machine/MachineMediaGallery";
import { MachineAccessoriesTab } from "@/components/machine/MachineAccessoriesTab";
import { MPSMonitorSection } from "@/components/machine/MPSMonitorSection";
import { MPSQuickDashboard } from "@/components/machine/MPSQuickDashboard";
import { TonerCoveragePanel } from "@/components/shared/TonerCoveragePanel";
import { InstallationReadingDialog } from "@/components/machine/InstallationReadingDialog";
import { AcronisActionsPanel } from "@/components/machine/AcronisActionsPanel";
import { FirewallAccessTab } from "@/components/machine/FirewallAccessTab";
import { NetworkConfigTab } from "@/components/machine/NetworkConfigTab";
import { ReferentiTecniciTab } from "@/components/machine/ReferentiTecniciTab";
import { MeterReadingsTable } from "@/components/machine/MeterReadingsTable";
import { MachineDeviceConfigs } from "@/components/machine/MachineDeviceConfigs";
import { MachineAdminCredentialsCard } from "@/components/machine/MachineAdminCredentialsCard";
import { MachineWarrantyTab } from "@/components/machine/MachineWarrantyTab";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";

const categoryConfig: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  stampante: { icon: Printer, label: "Stampante", color: "bg-blue-500/10 text-blue-600" },
  multifunzione: { icon: Printer, label: "Multifunzione", color: "bg-purple-500/10 text-purple-600" },
  plotter: { icon: Printer, label: "Plotter", color: "bg-indigo-500/10 text-indigo-600" },
  computer: { icon: Monitor, label: "Computer", color: "bg-green-500/10 text-green-600" },
  server: { icon: Server, label: "Server", color: "bg-orange-500/10 text-orange-600" },
  accessorio: { icon: Package, label: "Accessorio", color: "bg-gray-500/10 text-gray-600" },
  software: { icon: FileCode, label: "Software", color: "bg-pink-500/10 text-pink-600" },
  altro: { icon: MoreHorizontal, label: "Altro", color: "bg-slate-500/10 text-slate-600" },
};

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  attiva: { label: "Attiva", variant: "default" },
  sospesa: { label: "Sospesa", variant: "secondary" },
  dismessa: { label: "Dismessa", variant: "destructive" },
  in_magazzino: { label: "In Magazzino", variant: "outline" },
};

// Mobile card component for contracts
const ContractCard = ({ contract }: { contract: any }) => (
  <Card className="mb-3">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-medium">{contract.contract_number}</span>
        <Badge variant={contract.status === "attivo" ? "default" : "secondary"} className="capitalize">
          {contract.status}
        </Badge>
      </div>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tipo</span>
          <span className="capitalize">{contract.contract_type}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Periodo</span>
          <span>{format(new Date(contract.start_date), "dd/MM/yy")} - {format(new Date(contract.end_date), "dd/MM/yy")}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Canone</span>
          <span className="font-medium">€{contract.monthly_fee.toLocaleString()}/mese</span>
        </div>
      </div>
    </CardContent>
  </Card>
);

// Mobile card component for tickets
const TicketCard = ({ ticket }: { ticket: any }) => (
  <Card className="mb-3">
    <CardContent className="p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-mono text-sm">{ticket.ticket_number}</span>
        <Badge variant={ticket.status === "chiuso" ? "secondary" : "default"} className="capitalize">
          {ticket.status}
        </Badge>
      </div>
      <p className="font-medium text-sm mb-2">{ticket.subject}</p>
      <div className="flex items-center justify-between text-sm">
        <Badge variant={ticket.priority === "fermo_macchina" ? "destructive" : "outline"} className="capitalize text-xs">
          {ticket.priority}
        </Badge>
        <span className="text-muted-foreground text-xs">
          {format(new Date(ticket.created_at), "dd/MM/yyyy HH:mm")}
        </span>
      </div>
    </CardContent>
  </Card>
);

export default function MIFDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { data: machine, isLoading: machineLoading } = useMachine(id || null);
  const { data: readings = [], isLoading: readingsLoading } = useMeterReadingsByMachine(id || null);
  const { data: allContracts = [] } = useContracts();
  const { data: tickets = [] } = useTicketsByMachine(id || null);
  const { data: machineHistory = [], isLoading: historyLoading } = useMachineHistory(id || null);
  const { data: modelSpecs = [] } = useModelSpecs(machine?.model_id);
  const { data: modelSoftware = [] } = useModelSoftware(machine?.model_id);
  const [meterDialogOpen, setMeterDialogOpen] = useState(false);
  const [installationDialogOpen, setInstallationDialogOpen] = useState(false);
  const [acronisDialogOpen, setAcronisDialogOpen] = useState(false);
  const [acronisSearch, setAcronisSearch] = useState("");
  const [scanLoading, setScanLoading] = useState(false);

  const triggerScan = async () => {
    if (!machine) return;
    setScanLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("agent-trigger-scan", {
        body: {
          mps_device_id: (machine as any).mps_device_id || undefined,
          serial_number: machine.serial_number,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("Comando inviato all'agent", {
        description: "Aggiornamento letture e stato in corso (entro ~60s).",
      });
    } catch (e: any) {
      toast.error("Errore invio comando", { description: e.message });
    } finally {
      setScanLoading(false);
    }
  };

  const isComputerDevice = ['computer', 'server', 'all_in_one'].includes(machine?.category || '');
  const isFirewallDevice = machine?.category === 'firewall';
  const { data: acronisAgentsData } = useAcronisAgents(isComputerDevice);
  const { data: acronisAlertsData } = useAcronisAlerts(isComputerDevice);
  const allAgentsList = getAgentsList(acronisAgentsData);
  const acronisAgent = machine ? matchAgentToMachine(allAgentsList, machine.serial_number, undefined, (machine as any).acronis_agent_id) : undefined;
  const updateMachine = useUpdateMachine();
  const { data: resourceStatusData } = useAcronisResourceStatus(acronisAgent?.id);
  const { data: activitiesData } = useAcronisActivities(acronisAgent?.id);
  const backupStatus = parseResourceStatus(resourceStatusData);
  const activities = parseActivities(activitiesData);
  const { data: hwInventory } = useAcronisHardwareInventory(acronisAgent?.id);
  const { data: networkDevicesData, isLoading: networkDevicesLoading } = useAcronisNetworkDevices(acronisAgent?.id);
  
  // Extract resourceId and tenantId from resource status for actions panel
  const acronisResourceId = useMemo(() => {
    const items = (resourceStatusData as any)?.items;
    return items?.[0]?.context?.id;
  }, [resourceStatusData]);
  const acronisTenantId = useMemo(() => {
    return (acronisAgent as any)?.tenant?.id || (resourceStatusData as any)?.items?.[0]?.context?.tenant_id;
  }, [acronisAgent, resourceStatusData]);
  
  // Calculate alerts for protection score
  const allAlertsForScore: any[] = acronisAlertsData?.items || (Array.isArray(acronisAlertsData) ? acronisAlertsData : []);
  const agentHostForScore = (acronisAgent?.hostname || acronisAgent?.name || '').toLowerCase();
  const deviceAlertsForScore = allAlertsForScore.filter((alert: any) => {
    const alertHost = (alert.details?.hostname || alert.details?.machineName || alert.details?.agent?.hostname || '').toLowerCase();
    if (agentHostForScore && alertHost && alertHost.includes(agentHostForScore)) return true;
    if (alert.details?.agent?.id === acronisAgent?.id) return true;
    return false;
  });
  const protectionScore = calculateProtectionScore(acronisAgent, backupStatus, deviceAlertsForScore);

  // Fetch contracts linked via contract_machines junction (non-primary machines)
  const { data: contractMachineLinks = [] } = useQuery({
    queryKey: ["contract_machine_links", id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from("contract_machines")
        .select("contract_id")
        .eq("machine_id", id)
        .is("end_date", null);
      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  const contracts = useMemo(() => {
    // Legacy: contracts with direct machine_id reference
    const legacyContracts = allContracts.filter(c => c.machine_id === id);
    // Junction: contracts linked via contract_machines
    const junctionContractIds = contractMachineLinks.map(cm => cm.contract_id);
    const junctionContracts = allContracts.filter(c => junctionContractIds.includes(c.id) && !legacyContracts.some(lc => lc.id === c.id));
    return [...legacyContracts, ...junctionContracts];
  }, [allContracts, contractMachineLinks, id]);
  const showCounters = machine ? hasCounters(machine.category as MachineCategory) : false;
  const showColorCounter = machine ? machineHasColorCounter(machine.machine_type) : false;
  
  // Check if installation reading exists
  const hasInstallationReading = useMemo(() => {
    return readings.some(r => (r.source as string) === "installazione");
  }, [readings]);

  if (machineLoading) {
    return (
      <div className="space-y-4 md:space-y-6 p-4 md:p-0">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 md:gap-6 md:grid-cols-2">
          <Skeleton className="h-48 md:h-64" />
          <Skeleton className="h-48 md:h-64" />
        </div>
      </div>
    );
  }

  if (!machine) {
    return (
      <div className="text-center py-12 px-4">
        <p className="text-muted-foreground">Articolo MIF non trovato</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/macchine")}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Torna alla lista
        </Button>
      </div>
    );
  }

  const config = categoryConfig[machine.category || "altro"] || categoryConfig.altro;
  const CategoryIcon = config.icon;
  const statusCfg = statusConfig[machine.status] || statusConfig.attiva;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header - Responsive */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/macchine")} className="shrink-0">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className={cn("p-2 rounded-lg shrink-0", config.color)}>
            <CategoryIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg md:text-2xl font-bold truncate">{machine.brand} {machine.model}</h1>
            <p className="text-sm text-muted-foreground truncate">S/N: {machine.serial_number}</p>
          </div>
        </div>
        <div className="flex gap-2 ml-11 md:ml-0 flex-wrap items-center">
          <Badge variant={statusCfg.variant}>{statusCfg.label}</Badge>
          <Badge variant="outline">{config.label}</Badge>
          {(machine.mps_device_id || machine.serial_number) && (
            <Button
              size="sm"
              onClick={triggerScan}
              disabled={scanLoading}
              className="font-semibold gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90 shadow-[0_0_15px_hsl(38,92%,50%,0.35)]"
              title="Forza scan immediato all'agent (letture, stato, supplies)"
            >
              <Zap className={cn("h-4 w-4", scanLoading && "animate-pulse")} />
              {scanLoading ? "Invio..." : "Scan ora"}
            </Button>
          )}
          <MachineQRCode 
            machineId={machine.id}
            serialNumber={machine.serial_number}
            brand={machine.brand}
            model={machine.model}
            lastReadingDate={machine.last_reading_date}
            counterBw={machine.current_counter_bw}
            counterColor={machine.current_counter_color}
          />
        </div>
      </div>

      {/* Tabbed Layout */}
      <Tabs defaultValue="overview" className="w-full">
        <div className="overflow-x-auto -mx-1 px-1">
          <TabsList className="inline-flex w-max gap-1 h-auto p-1">
            <TabsTrigger value="overview" className="gap-1.5 text-xs sm:text-sm">
              <Cpu className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Panoramica</span>
            </TabsTrigger>
            {showCounters && (
              <>
                <TabsTrigger value="counters" className="gap-1.5 text-xs sm:text-sm">
                  <Hash className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Contatori</span>
                </TabsTrigger>
                <TabsTrigger value="charts" className="gap-1.5 text-xs sm:text-sm">
                  <BarChart3 className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Grafici</span>
                </TabsTrigger>
                <TabsTrigger value="kpi" className="gap-1.5 text-xs sm:text-sm">
                  <Gauge className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>KPI</span>
                </TabsTrigger>
              </>
            )}
            {machine.mps_device_id && (
              <TabsTrigger value="mps" className="gap-1.5 text-xs sm:text-sm">
                <Radio className="w-4 h-4" />
                <span className={isCompact ? "sr-only" : ""}>MPS Monitor</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="accessories" className="gap-1.5 text-xs sm:text-sm">
              <Package className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Optional</span>
            </TabsTrigger>
            {machine.model_id && (
              <>
                <TabsTrigger value="specs" className="gap-1.5 text-xs sm:text-sm">
                  <Settings2 className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Caratteristiche</span>
                </TabsTrigger>
                <TabsTrigger value="model-software" className="gap-1.5 text-xs sm:text-sm">
                  <FileCode className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Software</span>
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="contracts" className="gap-1.5 text-xs sm:text-sm">
              <FileText className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Contratti</span>
            </TabsTrigger>
            <TabsTrigger value="tickets" className="gap-1.5 text-xs sm:text-sm">
              <Wrench className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Interventi</span>
            </TabsTrigger>
            <TabsTrigger value="media" className="gap-1.5 text-xs sm:text-sm">
              <ImageIcon className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Media</span>
            </TabsTrigger>
            {isComputerDevice && (
              <TabsTrigger value="acronis" className="gap-1.5 text-xs sm:text-sm">
                <Shield className="w-4 h-4" />
                <span className={isCompact ? "sr-only" : ""}>Protezione</span>
              </TabsTrigger>
            )}
            {isFirewallDevice && (
              <>
                <TabsTrigger value="fw-access" className="gap-1.5 text-xs sm:text-sm">
                  <KeyRound className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Accessi</span>
                </TabsTrigger>
                <TabsTrigger value="fw-network" className="gap-1.5 text-xs sm:text-sm">
                  <Globe className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Rete</span>
                </TabsTrigger>
                <TabsTrigger value="fw-referenti" className="gap-1.5 text-xs sm:text-sm">
                  <Users className="w-4 h-4" />
                  <span className={isCompact ? "sr-only" : ""}>Referenti</span>
                </TabsTrigger>
              </>
            )}
            <TabsTrigger value="warranty" className="gap-1.5 text-xs sm:text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Garanzia</span>
            </TabsTrigger>
            <TabsTrigger value="device-configs" className="gap-1.5 text-xs sm:text-sm">
              <Monitor className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>PC</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5 text-xs sm:text-sm">
              <History className="w-4 h-4" />
              <span className={isCompact ? "sr-only" : ""}>Storico</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab: Overview */}
        <TabsContent value="overview" className="space-y-4 mt-4">
        
        {/* Installation Reading Alert */}
        {showCounters && !hasInstallationReading && !readingsLoading && (
          <Card className="border-orange-300 bg-orange-50 dark:bg-orange-950/20">
            <CardContent className="py-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="h-5 w-5 text-orange-500 shrink-0" />
                  <div>
                    <p className="font-medium text-orange-700 dark:text-orange-400">
                      Lettura di Installazione Mancante
                    </p>
                    <p className="text-sm text-orange-600/80 dark:text-orange-400/80">
                      Per calcolare correttamente le letture, è necessario registrare i contatori iniziali
                    </p>
                  </div>
                </div>
                <Button 
                  onClick={() => setInstallationDialogOpen(true)}
                  className="bg-orange-500 hover:bg-orange-600 text-white shrink-0"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Aggiungi Lettura
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Credenziali Admin Stampante - vault cifrato (usate dall'agent per scraping TopAccess/WebConfig) */}
        <MachineAdminCredentialsCard
          machineId={machine.id}
          serialNumber={machine.serial_number}
          ipAddress={(machine as any).ip_address || null}
          brand={machine.brand}
          model={machine.model}
        />

        {/* Etichetta QR Stampante */}
        <PrinterQrSection machineId={machine.id} />

        {/* General Info */}
        <Card>
          <CardHeader className="pb-3 md:pb-4">
            <CardTitle className="flex items-center gap-2 text-base md:text-lg">
              <Cpu className="h-4 w-4" /> Informazioni Generali
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 md:space-y-3">
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Marca</span>
              <span className="font-medium">{machine.brand}</span>
            </div>
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Modello</span>
              <span className="font-medium truncate max-w-[150px]">{machine.model}</span>
            </div>
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Seriale</span>
              <span className="font-mono text-xs md:text-sm">{machine.serial_number}</span>
            </div>
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Tipo</span>
              <span className="font-medium capitalize">{machine.machine_type}</span>
            </div>
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Proprietà</span>
              <span className="font-medium capitalize">{machine.ownership}</span>
            </div>
            {/* Show financing info if ownership is noleggio or if financing_bank exists */}
            {(machine.ownership === "noleggio" || machine.financing_bank) && (
              <div className="flex justify-between text-sm md:text-base">
                <span className="text-muted-foreground">Proprietario Finanziario</span>
                <span className="font-medium">
                  {machine.financing_bank?.name || <span className="text-muted-foreground italic">Non specificato</span>}
                </span>
              </div>
            )}
            {(machine.ownership === "noleggio" || machine.bank_practice_number) && (
              <div className="flex justify-between text-sm md:text-base">
                <span className="text-muted-foreground">Numero Pratica</span>
                <span className="font-mono text-xs md:text-sm">
                  {machine.bank_practice_number || <span className="text-muted-foreground italic">Non specificato</span>}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Client & Location */}
        <Card>
          <CardHeader className="pb-3 md:pb-4">
            <CardTitle className="flex items-center gap-2 text-base md:text-lg">
              <Building2 className="h-4 w-4" /> Cliente e Ubicazione
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 md:space-y-3">
            <div className="flex justify-between text-sm md:text-base">
              <span className="text-muted-foreground">Cliente</span>
              <span className="font-medium truncate max-w-[150px]">{machine.client?.company_name || "-"}</span>
            </div>
            {machine.installation_date && (
              <div className="flex justify-between text-sm md:text-base">
                <span className="text-muted-foreground">Installazione</span>
                <span className="font-medium">{format(new Date(machine.installation_date), "dd/MM/yyyy")}</span>
              </div>
            )}
            {machine.installation_address && (
              <div className="flex flex-col gap-1 text-sm md:text-base">
                <span className="text-muted-foreground">Indirizzo</span>
                <span className="font-medium text-sm">
                  {machine.installation_address}
                  {machine.installation_city && `, ${machine.installation_city}`}
                  {machine.installation_province && ` (${machine.installation_province})`}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

          {/* MPS Monitor Quick Dashboard - linked or fallback by serial */}
          {(machine.mps_device_id || machine.serial_number) && (
            <MPSQuickDashboard
              mpsDeviceId={machine.mps_device_id || undefined}
              serialNumber={machine.serial_number}
              mpsLastSync={machine.mps_last_sync}
            />
          )}

          {/* Counters Quick View - only for print devices */}
          {showCounters && (
            <Card className="md:col-span-2 lg:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between pb-3 md:pb-4">
                <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                  <Activity className="h-4 w-4" /> Contatori Attuali
                </CardTitle>
                <Button size="sm" onClick={() => setMeterDialogOpen(true)} className="gap-1">
                  <Plus className="h-3 w-3" />
                  <span className="hidden sm:inline">Nuova Lettura</span>
                  <span className="sm:hidden">Lettura</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2 md:space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground text-sm md:text-base">Contatore B/N</span>
                  <span className="font-mono font-bold text-base md:text-lg">{(machine.current_counter_bw || 0).toLocaleString()}</span>
                </div>
                {showColorCounter && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground text-sm md:text-base">Contatore Colore</span>
                    <span className="font-mono font-bold text-base md:text-lg">{(machine.current_counter_color || 0).toLocaleString()}</span>
                  </div>
                )}
                {machine.last_reading_date && (
                  <div className="flex justify-between text-sm border-t pt-2">
                    <span className="text-muted-foreground">Ultima lettura</span>
                    <span>{format(new Date(machine.last_reading_date), "dd/MM/yyyy")}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab: Counters */}
        {showCounters && (
          <TabsContent value="counters" className="space-y-4 mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3 md:pb-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                    <Activity className="h-4 w-4" /> Contatori Attuali
                  </CardTitle>
                  <CardDescription>Valori correnti dei contatori</CardDescription>
                </div>
                <Button size="sm" onClick={() => setMeterDialogOpen(true)} className="gap-1">
                  <Plus className="h-3 w-3" />
                  Nuova Lettura
                </Button>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="text-center p-4 bg-slate-50 dark:bg-slate-900 rounded-lg">
                    <div className="text-3xl font-bold font-mono">{(machine.current_counter_bw || 0).toLocaleString()}</div>
                    <div className="text-sm text-muted-foreground">Contatore B/N</div>
                  </div>
                  {showColorCounter && (
                    <div className="text-center p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                      <div className="text-3xl font-bold font-mono text-blue-600">{(machine.current_counter_color || 0).toLocaleString()}</div>
                      <div className="text-sm text-blue-700 dark:text-blue-400">Contatore Colore</div>
                    </div>
                  )}
                </div>
                {machine.last_reading_date && (
                  <p className="text-center text-sm text-muted-foreground">
                    Ultima lettura: {format(new Date(machine.last_reading_date), "dd/MM/yyyy HH:mm")}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3 md:pb-4">
                <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                  <Hash className="h-4 w-4" /> Storico Letture
                </CardTitle>
                <CardDescription className="text-xs md:text-sm">Ultime letture dei contatori</CardDescription>
              </CardHeader>
              <CardContent>
                {readingsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
                  </div>
                ) : readings.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6 text-sm">Nessuna lettura registrata</p>
                ) : (
                  <MeterReadingsTable 
                    readings={readings} 
                    showColorCounter={showColorCounter}
                    isMobile={isMobile}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Tab: Charts */}
        {showCounters && (
          <TabsContent value="charts" className="mt-4">
            <MachineConsumptionChart 
              readings={readings}
              showColorCounter={showColorCounter}
            />
          </TabsContent>
        )}

        {/* Tab: KPI */}
        {showCounters && (
          <TabsContent value="kpi" className="mt-4">
            <MachineKPICard 
              tickets={tickets}
              machineId={id!}
            />
          </TabsContent>
        )}

        {/* Tab: MPS Monitor */}
        {machine.mps_device_id && (
          <TabsContent value="mps" className="mt-4 space-y-4">
            <MPSMonitorSection
              mpsDeviceId={machine.mps_device_id}
              machineId={machine.id}
              serialNumber={machine.serial_number}
            />
            <TonerCoveragePanel mpsDeviceId={machine.mps_device_id} serialNumber={machine.serial_number} />
          </TabsContent>
        )}

        {/* Tab: Accessories / Optional */}
        <TabsContent value="accessories" className="mt-4">
          <MachineAccessoriesTab machineId={machine.id} companyId={machine.company_id} modelId={machine.model_id} />
        </TabsContent>

        {/* Tab: Contracts */}
        <TabsContent value="contracts" className="mt-4">
          <Card>
            <CardHeader className="pb-3 md:pb-4">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <FileText className="h-4 w-4" /> Contratti Associati
              </CardTitle>
              <CardDescription className="text-xs md:text-sm">Contratti legati a questo articolo MIF</CardDescription>
            </CardHeader>
            <CardContent>
              {contracts.length === 0 ? (
                <p className="text-muted-foreground text-center py-6 text-sm">Nessun contratto associato</p>
              ) : isMobile ? (
                <div className="space-y-3">
                  {contracts.map((contract) => (
                    <ContractCard key={contract.id} contract={contract} />
                  ))}
                </div>
              ) : (
                <ScrollArea className="w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N° Contratto</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead>Inizio</TableHead>
                        <TableHead>Fine</TableHead>
                        <TableHead>Canone</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {contracts.map((contract) => (
                        <TableRow key={contract.id}>
                          <TableCell className="font-medium">{contract.contract_number}</TableCell>
                          <TableCell className="capitalize">{contract.contract_type}</TableCell>
                          <TableCell>{format(new Date(contract.start_date), "dd/MM/yyyy")}</TableCell>
                          <TableCell>{format(new Date(contract.end_date), "dd/MM/yyyy")}</TableCell>
                          <TableCell>€{contract.monthly_fee.toLocaleString()}/mese</TableCell>
                          <TableCell>
                            <Badge variant={contract.status === "attivo" ? "default" : "secondary"} className="capitalize">
                              {contract.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Tickets */}
        <TabsContent value="tickets" className="mt-4">
          <Card>
            <CardHeader className="pb-3 md:pb-4">
              <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                <Wrench className="h-4 w-4" /> Interventi Tecnici
              </CardTitle>
              <CardDescription className="text-xs md:text-sm">Ticket di assistenza per questo articolo</CardDescription>
            </CardHeader>
            <CardContent>
              {tickets.length === 0 ? (
                <p className="text-muted-foreground text-center py-6 text-sm">Nessun intervento tecnico registrato</p>
              ) : isMobile ? (
                <div className="space-y-3">
                  {tickets.slice(0, 10).map((ticket) => (
                    <TicketCard key={ticket.id} ticket={ticket} />
                  ))}
                </div>
              ) : (
                <ScrollArea className="w-full">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N° Ticket</TableHead>
                        <TableHead>Titolo</TableHead>
                        <TableHead>Priorità</TableHead>
                        <TableHead>Data Apertura</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tickets.slice(0, 20).map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell className="font-mono">{ticket.ticket_number}</TableCell>
                          <TableCell className="font-medium max-w-[200px] truncate">{ticket.subject}</TableCell>
                          <TableCell>
                            <Badge variant={ticket.priority === "fermo_macchina" ? "destructive" : "outline"} className="capitalize">
                              {ticket.priority}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{format(new Date(ticket.created_at), "dd/MM/yyyy HH:mm")}</TableCell>
                          <TableCell>
                            <Badge variant={ticket.status === "chiuso" ? "secondary" : "default"} className="capitalize">
                              {ticket.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Media */}
        <TabsContent value="media" className="mt-4">
          <MachineMediaGallery 
            machineId={id!}
            machineName={`${machine.brand} ${machine.model}`}
          />
          
          {/* Manuals */}
          <div className="mt-4">
            <MachineManualsPanel 
              machineId={id!} 
              machineName={`${machine.brand} ${machine.model}`}
            />
          </div>
        </TabsContent>

        {/* Tab: Model Specs (read-only) */}
        {machine.model_id && (
          <TabsContent value="specs" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3 md:pb-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                    <Settings2 className="h-4 w-4" /> Caratteristiche Tecniche
                  </CardTitle>
                  <CardDescription className="text-xs md:text-sm">
                    Specifiche dal modello {machine.brand} {machine.model}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/modelli/${machine.model_id}`)}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Vai al Modello</span>
                </Button>
              </CardHeader>
              <CardContent>
                {modelSpecs.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6 text-sm">Nessuna specifica tecnica definita per questo modello</p>
                ) : (
                  <Accordion type="multiple" defaultValue={[...new Set(modelSpecs.map(s => s.spec_group))]} className="w-full">
                    {Object.entries(
                      modelSpecs.reduce<Record<string, typeof modelSpecs>>((groups, spec) => {
                        (groups[spec.spec_group] ||= []).push(spec);
                        return groups;
                      }, {})
                    ).map(([group, specs]) => (
                      <AccordionItem key={group} value={group}>
                        <AccordionTrigger className="text-sm font-semibold">{group}</AccordionTrigger>
                        <AccordionContent>
                          <div className="grid gap-2">
                            {specs.map(spec => (
                              <div key={spec.id} className="flex justify-between items-center py-1.5 px-2 rounded-md hover:bg-muted/50 text-sm">
                                <span className="text-muted-foreground">{spec.spec_key}</span>
                                <span className="font-medium text-right max-w-[60%] truncate">{spec.spec_value}</span>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Tab: Model Software (read-only) */}
        {machine.model_id && (
          <TabsContent value="model-software" className="mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3 md:pb-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                    <FileCode className="h-4 w-4" /> Software del Modello
                  </CardTitle>
                  <CardDescription className="text-xs md:text-sm">
                    Software associato al modello {machine.brand} {machine.model}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate(`/modelli/${machine.model_id}`)}>
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Vai al Modello</span>
                </Button>
              </CardHeader>
              <CardContent>
                {modelSoftware.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6 text-sm">Nessun software definito per questo modello</p>
                ) : isMobile ? (
                  <div className="space-y-3">
                    {modelSoftware.map(sw => (
                      <Card key={sw.id} className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm">{sw.name}</span>
                          <Badge variant="outline" className="text-xs">{sw.category}</Badge>
                        </div>
                        <div className="space-y-1 text-xs">
                          {sw.vendor && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Vendor</span>
                              <span>{sw.vendor}</span>
                            </div>
                          )}
                          {sw.version && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Versione</span>
                              <span className="font-mono">{sw.version}</span>
                            </div>
                          )}
                          {sw.license_type && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Licenza</span>
                              <span>{sw.license_type}</span>
                            </div>
                          )}
                          {sw.license_expiry && (
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Scadenza</span>
                              <span>{format(new Date(sw.license_expiry), "dd/MM/yyyy")}</span>
                            </div>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <ScrollArea className="w-full">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Nome</TableHead>
                          <TableHead>Categoria</TableHead>
                          <TableHead>Vendor</TableHead>
                          <TableHead>Versione</TableHead>
                          <TableHead>Licenza</TableHead>
                          <TableHead>Scadenza</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {modelSoftware.map(sw => (
                          <TableRow key={sw.id}>
                            <TableCell className="font-medium">{sw.name}</TableCell>
                            <TableCell><Badge variant="outline" className="text-xs">{sw.category}</Badge></TableCell>
                            <TableCell>{sw.vendor || "-"}</TableCell>
                            <TableCell className="font-mono text-xs">{sw.version || "-"}</TableCell>
                            <TableCell>{sw.license_type || "-"}</TableCell>
                            <TableCell>{sw.license_expiry ? format(new Date(sw.license_expiry), "dd/MM/yyyy") : "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Tab: Warranty */}
        <TabsContent value="warranty" className="mt-4">
          <MachineWarrantyTab
            machineId={machine.id}
            brand={machine.brand}
            category={machine.category || "altro"}
            modelId={machine.model_id}
            currentWarrantyId={(machine as any).warranty_id}
            currentWarrantyStartDate={(machine as any).warranty_start_date}
            currentWarrantyEndDate={machine.warranty_end_date}
            currentWarrantyType={machine.warranty_type}
            currentWarrantyNotes={machine.warranty_notes}
          />
        </TabsContent>

        {/* Tab: History */}
        <TabsContent value="history" className="mt-4 space-y-4">
          <MachineHistoryTimeline 
            events={machineHistory}
            isLoading={historyLoading}
            title="Storico Macchina"
            maxHeight="600px"
          />
          {id && <MachineTransferSnapshots machineId={id} />}
          {id && <MachineFullHistoryPanel machineId={id} />}
        </TabsContent>

        {/* Tab: Device Configs */}
        <TabsContent value="device-configs" className="mt-4">
          {id && <MachineDeviceConfigs machineId={id} />}
        </TabsContent>

        {/* Tab: Acronis Protection */}
        {isComputerDevice && (
          <TabsContent value="acronis" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                  <Shield className="h-4 w-4" /> Stato Protezione Acronis
                </CardTitle>
                <CardDescription>Monitoraggio sicurezza e protezione del dispositivo</CardDescription>
              </CardHeader>
              <CardContent>
                {!acronisAgent ? (
                  <div className="text-center py-8">
                    <ShieldX className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <p className="text-muted-foreground font-medium">Nessun agente Acronis associato</p>
                    <p className="text-sm text-muted-foreground mt-1 mb-4">
                      Associa manualmente un agente Acronis a questo dispositivo
                    </p>
                    <Button onClick={() => { setAcronisSearch(""); setAcronisDialogOpen(true); }}>
                      <Shield className="h-4 w-4 mr-2" />
                      Associa dispositivo Acronis
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Status Banner */}
                    <div className={cn(
                      "flex items-center gap-3 p-4 rounded-lg border",
                      acronisAgent.online 
                        ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800" 
                        : "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
                    )}>
                      {acronisAgent.online ? (
                        <ShieldCheck className="h-8 w-8 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <ShieldAlert className="h-8 w-8 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <div className="flex-1">
                        <p className={cn(
                          "font-semibold",
                          acronisAgent.online ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"
                        )}>
                          {acronisAgent.online ? "Dispositivo Protetto" : "Agente Offline"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {acronisAgent.online 
                            ? "L'agente Acronis è attivo e il dispositivo è monitorato" 
                            : "L'agente Acronis non è raggiungibile"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setAcronisSearch(""); setAcronisDialogOpen(true); }}>
                          Cambia
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => {
                          updateMachine.mutate({ id: machine.id, acronis_agent_id: null } as any);
                        }}>
                          Disassocia
                        </Button>
                      </div>
                    </div>

                    {/* CyberFit Score (from Acronis API) */}
                    {hwInventory?.cyberFitScore != null ? (
                      <div className="p-4 rounded-lg border bg-muted/30 space-y-4">
                        <div className="flex items-center gap-4">
                          <div className="relative w-16 h-16">
                            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/40" />
                              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none" strokeWidth="3" strokeLinecap="round"
                                strokeDasharray={`${Math.round(((hwInventory.cyberFitScore ?? 0) / (hwInventory.cyberFitMaxScore || 850)) * 100)}, 100`}
                                className={(hwInventory.cyberFitScore ?? 0) >= 650 ? "stroke-emerald-500" : (hwInventory.cyberFitScore ?? 0) >= 400 ? "stroke-amber-500" : "stroke-destructive"} />
                            </svg>
                            <span className={cn("absolute inset-0 flex flex-col items-center justify-center leading-none",
                              (hwInventory.cyberFitScore ?? 0) >= 650 ? "text-emerald-600 dark:text-emerald-400" : (hwInventory.cyberFitScore ?? 0) >= 400 ? "text-amber-600 dark:text-amber-400" : "text-destructive"
                            )}>
                              <span className="text-sm font-bold">{hwInventory.cyberFitScore ?? 0}</span>
                              <span className="text-[8px] text-muted-foreground">/{hwInventory.cyberFitMaxScore ?? 850}</span>
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">#CyberFit Score</p>
                            <p className={cn("text-lg font-bold",
                              (hwInventory.cyberFitScore ?? 0) >= 650 ? "text-emerald-600 dark:text-emerald-400" : (hwInventory.cyberFitScore ?? 0) >= 400 ? "text-amber-600 dark:text-amber-400" : "text-destructive"
                            )}>
                              {(hwInventory.cyberFitScore ?? 0) >= 650 ? "Buono" : (hwInventory.cyberFitScore ?? 0) >= 400 ? "Scarso" : "Critico"}
                            </p>
                          </div>
                        </div>

                        {/* CyberFit sub-categories */}
                        {hwInventory.cyberFitMetrics && (() => {
                          const metrics = hwInventory.cyberFitMetrics;
                          // Try to extract sub-categories - could be array or object
                          const categories: { name: string; score: number; maxScore: number; ok: boolean }[] = [];
                          
                          const categoryLabels: Record<string, string> = {
                            antimalware: 'Anti-malware',
                            anti_malware: 'Anti-malware',
                            backup: 'Backup',
                            firewall: 'Firewall',
                            vpn: 'Rete VPN',
                            encryption: 'Crittografia del disco',
                            disk_encryption: 'Crittografia del disco',
                            ntlm: 'Traffico NTLM',
                            ntlm_traffic: 'Traffico NTLM',
                          };
                          
                          const categoryMaxScores: Record<string, number> = {
                            antimalware: 275, anti_malware: 275,
                            backup: 175,
                            firewall: 175,
                            vpn: 75,
                            encryption: 125, disk_encryption: 125,
                            ntlm: 25, ntlm_traffic: 25,
                          };
                          
                          if (Array.isArray(metrics)) {
                            metrics.forEach((m: any) => {
                              const key = m.name || m.key || m.id || '';
                              categories.push({
                                name: categoryLabels[key.toLowerCase()] || m.label || key,
                                score: m.score ?? m.value ?? 0,
                                maxScore: m.max_score ?? m.maxScore ?? categoryMaxScores[key.toLowerCase()] ?? 100,
                                ok: (m.score ?? m.value ?? 0) > 0,
                              });
                            });
                          } else if (typeof metrics === 'object') {
                            Object.entries(metrics).forEach(([key, val]: [string, any]) => {
                              if (typeof val === 'object' && val !== null) {
                                const score = val.current ?? val.score ?? val.value ?? 0;
                                const maxScore = val.max ?? val.max_score ?? val.maxScore ?? categoryMaxScores[key.toLowerCase()] ?? 100;
                                categories.push({
                                  name: categoryLabels[key.toLowerCase()] || key,
                                  score,
                                  maxScore,
                                  ok: score > 0,
                                });
                              } else if (typeof val === 'number') {
                                categories.push({
                                  name: categoryLabels[key.toLowerCase()] || key,
                                  score: val,
                                  maxScore: categoryMaxScores[key.toLowerCase()] ?? 100,
                                  ok: val > 0,
                                });
                              }
                            });
                          }
                          
                          if (categories.length === 0) return null;
                          
                          return (
                            <div className="space-y-2 pt-2 border-t border-border/50">
                              {categories.map((cat, i) => (
                                <div key={i} className="flex items-center gap-3 p-2 rounded-lg border bg-background/50">
                                  <div className="relative w-10 h-10 shrink-0">
                                    <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                        fill="none" stroke="currentColor" strokeWidth="4" className="text-muted/30" />
                                      <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                        fill="none" strokeWidth="4" strokeLinecap="round"
                                        strokeDasharray={`${cat.maxScore > 0 ? Math.round((cat.score / cat.maxScore) * 100) : 0}, 100`}
                                        className={cat.score >= cat.maxScore * 0.7 ? "stroke-emerald-500" : cat.score > 0 ? "stroke-amber-500" : "stroke-destructive"} />
                                    </svg>
                                    <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                                      <span className={cn("text-[9px] font-bold", cat.ok ? "" : "text-destructive")}>{cat.score}</span>
                                      <span className="text-[7px] text-muted-foreground">/{cat.maxScore}</span>
                                    </span>
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">{cat.name}</p>
                                    <div className="flex items-center gap-1 mt-0.5">
                                      {cat.ok ? (
                                        <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                      ) : (
                                        <XCircle className="h-3 w-3 text-destructive shrink-0" />
                                      )}
                                      <span className={cn("text-xs", cat.ok ? "text-muted-foreground" : "text-destructive")}>
                                        {cat.ok ? "Abilitato" : "Non attivo"}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      /* Fallback: custom protection score when no CyberFit data */
                      <div className="p-4 rounded-lg border bg-muted/30">
                        <div className="flex items-center gap-4 mb-3">
                          <div className="relative w-16 h-16">
                            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/40" />
                              <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none" strokeWidth="3"
                                strokeDasharray={`${protectionScore.score}, 100`}
                                className={protectionScore.score >= 80 ? "stroke-emerald-500" : protectionScore.score >= 50 ? "stroke-amber-500" : "stroke-destructive"} />
                            </svg>
                            <span className={cn("absolute inset-0 flex items-center justify-center text-sm font-bold", protectionScore.color)}>
                              {protectionScore.score}
                            </span>
                          </div>
                          <div>
                            <p className={cn("text-lg font-semibold", protectionScore.color)}>{protectionScore.label}</p>
                            <p className="text-sm text-muted-foreground">Score di Protezione</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {protectionScore.checks.map((check, i) => (
                            <div key={i} className="flex items-center gap-1.5 text-sm">
                              {check.ok ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                              )}
                              <span className={check.ok ? "" : "text-muted-foreground"}>{check.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Hardware Inventory */}
                    {hwInventory && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                          <Cpu className="h-4 w-4" />
                          Inventario Hardware
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* CPU */}
                          {hwInventory.cpu.model && (
                            <div className="p-3 rounded-lg border bg-muted/30">
                              <p className="text-xs font-medium text-muted-foreground mb-1">CPU</p>
                              <p className="text-sm font-medium">{hwInventory.cpu.model}</p>
                              {(hwInventory.cpu.cores || hwInventory.cpu.frequency) && (
                                <p className="text-xs text-muted-foreground">
                                  {hwInventory.cpu.cores && `${hwInventory.cpu.cores} core`}
                                  {hwInventory.cpu.cores && hwInventory.cpu.frequency && ' • '}
                                  {hwInventory.cpu.frequency && `${typeof hwInventory.cpu.frequency === 'number' ? (hwInventory.cpu.frequency / 1e9).toFixed(1) + ' GHz' : hwInventory.cpu.frequency}`}
                                </p>
                              )}
                            </div>
                          )}

                          {/* RAM */}
                          {hwInventory.ram.totalGB && (
                            <div className="p-3 rounded-lg border bg-muted/30">
                              <p className="text-xs font-medium text-muted-foreground mb-1">RAM</p>
                              <p className="text-sm font-medium">{hwInventory.ram.totalGB} GB</p>
                            </div>
                          )}

                          {/* OS */}
                          {hwInventory.os.name && (
                            <div className="p-3 rounded-lg border bg-muted/30">
                              <p className="text-xs font-medium text-muted-foreground mb-1">Sistema Operativo</p>
                              <p className="text-sm font-medium">{hwInventory.os.name}</p>
                              {(hwInventory.os.version || hwInventory.os.build || hwInventory.os.architecture) && (
                                <p className="text-xs text-muted-foreground">
                                  {[hwInventory.os.version, hwInventory.os.build, hwInventory.os.architecture].filter(Boolean).join(' • ')}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Disks */}
                          {hwInventory.disks.length > 0 && hwInventory.disks.map((disk: any, i: number) => (
                            <div key={i} className="p-3 rounded-lg border bg-muted/30">
                              <p className="text-xs font-medium text-muted-foreground mb-1">
                                {disk.type ? `Disco (${disk.type})` : 'Disco'} {hwInventory.disks.length > 1 ? i + 1 : ''}
                              </p>
                              <p className="text-sm font-medium">{disk.name || `${disk.totalGB || '?'} GB`}</p>
                              {disk.totalGB && (
                                <p className="text-xs text-muted-foreground">
                                  {disk.totalGB} GB totali{disk.freeGB ? ` • ${disk.freeGB} GB liberi` : ''}
                                </p>
                              )}
                            </div>
                          ))}

                          {/* Network */}
                          {hwInventory.network.length > 0 && hwInventory.network.slice(0, 3).map((nic: any, i: number) => (
                            <div key={i} className="p-3 rounded-lg border bg-muted/30">
                              <p className="text-xs font-medium text-muted-foreground mb-1">Rete</p>
                              <p className="text-sm font-medium truncate">{nic.name || 'Interfaccia di rete'}</p>
                              {(nic.ip || nic.mac) && (
                                <p className="text-xs text-muted-foreground font-mono">
                                  {nic.ip}{nic.ip && nic.mac && ' • '}{nic.mac}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}


                    {/* Rete Locale - Discovered Network Devices */}
                    {acronisAgent && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                          <Network className="h-4 w-4" />
                          Rete Locale
                        </h4>
                        {networkDevicesLoading ? (
                          <div className="space-y-2">
                            {[1, 2, 3].map((i) => (
                              <Skeleton key={i} className="h-12 w-full" />
                            ))}
                          </div>
                        ) : (() => {
                          const allItems = (networkDevicesData as any)?.items || (Array.isArray(networkDevicesData) ? networkDevicesData : []);
                          const devices = allItems.map((r: any) => ({
                            id: r.id,
                            name: r.name || r.hostname || '—',
                            type: r.type || 'agent',
                            ip: r.ip || null,
                            mac: r.mac || null,
                            online: r.online ?? false,
                            platform: r.platform || null,
                            created_at: r.created_at || null,
                            updated_at: r.updated_at || null,
                            agent_id: r.agent_id || r.id || null,
                          }));

                          if (devices.length === 0) {
                            return (
                              <div className="text-center py-6 text-muted-foreground border rounded-lg bg-muted/20">
                                <WifiOff className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                <p className="text-sm">Nessun dispositivo di rete individuato</p>
                              </div>
                            );
                          }

                          const typeIcons: Record<string, React.ElementType> = {
                            'resource.machine': Monitor,
                            'resource.virtual_machine': Server,
                            'resource.nas': HardDrive,
                            'resource.network_device': Wifi,
                          };

                          return (
                            <div className="border rounded-lg overflow-hidden">
                              <div className="bg-muted/30 px-4 py-2 flex items-center justify-between border-b">
                                <span className="text-xs text-muted-foreground">
                                  Dispositivi individuati: {devices.length}
                                </span>
                              </div>
                              <ScrollArea className="max-h-[320px]">
                                <Table>
                                  <TableHeader>
                                    <TableRow className="text-xs">
                                      <TableHead className="h-8">Nome</TableHead>
                                      <TableHead className="h-8">Indirizzo IP</TableHead>
                                      <TableHead className="h-8 hidden md:table-cell">Tipo</TableHead>
                                      <TableHead className="h-8 hidden md:table-cell">Ultimo aggiornamento</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {devices.map((device: any) => {
                                      const DeviceIcon = typeIcons[device.type] || Monitor;
                                      const isCurrentAgent = device.agent_id === acronisAgent?.id || device.name?.toLowerCase() === (acronisAgent?.hostname || '').toLowerCase();
                                      return (
                                        <TableRow key={device.id} className={cn("text-sm", isCurrentAgent && "bg-primary/5")}>
                                          <TableCell className="py-2">
                                            <div className="flex items-center gap-2">
                                              <DeviceIcon className="h-4 w-4 text-muted-foreground shrink-0" />
                                              <span className={cn("font-medium truncate max-w-[200px]", isCurrentAgent && "text-primary")}>
                                                {device.name}
                                              </span>
                                              {isCurrentAgent && (
                                                <Badge variant="outline" className="text-[10px] py-0 px-1">questo</Badge>
                                              )}
                                            </div>
                                          </TableCell>
                                          <TableCell className="py-2 font-mono text-xs text-muted-foreground">
                                            {device.ip || '—'}
                                          </TableCell>
                                          <TableCell className="py-2 hidden md:table-cell">
                                            <div className="flex items-center gap-1.5">
                                              <span className={cn("h-2 w-2 rounded-full", device.online ? "bg-green-500" : "bg-muted-foreground/30")} />
                                              <span className="text-xs text-muted-foreground">
                                                {device.platform || device.type?.replace('resource.', '').replace('_', ' ') || '—'}
                                              </span>
                                            </div>
                                          </TableCell>
                                          <TableCell className="py-2 hidden md:table-cell text-xs text-muted-foreground">
                                            {device.updated_at ? format(new Date(device.updated_at), "dd MMM yyyy, HH:mm", { locale: it }) : '—'}
                                          </TableCell>
                                        </TableRow>
                                      );
                                    })}
                                  </TableBody>
                                </Table>
                              </ScrollArea>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Dettagli Agente</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Hostname</span>
                            <span className="font-mono font-medium">{acronisAgent.hostname || acronisAgent.name || '—'}</span>
                          </div>
                          {acronisAgent.version && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Versione Agente</span>
                              <span className="font-mono">{acronisAgent.version}</span>
                            </div>
                          )}
                          {acronisAgent.platform?.os && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Sistema Operativo</span>
                              <span>{acronisAgent.platform.os}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Stato</span>
                            <Badge variant={acronisAgent.online ? "default" : "secondary"}>
                              {acronisAgent.online ? "Online" : "Offline"}
                            </Badge>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Abilitato</span>
                            <Badge variant={acronisAgent.enabled !== false ? "default" : "destructive"}>
                              {acronisAgent.enabled !== false ? "Sì" : "No"}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Informazioni Aggiuntive</h4>
                        <div className="space-y-2">
                          {(acronisAgent as any).last_seen_at && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Ultimo contatto</span>
                              <span>{format(new Date((acronisAgent as any).last_seen_at), "dd/MM/yyyy HH:mm", { locale: it })}</span>
                            </div>
                          )}
                          {(acronisAgent as any).tenant_id && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Tenant</span>
                              <span className="font-mono text-xs truncate max-w-[200px]">{(acronisAgent as any).tenant_id}</span>
                            </div>
                          )}
                          {acronisAgent.id && (
                            <div className="flex justify-between text-sm">
                              <span className="text-muted-foreground">Agent ID</span>
                              <span className="font-mono text-xs truncate max-w-[200px]">{acronisAgent.id}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Backup Status Card */}
                    {backupStatus && (
                      <div className="space-y-3 pt-2">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                          <HardDrive className="h-4 w-4" />
                          Stato Backup
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* Last Backup */}
                          <div className={cn(
                            "p-3 rounded-lg border",
                            backupStatus.lastBackupStatus === 'ok' || backupStatus.lastBackupStatus === 'success'
                              ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800"
                              : backupStatus.lastBackupStatus === 'error' || backupStatus.lastBackupStatus === 'failed'
                                ? "bg-destructive/10 border-destructive/30"
                                : "bg-muted/30 border-border"
                          )}>
                            <div className="flex items-center gap-2 mb-1">
                              {backupStatus.lastBackupStatus === 'ok' || backupStatus.lastBackupStatus === 'success' ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                              ) : backupStatus.lastBackupStatus === 'error' || backupStatus.lastBackupStatus === 'failed' ? (
                                <XCircle className="h-4 w-4 text-destructive" />
                              ) : (
                                <RefreshCw className="h-4 w-4 text-muted-foreground" />
                              )}
                              <span className="text-sm font-medium">Ultimo Backup</span>
                            </div>
                            {backupStatus.lastBackupTime && (
                              <p className="text-sm text-muted-foreground ml-6">
                                {format(new Date(backupStatus.lastBackupTime), "dd/MM/yyyy HH:mm", { locale: it })}
                              </p>
                            )}
                            {backupStatus.lastBackupSize && (
                              <p className="text-xs text-muted-foreground ml-6">
                                Dimensione: {typeof backupStatus.lastBackupSize === 'number' 
                                  ? `${(backupStatus.lastBackupSize / (1024 * 1024 * 1024)).toFixed(1)} GB` 
                                  : backupStatus.lastBackupSize}
                              </p>
                            )}
                          </div>

                          {/* Protection Plan */}
                          <div className="p-3 rounded-lg border bg-muted/30 border-border">
                            <div className="flex items-center gap-2 mb-1">
                              <Shield className="h-4 w-4 text-primary" />
                              <span className="text-sm font-medium">Piano di Protezione</span>
                            </div>
                            <p className="text-sm text-muted-foreground ml-6">
                              {backupStatus.planName || 'Non disponibile'}
                            </p>
                            {backupStatus.nextBackupTime && (
                              <p className="text-xs text-muted-foreground ml-6 mt-1">
                                Prossimo: {format(new Date(backupStatus.nextBackupTime), "dd/MM/yyyy HH:mm", { locale: it })}
                              </p>
                            )}
                          </div>

                          {/* Antimalware Status */}
                          {backupStatus.antimalwareStatus && (
                            <div className={cn(
                              "p-3 rounded-lg border",
                              backupStatus.antimalwareStatus === 'ok' || backupStatus.antimalwareStatus === 'active'
                                ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800"
                                : "bg-muted/30 border-border"
                            )}>
                              <div className="flex items-center gap-2 mb-1">
                                <Bug className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                <span className="text-sm font-medium">Antimalware</span>
                              </div>
                              <p className="text-sm text-muted-foreground ml-6 capitalize">
                                {backupStatus.antimalwareStatus}
                              </p>
                              {backupStatus.lastScanTime && (
                                <p className="text-xs text-muted-foreground ml-6">
                                  Ultimo scan: {format(new Date(backupStatus.lastScanTime), "dd/MM/yyyy HH:mm", { locale: it })}
                                </p>
                              )}
                              {backupStatus.threatsDetected != null && (
                                <p className="text-xs ml-6 mt-0.5">
                                  <Badge variant={backupStatus.threatsDetected > 0 ? "destructive" : "secondary"} className="text-[10px]">
                                    {backupStatus.threatsDetected} minacce
                                  </Badge>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Acronis Actions & Protection Plans */}
                    <AcronisActionsPanel
                      agentId={acronisAgent.id}
                      tenantId={acronisTenantId}
                      resourceId={acronisResourceId}
                      hostname={acronisAgent.hostname || acronisAgent.name}
                    />

                    {/* Recent Activities */}
                    {activities.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          Attività Recenti ({activities.length})
                        </h4>
                        <div className="border rounded-lg overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="text-xs">Stato</TableHead>
                                <TableHead className="text-xs">Tipo</TableHead>
                                <TableHead className="text-xs">Data</TableHead>
                                <TableHead className="text-xs hidden md:table-cell">Durata</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {activities.slice(0, 10).map((act: any, idx: number) => {
                                const isSuccess = act.status === 'completed' || act.status === 'succeeded' || act.resultCode === 'ok';
                                const isFailed = act.status === 'failed' || act.status === 'error' || act.resultCode === 'error';
                                const isRunning = act.status === 'running' || act.status === 'in_progress';
                                
                                // Calculate duration
                                let durationStr = '—';
                                if (act.duration) {
                                  const mins = Math.round(act.duration / 60);
                                  durationStr = mins > 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}min`;
                                } else if (act.startedAt && act.completedAt) {
                                  const mins = Math.round((new Date(act.completedAt).getTime() - new Date(act.startedAt).getTime()) / 60000);
                                  durationStr = mins > 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}min`;
                                }

                                return (
                                  <TableRow key={act.id || idx}>
                                    <TableCell className="py-2">
                                      {isSuccess ? (
                                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                      ) : isFailed ? (
                                        <XCircle className="h-4 w-4 text-destructive" />
                                      ) : isRunning ? (
                                        <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />
                                      ) : (
                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                      )}
                                    </TableCell>
                                    <TableCell className="py-2 text-sm">{act.title}</TableCell>
                                    <TableCell className="py-2 text-sm text-muted-foreground">
                                      {act.completedAt || act.startedAt
                                        ? format(new Date(act.completedAt || act.startedAt), "dd/MM HH:mm", { locale: it })
                                        : '—'}
                                    </TableCell>
                                    <TableCell className="py-2 text-sm text-muted-foreground hidden md:table-cell">
                                      {durationStr}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    )}

                    {/* Acronis Alerts Section */}
                    {(() => {
                      const allAlerts: any[] = acronisAlertsData?.items || (Array.isArray(acronisAlertsData) ? acronisAlertsData : []);
                      const agentHost = (acronisAgent.hostname || acronisAgent.name || '').toLowerCase();
                      const deviceAlerts = allAlerts.filter((alert: any) => {
                        const alertHost = (alert.details?.hostname || alert.details?.machineName || alert.details?.agent?.hostname || '').toLowerCase();
                        if (agentHost && alertHost && alertHost.includes(agentHost)) return true;
                        if (alert.details?.agent?.id === acronisAgent.id) return true;
                        return false;
                      });
                      const recentAlerts = deviceAlerts.slice(0, 20);

                      return (
                        <div className="space-y-3 pt-2">
                          <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4" />
                            Alert Acronis ({deviceAlerts.length})
                          </h4>
                          {recentAlerts.length === 0 ? (
                            <div className="text-center py-6 border rounded-lg bg-muted/30">
                              <ShieldCheck className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
                              <p className="text-sm text-muted-foreground">Nessun alert attivo per questo dispositivo</p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {recentAlerts.map((alert: any, idx: number) => {
                                const severity = (alert.severity || alert.type || '').toLowerCase();
                                const isError = severity.includes('error') || severity.includes('critical');
                                const isWarning = severity.includes('warning');
                                return (
                                  <div
                                    key={alert.id || idx}
                                    className={cn(
                                      "flex items-start gap-3 p-3 rounded-lg border text-sm",
                                      isError
                                        ? "bg-destructive/10 border-destructive/30"
                                        : isWarning
                                          ? "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
                                          : "bg-muted/30 border-border"
                                    )}
                                  >
                                    <AlertTriangle className={cn(
                                      "h-4 w-4 mt-0.5 shrink-0",
                                      isError ? "text-destructive" : isWarning ? "text-amber-500" : "text-muted-foreground"
                                    )} />
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium truncate">{alert.details?.description || alert.type || 'Alert'}</p>
                                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                        {alert.created_at && (
                                          <span>{format(new Date(alert.created_at), "dd/MM/yyyy HH:mm", { locale: it })}</span>
                                        )}
                                        {alert.severity && (
                                          <Badge variant={isError ? "destructive" : isWarning ? "secondary" : "outline"} className="text-[10px] px-1.5 py-0">
                                            {alert.severity}
                                          </Badge>
                                        )}
                                        {alert.category && (
                                          <span className="capitalize">{alert.category}</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                              {deviceAlerts.length > 20 && (
                                <p className="text-xs text-muted-foreground text-center pt-1">
                                  Mostrati 20 di {deviceAlerts.length} alert
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Acronis Agent Selection Dialog */}
            <Dialog open={acronisDialogOpen} onOpenChange={setAcronisDialogOpen}>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Associa dispositivo Acronis</DialogTitle>
                  <DialogDescription>Seleziona l'agente Acronis da associare a {machine.brand} {machine.model} (S/N: {machine.serial_number})</DialogDescription>
                </DialogHeader>
                <Input
                  placeholder="Cerca per hostname..."
                  value={acronisSearch}
                  onChange={e => setAcronisSearch(e.target.value)}
                  className="mb-2"
                />
                <ScrollArea className="max-h-[400px]">
                  <div className="space-y-1">
                    {allAgentsList.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">Nessun agente disponibile</p>
                    ) : (
                      allAgentsList
                        .filter(a => {
                          if (!acronisSearch) return true;
                          const s = acronisSearch.toLowerCase();
                          return (a.hostname || a.name || '').toLowerCase().includes(s) ||
                                 (a.platform?.os || '').toLowerCase().includes(s);
                        })
                        .map(agent => (
                          <button
                            key={agent.id}
                            className={cn(
                              "w-full flex items-center gap-3 p-3 rounded-lg border text-left text-sm transition-colors hover:bg-accent",
                              (machine as any).acronis_agent_id === agent.id && "border-primary bg-primary/5"
                            )}
                            onClick={() => {
                              updateMachine.mutate({ id: machine.id, acronis_agent_id: agent.id } as any);
                              setAcronisDialogOpen(false);
                            }}
                          >
                            <div className={cn(
                              "h-2.5 w-2.5 rounded-full shrink-0",
                              agent.online ? "bg-emerald-500" : "bg-muted-foreground/40"
                            )} />
                            <div className="flex-1 min-w-0">
                              <p className="font-mono font-medium truncate">{agent.hostname || agent.name || agent.id}</p>
                              <p className="text-xs text-muted-foreground">{agent.platform?.os || '—'}</p>
                            </div>
                            <Badge variant={agent.online ? "default" : "secondary"} className="shrink-0 text-xs">
                              {agent.online ? "Online" : "Offline"}
                            </Badge>
                          </button>
                        ))
                    )}
                  </div>
                </ScrollArea>
              </DialogContent>
            </Dialog>
          </TabsContent>
        )}

        {isFirewallDevice && (
          <>
            <TabsContent value="fw-access" className="mt-4">
              <FirewallAccessTab machineId={machine.id} />
            </TabsContent>
            <TabsContent value="fw-network" className="mt-4">
              <NetworkConfigTab machineId={machine.id} />
            </TabsContent>
            <TabsContent value="fw-referenti" className="mt-4">
              <ReferentiTecniciTab machineId={machine.id} />
            </TabsContent>
          </>
        )}

      </Tabs>

      {/* Meter Dialog */}
      {showCounters && (
        <>
          <MeterReadingsDialog
            open={meterDialogOpen}
            onOpenChange={setMeterDialogOpen}
            machine={machine}
          />
          <InstallationReadingDialog
            open={installationDialogOpen}
            onOpenChange={setInstallationDialogOpen}
            machineId={machine.id}
            machineInfo={{
              brand: machine.brand,
              model: machine.model,
              serialNumber: machine.serial_number,
              installationDate: machine.installation_date,
            }}
            showColorCounter={showColorCounter}
          />
        </>
      )}
    </div>
  );
}

function PrinterQrSection({ machineId }: { machineId: string }) {
  const { data: currentQr, isLoading } = useCurrentPrinterQrForMachine(machineId);
  const { data: logs = [], isLoading: logsLoading } = useQrAssignmentLogsReport({ machineId });

  if (isLoading) return null;

  const handlePdf = () => {
    if (logs.length === 0) return;
    const machineLabel =
      [logs[0].machine_brand, logs[0].machine_model].filter(Boolean).join(" ") ||
      "Macchina";
    const serial = logs[0].machine_serial ? ` · S/N ${logs[0].machine_serial}` : "";
    exportQrAssignmentLogsPdf(
      logs,
      {
        title: "Cronologia QR – " + machineLabel,
        subtitle: `${machineLabel}${serial}${
          logs[0].client_name ? ` · ${logs[0].client_name}` : ""
        }`,
      },
      `cronologia-qr-${(logs[0].machine_serial || machineId).replace(/[^A-Za-z0-9]+/g, "-")}.pdf`
    );
  };
  const handleCsv = () => {
    if (logs.length === 0) return;
    exportQrAssignmentLogsCsv(
      logs,
      `cronologia-qr-${(logs[0].machine_serial || machineId).replace(/[^A-Za-z0-9]+/g, "-")}.csv`
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3 md:pb-4">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <QrCode className="h-5 w-5 text-primary" />
            Etichetta QR Stampante
          </CardTitle>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={handleCsv}
              disabled={logs.length === 0 || logsLoading}
              title="Esporta cronologia CSV"
            >
              <Download className="w-3.5 h-3.5 mr-1.5" /> CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={handlePdf}
              disabled={logs.length === 0 || logsLoading}
              title="Esporta cronologia PDF"
            >
              <FileText className="w-3.5 h-3.5 mr-1.5" /> PDF
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {currentQr ? (
          <div className="rounded-lg border bg-muted/30 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Codice attivo</p>
              <p className="text-2xl font-mono font-bold tracking-wider">{currentQr.short_code}</p>
              {currentQr.assigned_at && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Associato il {formatDate(new Date(currentQr.assigned_at), "dd MMM yyyy HH:mm", { locale: itLocale })}
                </p>
              )}
            </div>
            <Badge className="bg-green-600 text-white shrink-0">Assegnato</Badge>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed bg-muted/10 p-4 text-center text-sm text-muted-foreground">
            Nessuna etichetta QR associata a questa macchina
          </div>
        )}

        {logs.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
              Cronologia ({logs.length})
            </p>
            <div className="space-y-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between gap-2 text-xs rounded-md px-2.5 py-1.5 bg-muted/20"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {labelAction(log.action)}
                    </Badge>
                    {log.qr_short_code && (
                      <span className="font-mono font-semibold">{log.qr_short_code}</span>
                    )}
                    {log.previous_qr_short_code && (
                      <span className="text-muted-foreground">
                        (sost. {log.previous_qr_short_code})
                      </span>
                    )}
                    <span className="text-muted-foreground truncate">
                      {labelSource(log.source)}
                    </span>
                    {log.ticket_number && (
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        Ticket {log.ticket_number}
                      </Badge>
                    )}
                  </div>
                  <span className="text-muted-foreground shrink-0 tabular-nums">
                    {formatDate(new Date(log.assigned_at), "dd/MM/yy HH:mm", { locale: itLocale })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
