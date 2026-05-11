import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight, Activity, Filter, BarChart3, TrendingUp, Minus, AlertCircle } from "lucide-react";
import { useCopyBillingPeriods } from "@/hooks/useCopyBillingPeriods";
import { useContractMachines } from "@/hooks/useContractMachines";
import { useMeterReadingsByMachine } from "@/hooks/useMeterReadings";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ContractReadingsTabProps {
  contractId: string;
}

export function ContractReadingsTab({ contractId }: ContractReadingsTabProps) {
  const { data: billingPeriods = [], isLoading: periodsLoading } = useCopyBillingPeriods(contractId);
  const { data: contractMachines = [], isLoading: machinesLoading } = useContractMachines(contractId);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [expandedMachine, setExpandedMachine] = useState<string | null>(null);
  const [expandedCounter, setExpandedCounter] = useState<string | null>(null);

  // Get the first machine's ID for fetching meter readings
  const primaryMachineId = contractMachines[0]?.machine?.id || null;
  const { data: meterReadings = [], isLoading: readingsLoading } = useMeterReadingsByMachine(primaryMachineId);

  const isLoading = periodsLoading || machinesLoading || readingsLoading;

  const formatDate = (date: string | null) => {
    if (!date) return '-';
    return format(new Date(date), 'dd/MM/yyyy', { locale: it });
  };

  // Group billing periods by machine
  const periodsByMachine = billingPeriods.reduce((acc, period) => {
    const machineId = period.machine_id || 'unknown';
    if (!acc[machineId]) {
      acc[machineId] = {
        bw: [],
        color: [],
      };
    }
    if (period.counter_start_bw !== null || period.counter_end_bw !== null) {
      acc[machineId].bw.push(period);
    }
    if (period.counter_start_color !== null || period.counter_end_color !== null) {
      acc[machineId].color.push(period);
    }
    return acc;
  }, {} as Record<string, { bw: typeof billingPeriods; color: typeof billingPeriods }>);

  const hasBillingPeriods = Object.keys(periodsByMachine).length > 0;

  const getReadingTypeBadge = (type: string) => {
    switch (type) {
      case 'counter':
        return <Badge variant="default" className="bg-green-500">Lett. Contatore</Badge>;
      case 'estimated':
        return <Badge variant="secondary">Lett. Stimata</Badge>;
      case 'average':
        return <Badge variant="outline">Lett. Media</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  const getSourceBadge = (source: string) => {
    switch (source) {
      case 'installazione':
        return <Badge variant="default" className="bg-blue-500">Installazione</Badge>;
      case 'mps':
        return <Badge variant="default" className="bg-green-500">MPS</Badge>;
      case 'manuale':
        return <Badge variant="secondary">Manuale</Badge>;
      default:
        return <Badge variant="outline">{source}</Badge>;
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Letture Contratto
        </CardTitle>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <Label className="text-sm">Dal:</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[140px]"
              />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-sm">Al:</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[140px]"
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {contractMachines.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              Nessuna macchina associata al contratto
            </div>
          ) : !hasBillingPeriods ? (
            // Show raw meter readings when no billing periods exist
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border">
                <div className="flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-500" />
                  <div>
                    <p className="font-medium">Periodi di fatturazione non generati</p>
                    <p className="text-sm text-muted-foreground">
                      Mostrando le letture grezze dalla tabella contatori. 
                      Per generare i periodi vai al tab "Fatturazione Copie".
                    </p>
                  </div>
                </div>
              </div>

              {meterReadings.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nessuna lettura registrata per questa macchina</p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Data Lettura</TableHead>
                        <TableHead>Fonte</TableHead>
                        <TableHead className="text-right">Contatore B/N</TableHead>
                        <TableHead className="text-right">Contatore Colore</TableHead>
                        <TableHead className="text-right">Delta B/N</TableHead>
                        <TableHead className="text-right">Delta Colore</TableHead>
                        <TableHead className="text-right">Eccedenza</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {meterReadings.slice(0, 20).map((reading) => (
                        <TableRow key={reading.id}>
                          <TableCell>
                            {formatDate(reading.reading_date)}
                          </TableCell>
                          <TableCell>
                            {getSourceBadge(reading.source)}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {reading.counter_bw.toLocaleString("it-IT")}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {(reading.counter_color || 0).toLocaleString("it-IT")}
                          </TableCell>
                          <TableCell className="text-right">
                            {reading.delta_bw ? (
                              <span className="flex items-center justify-end gap-1">
                                {reading.delta_bw > 0 ? (
                                  <TrendingUp className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Minus className="h-3 w-3 text-muted-foreground" />
                                )}
                                {reading.delta_bw.toLocaleString("it-IT")}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {reading.delta_color ? (
                              <span className="flex items-center justify-end gap-1">
                                {reading.delta_color > 0 ? (
                                  <TrendingUp className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Minus className="h-3 w-3 text-muted-foreground" />
                                )}
                                {reading.delta_color.toLocaleString("it-IT")}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {reading.excess_cost && reading.excess_cost > 0 ? (
                              <span className="text-amber-600 font-medium">
                                € {reading.excess_cost.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell>
                            {reading.billed ? (
                              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600">
                                Fatturata
                              </Badge>
                            ) : reading.excess_cost && reading.excess_cost > 0 ? (
                              <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
                                Da fatturare
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-muted-foreground">
                                OK
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          ) : (
            // Show billing periods grouped by machine
            contractMachines.map((cm) => {
              const machine = cm.machine;
              if (!machine) return null;
              
              const machinePeriods = periodsByMachine[machine.id] || { bw: [], color: [] };
              const isExpanded = expandedMachine === machine.id;

              return (
                <Collapsible
                  key={cm.id}
                  open={isExpanded}
                  onOpenChange={() => setExpandedMachine(isExpanded ? null : machine.id)}
                >
                  <div className="border rounded-lg">
                    <CollapsibleTrigger className="w-full p-4 flex items-center gap-4 hover:bg-muted/50">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <div className="flex-1 grid grid-cols-5 gap-4 text-left">
                        <div>
                          <span className="text-xs text-muted-foreground">Modello</span>
                          <p className="font-medium">{machine.brand} {machine.model}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Matricola</span>
                          <p className="font-mono text-sm">{machine.serial_number}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Denominazione</span>
                          <p className="text-sm">{cm.location_name || '-'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Letture B/N</span>
                          <p className="text-sm">{machinePeriods.bw.length}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Letture Colore</span>
                          <p className="text-sm">{machinePeriods.color.length}</p>
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <div className="border-t px-4 py-4 space-y-4">
                        {/* B/N Counter */}
                        {machinePeriods.bw.length > 0 && (
                          <Collapsible
                            open={expandedCounter === `${machine.id}-bw`}
                            onOpenChange={() => setExpandedCounter(
                              expandedCounter === `${machine.id}-bw` ? null : `${machine.id}-bw`
                            )}
                          >
                            <CollapsibleTrigger className="w-full flex items-center gap-2 p-2 hover:bg-muted/30 rounded">
                              {expandedCounter === `${machine.id}-bw` ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                              <Badge variant="secondary">Copie B/N</Badge>
                              <span className="text-sm text-muted-foreground">
                                ({machinePeriods.bw.length} periodi)
                              </span>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <div className="mt-2 border rounded-lg overflow-x-auto">
                                <Table>
                                  <TableHeader>
                                    <TableRow className="bg-muted/50 text-xs">
                                      <TableHead>Periodo dal</TableHead>
                                      <TableHead>Periodo al</TableHead>
                                      <TableHead>Data Lett. I.P.</TableHead>
                                      <TableHead className="text-right">Lettura I.P.</TableHead>
                                      <TableHead>Tipo Lett. I.P.</TableHead>
                                      <TableHead>Data Lett. F.P.</TableHead>
                                      <TableHead className="text-right">Lettura F.P.</TableHead>
                                      <TableHead>Tipo lett. F.P.</TableHead>
                                      <TableHead className="text-right">Scatti</TableHead>
                                      <TableHead className="text-right">Cp Sconto</TableHead>
                                      <TableHead className="text-right">Cp Periodo</TableHead>
                                      <TableHead className="text-right">Media Gi.</TableHead>
                                      <TableHead>Note</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {machinePeriods.bw.map((period) => (
                                      <TableRow key={`${period.id}-bw`} className="text-sm">
                                        <TableCell>{formatDate(period.period_start)}</TableCell>
                                        <TableCell>{formatDate(period.period_end)}</TableCell>
                                        <TableCell>{formatDate(period.period_start)}</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.counter_start_bw?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell>{getReadingTypeBadge('counter')}</TableCell>
                                        <TableCell>{formatDate(period.period_end)}</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.counter_end_bw?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell>{getReadingTypeBadge('counter')}</TableCell>
                                        <TableCell className="text-right font-mono">0</TableCell>
                                        <TableCell className="text-right font-mono">0</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.copies_produced_bw?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell className="text-right font-mono">
                                          {((period.copies_produced_bw || 0) / 30).toFixed(2)}
                                        </TableCell>
                                        <TableCell className="max-w-[100px] truncate">-</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                        )}

                        {/* Color Counter */}
                        {machinePeriods.color.length > 0 && (
                          <Collapsible
                            open={expandedCounter === `${machine.id}-color`}
                            onOpenChange={() => setExpandedCounter(
                              expandedCounter === `${machine.id}-color` ? null : `${machine.id}-color`
                            )}
                          >
                            <CollapsibleTrigger className="w-full flex items-center gap-2 p-2 hover:bg-muted/30 rounded">
                              {expandedCounter === `${machine.id}-color` ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                              <Badge className="bg-cyan-500">Copie Colore</Badge>
                              <span className="text-sm text-muted-foreground">
                                ({machinePeriods.color.length} periodi)
                              </span>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <div className="mt-2 border rounded-lg overflow-x-auto">
                                <Table>
                                  <TableHeader>
                                    <TableRow className="bg-muted/50 text-xs">
                                      <TableHead>Periodo dal</TableHead>
                                      <TableHead>Periodo al</TableHead>
                                      <TableHead>Data Lett. I.P.</TableHead>
                                      <TableHead className="text-right">Lettura I.P.</TableHead>
                                      <TableHead>Tipo Lett. I.P.</TableHead>
                                      <TableHead>Data Lett. F.P.</TableHead>
                                      <TableHead className="text-right">Lettura F.P.</TableHead>
                                      <TableHead>Tipo lett. F.P.</TableHead>
                                      <TableHead className="text-right">Scatti</TableHead>
                                      <TableHead className="text-right">Cp Sconto</TableHead>
                                      <TableHead className="text-right">Cp Periodo</TableHead>
                                      <TableHead className="text-right">Media Gi.</TableHead>
                                      <TableHead>Note</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {machinePeriods.color.map((period) => (
                                      <TableRow key={`${period.id}-color`} className="text-sm">
                                        <TableCell>{formatDate(period.period_start)}</TableCell>
                                        <TableCell>{formatDate(period.period_end)}</TableCell>
                                        <TableCell>{formatDate(period.period_start)}</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.counter_start_color?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell>{getReadingTypeBadge('counter')}</TableCell>
                                        <TableCell>{formatDate(period.period_end)}</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.counter_end_color?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell>{getReadingTypeBadge('counter')}</TableCell>
                                        <TableCell className="text-right font-mono">0</TableCell>
                                        <TableCell className="text-right font-mono">0</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {period.copies_produced_color?.toLocaleString() || 0}
                                        </TableCell>
                                        <TableCell className="text-right font-mono">
                                          {((period.copies_produced_color || 0) / 30).toFixed(2)}
                                        </TableCell>
                                        <TableCell className="max-w-[100px] truncate">-</TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </CollapsibleContent>
                          </Collapsible>
                        )}

                        {machinePeriods.bw.length === 0 && machinePeriods.color.length === 0 && (
                          <div className="text-center text-muted-foreground py-4">
                            Nessuna lettura registrata per questa macchina
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
