import { useState } from "react";
import { MachineAccessoriesSummary } from "@/components/machine/MachineAccessoriesSummary";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Printer, 
  Plus, 
  MoreVertical, 
  Star, 
  ExternalLink, 
  RefreshCw, 
  Trash2,
  History,
  MapPin,
  Calendar,
  CheckCircle,
  XCircle,
  Loader2,
  Monitor,
  ShieldCheck,
  ShieldAlert,
  ShieldX
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Contract } from "@/hooks/useContracts";
import { 
  useActiveContractMachines, 
  useRemoveContractMachine,
  useSetPrimaryMachine,
  useUpdateContractMachine,
  ContractMachine,
  OWNERSHIP_SHORT_LABELS,
  OWNERSHIP_LABELS,
  type OwnershipType
} from "@/hooks/useContractMachines";
import { useAcronisAgents, matchAgentToMachine, AcronisAgent } from "@/hooks/useAcronis";
import { AddMachineDialog } from "../AddMachineDialog";
import { ReplaceMachineDialog } from "../ReplaceMachineDialog";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface ContractMachinesTabProps {
  contract: Contract;
}

const machineTypeLabels: Record<string, string> = {
  mif: "MIF",
  optional: "Optional",
  accessory: "Accessorio",
};

function AcronisBadge({ agents, serialNumber, acronisAgentId }: { agents?: AcronisAgent[]; serialNumber?: string; acronisAgentId?: string | null }) {
  const agent = matchAgentToMachine(agents, serialNumber, undefined, acronisAgentId);
  
  if (!agents) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }
  
  if (!agent) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Badge variant="outline" className="gap-1 text-muted-foreground">
              <ShieldX className="h-3 w-3" />
              N/D
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Agente Acronis non trovato per questo dispositivo</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  const isOnline = agent.online;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <Badge 
            variant={isOnline ? "default" : "secondary"} 
            className={cn("gap-1", isOnline ? "bg-emerald-600 hover:bg-emerald-700" : "")}
          >
            {isOnline ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
            {isOnline ? "Protetto" : "Offline"}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-xs space-y-1">
            <div>Host: {agent.hostname || agent.name}</div>
            {agent.version && <div>Versione: {agent.version}</div>}
            {agent.platform?.os && <div>OS: {agent.platform.os}</div>}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function ContractMachinesTab({ contract }: ContractMachinesTabProps) {
  const navigate = useNavigate();
  const { activeMachines, historyMachines, isLoading } = useActiveContractMachines(contract.id);
  const removeMachine = useRemoveContractMachine();
  const setPrimary = useSetPrimaryMachine();
  const isComputerContract = contract.contract_type === "noleggio_computer" || contract.contract_type === "assistenza_firewall";
  const { data: acronisAgentsData } = useAcronisAgents(isComputerContract);

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const [machineToReplace, setMachineToReplace] = useState<ContractMachine | null>(null);

  const acronisAgents: AcronisAgent[] | undefined = acronisAgentsData?.items || acronisAgentsData;

  const handleRemove = async (machine: ContractMachine) => {
    if (!confirm(`Rimuovere ${machine.machine?.brand} ${machine.machine?.model} dal contratto?`)) return;
    await removeMachine.mutateAsync({
      id: machine.id,
      contractId: contract.id,
      reason: "Rimosso manualmente",
    });
  };

  const handleSetPrimary = async (machine: ContractMachine) => {
    await setPrimary.mutateAsync({ id: machine.id, contractId: contract.id });
  };

  const openReplaceDialog = (machine: ContractMachine) => {
    setMachineToReplace(machine);
    setReplaceDialogOpen(true);
  };

  const existingMachineIds = [...activeMachines, ...historyMachines].map(m => m.machine_id);

  const IconComponent = isComputerContract ? Monitor : Printer;
  const titleLabel = isComputerContract ? "Dispositivi in Contratto" : "Parco Macchine in Contratto";
  const addLabel = isComputerContract ? "Aggiungi Dispositivo" : "Aggiungi Macchina";
  const emptyLabel = isComputerContract ? "Nessun dispositivo associato al contratto." : "Nessuna macchina associata al contratto.";
  const emptyAddLabel = isComputerContract ? "Aggiungi il primo dispositivo" : "Aggiungi la prima macchina";
  const historyLabel = isComputerContract ? "Storico Dispositivi Sostituiti" : "Storico Macchine Sostituite";
  const detailLabel = isComputerContract ? "Dettaglio Dispositivo" : "Dettaglio Macchina";

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <IconComponent className="h-5 w-5" />
            {titleLabel}
            {activeMachines.length > 0 && (
              <Badge variant="secondary">{activeMachines.length}</Badge>
            )}
          </CardTitle>
          <Button size="sm" onClick={() => setAddDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {addLabel}
          </Button>
        </CardHeader>
        <CardContent>
          {activeMachines.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <IconComponent className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>{emptyLabel}</p>
              <Button 
                variant="outline" 
                className="mt-4"
                onClick={() => setAddDialogOpen(true)}
              >
                {emptyAddLabel}
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {!isComputerContract && <TableHead className="w-12">SLA</TableHead>}
                  <TableHead>Validità</TableHead>
                  <TableHead>Modello</TableHead>
                  <TableHead>Matricola</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Proprietà</TableHead>
                  <TableHead>Sede</TableHead>
                  {!isComputerContract && (
                    <>
                      <TableHead className="text-right">Copie B/N</TableHead>
                      <TableHead className="text-right">Copie Colore</TableHead>
                      <TableHead className="text-right">Contatori</TableHead>
                    </>
                  )}
                  {isComputerContract && (
                    <>
                      <TableHead>Indirizzo Installazione</TableHead>
                      <TableHead className="text-center">Protezione</TableHead>
                    </>
                  )}
                  <TableHead className="w-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeMachines.map((cm) => (
                  <TableRow key={cm.id} className={cn(cm.is_primary && "bg-primary/5")}>
                    {!isComputerContract && (
                      <TableCell>
                        {cm.sla_enabled ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          <XCircle className="h-4 w-4 text-muted-foreground" />
                        )}
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {format(new Date(cm.start_date), "dd/MM/yy", { locale: it })}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {cm.is_primary && (
                            <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                          )}
                          <span className="font-medium">
                            {cm.machine?.brand} {cm.machine?.model}
                          </span>
                        </div>
                        <MachineAccessoriesSummary machineId={cm.machine_id} />
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {cm.machine?.serial_number}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {machineTypeLabels[cm.machine_type] || cm.machine_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={cm.ownership_type === 'client' ? 'secondary' : cm.ownership_type === 'bank' ? 'default' : 'outline'}
                        className="text-xs"
                      >
                        {OWNERSHIP_SHORT_LABELS[cm.ownership_type] || "CN Solution"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {cm.location_name && (
                        <div className="flex items-center gap-1 text-sm">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          {cm.location_name}
                        </div>
                      )}
                    </TableCell>
                    {!isComputerContract && (
                      <>
                        <TableCell className="text-right">
                          <div className="text-sm">
                            <span className="font-medium">{cm.included_copies_bw.toLocaleString()}</span>
                            <span className="text-muted-foreground text-xs ml-1">
                              (€{Number(cm.extra_copy_cost_bw).toFixed(4)})
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="text-sm">
                            <span className="font-medium">{cm.included_copies_color.toLocaleString()}</span>
                            <span className="text-muted-foreground text-xs ml-1">
                              (€{Number(cm.extra_copy_cost_color).toFixed(4)})
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="text-xs">
                            <div>B/N: {(cm.machine?.current_counter_bw || 0).toLocaleString()}</div>
                            <div>Col: {(cm.machine?.current_counter_color || 0).toLocaleString()}</div>
                          </div>
                        </TableCell>
                      </>
                    )}
                    {isComputerContract && (
                      <>
                        <TableCell>
                          {((cm.machine as any)?.installation_address || (cm.machine as any)?.installation_city) ? (
                            <div className="flex items-center gap-1 text-sm">
                              <MapPin className="h-3 w-3 text-muted-foreground" />
                              <span>
                                {(cm.machine as any)?.installation_address}
                                {(cm.machine as any)?.installation_city && `, ${(cm.machine as any).installation_city}`}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <AcronisBadge 
                            agents={acronisAgents} 
                            serialNumber={cm.machine?.serial_number}
                            acronisAgentId={(cm.machine as any)?.acronis_agent_id}
                          />
                        </TableCell>
                      </>
                    )}
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => navigate(`/macchine/${cm.machine_id}`)}>
                            <ExternalLink className="h-4 w-4 mr-2" />
                            {detailLabel}
                          </DropdownMenuItem>
                          {!cm.is_primary && (
                            <DropdownMenuItem onClick={() => handleSetPrimary(cm)}>
                              <Star className="h-4 w-4 mr-2" />
                              Imposta Primario
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => openReplaceDialog(cm)}>
                            <RefreshCw className="h-4 w-4 mr-2" />
                            Sostituisci
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleRemove(cm)}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Rimuovi
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {historyMachines.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <History className="h-5 w-5" />
              {historyLabel}
              <Badge variant="secondary">{historyMachines.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Periodo</TableHead>
                  <TableHead>Modello</TableHead>
                  <TableHead>Matricola</TableHead>
                  <TableHead>Motivo Sostituzione</TableHead>
                  <TableHead className="w-16"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyMachines.map((cm) => (
                  <TableRow key={cm.id} className="text-muted-foreground">
                    <TableCell>
                      {format(new Date(cm.start_date), "dd/MM/yy")} - {" "}
                      {cm.end_date && format(new Date(cm.end_date), "dd/MM/yy")}
                    </TableCell>
                    <TableCell>
                      {cm.machine?.brand} {cm.machine?.model}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {cm.machine?.serial_number}
                    </TableCell>
                    <TableCell>
                      {cm.replacement_reason || "-"}
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => navigate(`/macchine/${cm.machine_id}`)}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <AddMachineDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        contractId={contract.id}
        clientId={contract.client_id}
        existingMachineIds={existingMachineIds}
      />

      {machineToReplace && (
        <ReplaceMachineDialog
          open={replaceDialogOpen}
          onOpenChange={setReplaceDialogOpen}
          contractId={contract.id}
          clientId={contract.client_id}
          machineToReplace={machineToReplace}
          existingMachineIds={existingMachineIds}
        />
      )}
    </div>
  );
}
