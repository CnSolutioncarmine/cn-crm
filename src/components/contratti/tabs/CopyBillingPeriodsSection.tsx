import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useCopyBillingPeriods, 
  useGenerateBillingPeriods, 
  useCloseBillingPeriod,
  useDeleteBillingPeriods,
  BillingFrequency,
  CopyBillingPeriod
} from "@/hooks/useCopyBillingPeriods";
import { ContractMachine } from "@/hooks/useContractMachines";
import { Contract } from "@/hooks/useContracts";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Calculator, 
  Plus, 
  Lock, 
  Trash2, 
  FileText, 
  Loader2,
  CheckCircle2,
  Clock,
  Receipt
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CopyBillingPeriodsSectionProps {
  contract: Contract;
  contractMachines: ContractMachine[];
}

const frequencyLabels: Record<string, string> = {
  monthly: "Mensile",
  bimonthly: "Bimestrale",
  quarterly: "Trimestrale",
  semiannual: "Semestrale",
  annual: "Annuale",
};

const statusConfig = {
  open: { label: "Aperto", icon: Clock, className: "bg-blue-100 text-blue-800" },
  closed: { label: "Chiuso", icon: CheckCircle2, className: "bg-green-100 text-green-800" },
  invoiced: { label: "Fatturato", icon: Receipt, className: "bg-purple-100 text-purple-800" },
};

export function CopyBillingPeriodsSection({ contract, contractMachines }: CopyBillingPeriodsSectionProps) {
  const { data: periods, isLoading } = useCopyBillingPeriods(contract.id);
  const generatePeriods = useGenerateBillingPeriods();
  const closePeriod = useCloseBillingPeriod();
  const deletePeriods = useDeleteBillingPeriods();

  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<CopyBillingPeriod | null>(null);
  const [selectedMachineId, setSelectedMachineId] = useState("");
  const [frequency, setFrequency] = useState<BillingFrequency>("monthly");
  const [closeCounters, setCloseCounters] = useState({ bw: 0, color: 0 });

  const activeMachines = contractMachines.filter(m => !m.end_date);

  const handleGenerate = async () => {
    const machine = contractMachines.find(m => m.machine_id === selectedMachineId);
    if (!machine) return;

    await generatePeriods.mutateAsync({
      contractId: contract.id,
      machineId: selectedMachineId,
      contractMachineId: machine.id,
      startDate: contract.start_date,
      endDate: contract.end_date,
      frequency: frequency as any,
      includedCopiesBw: machine.included_copies_bw,
      includedCopiesColor: machine.included_copies_color,
      extraCostBw: machine.extra_copy_cost_bw,
      extraCostColor: machine.extra_copy_cost_color,
      initialCounterBw: machine.machine?.current_counter_bw || 0,
      initialCounterColor: machine.machine?.current_counter_color || 0,
    });

    setGenerateDialogOpen(false);
  };

  const handleClose = async () => {
    if (!selectedPeriod) return;

    await closePeriod.mutateAsync({
      id: selectedPeriod.id,
      contractId: contract.id as string,
      counterEndBw: closeCounters.bw,
      counterEndColor: closeCounters.color,
      copyRollover: (contract as any).copy_rollover || false,
    });

    setCloseDialogOpen(false);
    setSelectedPeriod(null);
  };

  const openClosePeriod = (period: CopyBillingPeriod) => {
    setSelectedPeriod(period);
    setCloseCounters({
      bw: period.counter_end_bw || period.counter_start_bw,
      color: period.counter_end_color || period.counter_start_color,
    });
    setCloseDialogOpen(true);
  };

  const handleDeletePeriods = async (machineId: string) => {
    if (!confirm("Eliminare tutti i periodi aperti per questa macchina?")) return;
    await deletePeriods.mutateAsync({ contractId: contract.id, machineId });
  };

  // Group periods by machine
  const periodsByMachine = periods?.reduce((acc, period) => {
    const machineId = period.machine_id || "unknown";
    if (!acc[machineId]) acc[machineId] = [];
    acc[machineId].push(period);
    return acc;
  }, {} as Record<string, CopyBillingPeriod[]>) || {};

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          Righe Fatturazione Costi Copia
        </CardTitle>
        <Button size="sm" onClick={() => setGenerateDialogOpen(true)} disabled={activeMachines.length === 0}>
          <Plus className="h-4 w-4 mr-2" />
          Genera Periodi
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : !periods || periods.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nessun periodo di fatturazione copie.</p>
            <p className="text-sm">Clicca "Genera Periodi" per creare i periodi in base alla frequenza contratto.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(periodsByMachine).map(([machineId, machinePeriods]) => {
              const machine = machinePeriods[0]?.machine;
              const hasOpenPeriods = machinePeriods.some(p => p.status === "open");

              return (
                <div key={machineId} className="border rounded-lg">
                  <div className="bg-muted/50 px-4 py-2 flex items-center justify-between rounded-t-lg">
                    <div>
                      <span className="font-medium">{machine?.brand} {machine?.model}</span>
                      <span className="text-muted-foreground ml-2">({machine?.serial_number})</span>
                    </div>
                    {hasOpenPeriods && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeletePeriods(machineId)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Elimina aperti
                      </Button>
                    )}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">#</TableHead>
                        <TableHead>Periodo</TableHead>
                        <TableHead className="text-right">B/N Prod.</TableHead>
                        <TableHead className="text-right">B/N Incl.</TableHead>
                        <TableHead className="text-right">B/N Ecc.</TableHead>
                        <TableHead className="text-right">Col. Prod.</TableHead>
                        <TableHead className="text-right">Col. Incl.</TableHead>
                        <TableHead className="text-right">Col. Ecc.</TableHead>
                        <TableHead className="text-right">Totale €</TableHead>
                        <TableHead className="text-center">Stato</TableHead>
                        <TableHead className="w-20"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {machinePeriods.map((period) => {
                        const StatusIcon = statusConfig[period.status].icon;
                        return (
                          <TableRow key={period.id}>
                            <TableCell className="font-medium">{period.period_number}</TableCell>
                            <TableCell>
                              {format(new Date(period.period_start), "dd/MM/yy", { locale: it })}
                              {" - "}
                              {format(new Date(period.period_end), "dd/MM/yy", { locale: it })}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {period.copies_produced_bw.toLocaleString("it-IT")}
                            </TableCell>
                            <TableCell className="text-right font-mono text-muted-foreground">
                              {period.copies_included_bw.toLocaleString("it-IT")}
                              {period.rollover_in_bw > 0 && (
                                <span className="text-xs text-green-600 ml-1">
                                  +{period.rollover_in_bw}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className={cn(
                              "text-right font-mono",
                              period.copies_excess_bw > 0 && "text-orange-600 font-medium"
                            )}>
                              {period.copies_excess_bw.toLocaleString("it-IT")}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {period.copies_produced_color.toLocaleString("it-IT")}
                            </TableCell>
                            <TableCell className="text-right font-mono text-muted-foreground">
                              {period.copies_included_color.toLocaleString("it-IT")}
                              {period.rollover_in_color > 0 && (
                                <span className="text-xs text-green-600 ml-1">
                                  +{period.rollover_in_color}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className={cn(
                              "text-right font-mono",
                              period.copies_excess_color > 0 && "text-orange-600 font-medium"
                            )}>
                              {period.copies_excess_color.toLocaleString("it-IT")}
                            </TableCell>
                            <TableCell className={cn(
                              "text-right font-mono font-medium",
                              period.total_cost > 0 && "text-primary"
                            )}>
                              € {Number(period.total_cost).toFixed(2)}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge className={statusConfig[period.status].className}>
                                <StatusIcon className="h-3 w-3 mr-1" />
                                {statusConfig[period.status].label}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {period.status === "open" && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openClosePeriod(period)}
                                >
                                  <Lock className="h-4 w-4" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Generate Periods Dialog */}
      <Dialog open={generateDialogOpen} onOpenChange={setGenerateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Genera Periodi di Fatturazione</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Macchina</Label>
              <Select value={selectedMachineId} onValueChange={setSelectedMachineId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona macchina..." />
                </SelectTrigger>
                <SelectContent>
                  {activeMachines.map((m) => (
                    <SelectItem key={m.machine_id} value={m.machine_id}>
                      {m.machine?.brand} {m.machine?.model} - {m.machine?.serial_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Frequenza Fatturazione</Label>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as BillingFrequency)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(frequencyLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-muted-foreground">
              Verranno generati periodi dal {format(new Date(contract.start_date), "dd/MM/yyyy")} al{" "}
              {format(new Date(contract.end_date), "dd/MM/yyyy")}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerateDialogOpen(false)}>Annulla</Button>
            <Button 
              onClick={handleGenerate} 
              disabled={!selectedMachineId || generatePeriods.isPending}
            >
              {generatePeriods.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Genera
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Period Dialog */}
      <Dialog open={closeDialogOpen} onOpenChange={setCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chiudi Periodo</DialogTitle>
          </DialogHeader>
          {selectedPeriod && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-sm text-muted-foreground">Periodo</p>
                <p className="font-medium">
                  {format(new Date(selectedPeriod.period_start), "dd/MM/yyyy")} -{" "}
                  {format(new Date(selectedPeriod.period_end), "dd/MM/yyyy")}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contatore B/N Finale</Label>
                  <Input
                    type="number"
                    min={selectedPeriod.counter_start_bw}
                    value={closeCounters.bw}
                    onChange={(e) => setCloseCounters({ ...closeCounters, bw: Number(e.target.value) })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Iniziale: {selectedPeriod.counter_start_bw.toLocaleString("it-IT")}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>Contatore Colore Finale</Label>
                  <Input
                    type="number"
                    min={selectedPeriod.counter_start_color}
                    value={closeCounters.color}
                    onChange={(e) => setCloseCounters({ ...closeCounters, color: Number(e.target.value) })}
                  />
                  <p className="text-xs text-muted-foreground">
                    Iniziale: {selectedPeriod.counter_start_color.toLocaleString("it-IT")}
                  </p>
                </div>
              </div>
              {(contract as any).copy_rollover && (
                <p className="text-sm text-green-600">
                  ✓ Rollover copie attivo: le copie non utilizzate verranno trasferite al periodo successivo.
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseDialogOpen(false)}>Annulla</Button>
            <Button onClick={handleClose} disabled={closePeriod.isPending}>
              {closePeriod.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Chiudi Periodo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
