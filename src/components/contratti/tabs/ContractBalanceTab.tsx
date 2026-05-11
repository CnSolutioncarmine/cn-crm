import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Receipt,
  Clock,
  FileText,
  Activity,
  Layers,
  CalendarCheck,
  FileSpreadsheet,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Contract } from "@/hooks/useContracts";
import { useFeeBillingRows } from "@/hooks/useFeeBillingRows";
import { useFreeBillingRows } from "@/hooks/useFreeBillingRows";
import { useContractServicePlanning } from "@/hooks/useContractServicePlanning";
import { useCopyCounterGroups } from "@/hooks/useCopyCounterGroups";
import { useContractDocuments } from "@/hooks/useContractDocuments";
import { differenceInMonths, format } from "date-fns";
import { it } from "date-fns/locale";
import { useMeterReadingsByMachine } from "@/hooks/useMeterReadings";

interface ContractBalanceTabProps {
  contract: Contract;
}

const formatCurrency = (value: number) => {
  return `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export function ContractBalanceTab({ contract }: ContractBalanceTabProps) {
  const [activeTab, setActiveTab] = useState("canoni");

  // Fetch all required data
  const { feeBillingRows, isLoading: feesLoading, totals: feeTotals } = useFeeBillingRows(contract.id);
  const { freeBillingRows, isLoading: freeLoading, total: freeTotal } = useFreeBillingRows(contract.id);
  const { data: plannings = [], isLoading: planningLoading } = useContractServicePlanning(contract.id);
  const { groups: counterGroups, isLoading: groupsLoading } = useCopyCounterGroups(contract.id);
  const { documents, isLoading: docsLoading } = useContractDocuments(contract.id);
  const { data: readings = [] } = useMeterReadingsByMachine(contract.machine_id);

  // Fetch tickets for cost calculation and activity log
  const { data: tickets = [], isLoading: ticketsLoading } = useQuery({
    queryKey: ["tickets", "contract_balance", contract.id],
    queryFn: async () => {
      if (!contract.machine_id) return [];
      
      const { data, error } = await supabase
        .from("tickets")
        .select("id, created_at, status, priority, description")
        .eq("machine_id", contract.machine_id)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
  });

  // Calculate aggregated metrics
  const monthsActive = Math.max(1, differenceInMonths(new Date(), new Date(contract.start_date)));
  const totalHours = tickets.length * 1.5;
  const laborCostPerHour = 35;

  // Revenue calculations
  const isFinancedContract = contract.contract_type === "noleggio_finanziato";
  const bankReceivedAmount = (contract as any).bank_received_amount || 0;
  const feeRevenue = isFinancedContract && bankReceivedAmount > 0 ? bankReceivedAmount : feeTotals.fee;
  const excessRevenue = readings.reduce((sum, r) => sum + (r.excess_cost || 0), 0);
  const planningRevenue = plannings.reduce((sum, p) => sum + (p.amount || 0), 0);
  const freeRevenue = freeTotal;
  const installationRevenue = contract.installation_cost || 0;
  const totalRevenue = feeRevenue + excessRevenue + planningRevenue + freeRevenue + installationRevenue;

  // Cost calculations
  const laborCost = totalHours * laborCostPerHour;
  const partsCost = tickets.length * 25;
  const totalCopiesBW = readings.reduce((sum, r) => sum + (r.delta_bw || 0), 0);
  const totalCopiesColor = readings.reduce((sum, r) => sum + (r.delta_color || 0), 0);
  const tonerCostPerBW = contract.toner_included ? 0.003 : 0;
  const tonerCostPerColor = contract.toner_included ? 0.02 : 0;
  const tonerCost = (totalCopiesBW * tonerCostPerBW) + (totalCopiesColor * tonerCostPerColor);
  const totalCosts = laborCost + partsCost + tonerCost;

  // Margin
  const margin = totalRevenue - totalCosts;

  // Fee billing status aggregation
  const feesByStatus = {
    invoiced: feeBillingRows.filter(r => r.status === 'invoiced').reduce((sum, r) => sum + (r.fee_amount || 0), 0),
    draft: feeBillingRows.filter(r => r.status === 'draft').reduce((sum, r) => sum + (r.fee_amount || 0), 0),
    cancelled: feeBillingRows.filter(r => r.status === 'cancelled').reduce((sum, r) => sum + (r.fee_amount || 0), 0),
  };

  const servicesByStatus = {
    invoiced: feeBillingRows.filter(r => r.status === 'invoiced').reduce((sum, r) => sum + (r.service_amount || 0), 0),
    draft: feeBillingRows.filter(r => r.status === 'draft').reduce((sum, r) => sum + (r.service_amount || 0), 0),
  };

  const financialByStatus = {
    invoiced: feeBillingRows.filter(r => r.status === 'invoiced').reduce((sum, r) => sum + (r.financial_amount || 0), 0),
    draft: feeBillingRows.filter(r => r.status === 'draft').reduce((sum, r) => sum + (r.financial_amount || 0), 0),
  };

  // Planning status aggregation
  const planningByStatus = {
    billed: plannings.filter(p => p.billing_status === 'billed').reduce((sum, p) => sum + (p.amount || 0), 0),
    toBill: plannings.filter(p => p.billing_status === 'to_bill').reduce((sum, p) => sum + (p.amount || 0), 0),
    pending: plannings.filter(p => p.billing_status === 'pending').reduce((sum, p) => sum + (p.amount || 0), 0),
  };

  // Total addebiti/fatturato/da elaborare
  const feeTotalForAddebiti = isFinancedContract && bankReceivedAmount > 0 ? 0 : (feesByStatus.invoiced + feesByStatus.draft);
  const totalAddebiti = feeTotalForAddebiti + planningByStatus.billed + planningByStatus.toBill + planningByStatus.pending + freeTotal + (isFinancedContract && bankReceivedAmount > 0 ? bankReceivedAmount : 0);
  const totalFatturato = (isFinancedContract && bankReceivedAmount > 0 ? 0 : feesByStatus.invoiced) + planningByStatus.billed;
  const totalDaElaborare = (isFinancedContract && bankReceivedAmount > 0 ? 0 : feesByStatus.draft) + planningByStatus.toBill + planningByStatus.pending;
  const totalAbbonato = 0;
  const totalFatturatoEsternamente = isFinancedContract && bankReceivedAmount > 0 ? (feesByStatus.invoiced + feesByStatus.draft) : 0;

  const isLoading = feesLoading || freeLoading || planningLoading || groupsLoading || docsLoading || ticketsLoading;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-12" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary - Main KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-800">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Ricavi
            </div>
            <div className="text-2xl font-bold text-emerald-600">
              {formatCurrency(totalRevenue)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <TrendingDown className="h-4 w-4 text-red-600" />
              Costi
            </div>
            <div className="text-2xl font-bold text-red-600">
              {formatCurrency(totalCosts)}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <DollarSign className="h-4 w-4 text-blue-600" />
              Utile
            </div>
            <div className={`text-2xl font-bold ${margin >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
              {formatCurrency(margin)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats Row */}
      <div className="grid grid-cols-5 gap-2">
        <Card className="bg-muted/50">
          <CardContent className="py-3 text-center">
            <div className="text-xs text-muted-foreground">Addebiti</div>
            <div className="font-semibold">{formatCurrency(totalAddebiti)}</div>
          </CardContent>
        </Card>
        <Card className="bg-muted/50">
          <CardContent className="py-3 text-center">
            <div className="text-xs text-muted-foreground">Fatturati</div>
            <div className="font-semibold text-emerald-600">{formatCurrency(totalFatturato)}</div>
          </CardContent>
        </Card>
        <Card className="bg-muted/50">
          <CardContent className="py-3 text-center">
            <div className="text-xs text-muted-foreground">Da Elaborare</div>
            <div className="font-semibold text-amber-600">{formatCurrency(totalDaElaborare)}</div>
          </CardContent>
        </Card>
        <Card className="bg-muted/50">
          <CardContent className="py-3 text-center">
            <div className="text-xs text-muted-foreground">Abbonati</div>
            <div className="font-semibold">{formatCurrency(totalAbbonato)}</div>
          </CardContent>
        </Card>
        <Card className="bg-muted/50">
          <CardContent className="py-3 text-center">
            <div className="text-xs text-muted-foreground">Fatt. Estern.</div>
            <div className="font-semibold">{formatCurrency(totalFatturatoEsternamente)}</div>
          </CardContent>
        </Card>
      </div>

      {/* Sub-tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="canoni" className="flex items-center gap-1">
            <Receipt className="h-4 w-4" />
            <span className="hidden sm:inline">Canoni</span>
          </TabsTrigger>
          <TabsTrigger value="costi-copia" className="flex items-center gap-1">
            <Layers className="h-4 w-4" />
            <span className="hidden sm:inline">Costi Copia</span>
          </TabsTrigger>
          <TabsTrigger value="servizi" className="flex items-center gap-1">
            <CalendarCheck className="h-4 w-4" />
            <span className="hidden sm:inline">Servizi</span>
          </TabsTrigger>
          <TabsTrigger value="righe-libere" className="flex items-center gap-1">
            <FileSpreadsheet className="h-4 w-4" />
            <span className="hidden sm:inline">Righe Libere</span>
          </TabsTrigger>
          <TabsTrigger value="log" className="flex items-center gap-1">
            <Activity className="h-4 w-4" />
            <span className="hidden sm:inline">Log</span>
          </TabsTrigger>
          <TabsTrigger value="documenti" className="flex items-center gap-1">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Documenti</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab Canoni */}
        <TabsContent value="canoni" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {isFinancedContract && bankReceivedAmount > 0 ? "Riepilogo Ricavi" : "Totali Canoni"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Totale</TableHead>
                    <TableHead className="text-right">Fatturato</TableHead>
                    <TableHead className="text-right">Da Elaborare</TableHead>
                    <TableHead className="text-right">Abbonato</TableHead>
                    <TableHead className="text-right">Fatt. Estern.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isFinancedContract && bankReceivedAmount > 0 && (
                    <TableRow className="bg-primary/5">
                      <TableCell className="font-medium">Importo Banca</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(bankReceivedAmount)}</TableCell>
                      <TableCell className="text-right text-emerald-600">{formatCurrency(bankReceivedAmount)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                      <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                    </TableRow>
                  )}
                  <TableRow className={isFinancedContract && bankReceivedAmount > 0 ? "" : "font-semibold bg-muted/50"}>
                    <TableCell>{isFinancedContract && bankReceivedAmount > 0 ? "Canoni (fatt. dalla banca)" : "TOTALI"}</TableCell>
                    <TableCell className="text-right">{formatCurrency(feeTotals.fee)}</TableCell>
                    <TableCell className="text-right text-emerald-600">
                      {formatCurrency(isFinancedContract && bankReceivedAmount > 0 ? 0 : feesByStatus.invoiced)}
                    </TableCell>
                    <TableCell className="text-right text-amber-600">
                      {formatCurrency(isFinancedContract && bankReceivedAmount > 0 ? 0 : feesByStatus.draft)}
                    </TableCell>
                    <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                    <TableCell className="text-right">
                      {formatCurrency(isFinancedContract && bankReceivedAmount > 0 ? feeTotals.fee : 0)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-6">Servizi</TableCell>
                    <TableCell className="text-right">{formatCurrency(feeTotals.service)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(servicesByStatus.invoiced)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(servicesByStatus.draft)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="pl-6">Finanziari</TableCell>
                    <TableCell className="text-right">{formatCurrency(feeTotals.financial)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(financialByStatus.invoiced)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(financialByStatus.draft)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(0)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              {feeBillingRows.length === 0 && !bankReceivedAmount && (
                <div className="text-center py-8 text-muted-foreground">
                  Nessun canone registrato
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Costi Copia */}
        <TabsContent value="costi-copia" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Gruppi Contatori Copia</CardTitle>
            </CardHeader>
            <CardContent>
              {counterGroups.length > 0 ? (
                <div className="space-y-4">
                  {counterGroups.map(group => (
                    <Card key={group.id} className="bg-muted/30">
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{group.name}</div>
                            <div className="text-sm text-muted-foreground">
                              Tipo: {group.counter_type === 'bw' ? 'Bianco/Nero' : 'Colore'} | 
                              Frequenza: {group.billing_frequency}
                            </div>
                          </div>
                          <Badge variant="outline">
                            {group.threshold_type}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Nessun gruppo contatori configurato
                </div>
              )}

              {/* Copy costs summary */}
              <div className="mt-6 pt-4 border-t">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 bg-muted/30 rounded">
                    <div className="text-sm text-muted-foreground">Copie B/N</div>
                    <div className="text-xl font-semibold">{totalCopiesBW.toLocaleString("it-IT")}</div>
                  </div>
                  <div className="text-center p-4 bg-muted/30 rounded">
                    <div className="text-sm text-muted-foreground">Copie Colore</div>
                    <div className="text-xl font-semibold">{totalCopiesColor.toLocaleString("it-IT")}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Servizi Pianificati */}
        <TabsContent value="servizi" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Servizi Pianificati</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 mb-6">
                <Card className="bg-emerald-50 dark:bg-emerald-950/30">
                  <CardContent className="py-3 text-center">
                    <div className="text-xs text-muted-foreground">Fatturati</div>
                    <div className="font-semibold text-emerald-600">{formatCurrency(planningByStatus.billed)}</div>
                    <div className="text-xs text-muted-foreground">
                      {plannings.filter(p => p.billing_status === 'billed').length} servizi
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-amber-50 dark:bg-amber-950/30">
                  <CardContent className="py-3 text-center">
                    <div className="text-xs text-muted-foreground">Da Fatturare</div>
                    <div className="font-semibold text-amber-600">{formatCurrency(planningByStatus.toBill)}</div>
                    <div className="text-xs text-muted-foreground">
                      {plannings.filter(p => p.billing_status === 'to_bill').length} servizi
                    </div>
                  </CardContent>
                </Card>
                <Card className="bg-muted/50">
                  <CardContent className="py-3 text-center">
                    <div className="text-xs text-muted-foreground">In Attesa</div>
                    <div className="font-semibold">{formatCurrency(planningByStatus.pending)}</div>
                    <div className="text-xs text-muted-foreground">
                      {plannings.filter(p => p.billing_status === 'pending').length} servizi
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="text-center p-4 border rounded bg-muted/20">
                <div className="text-sm text-muted-foreground">Totale Servizi Pianificati</div>
                <div className="text-2xl font-bold">{formatCurrency(planningRevenue)}</div>
              </div>

              {plannings.length === 0 && (
                <div className="text-center py-4 text-muted-foreground">
                  Nessun servizio pianificato
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Righe Libere */}
        <TabsContent value="righe-libere" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Righe Fatturazione Libere</CardTitle>
            </CardHeader>
            <CardContent>
              {freeBillingRows.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrizione</TableHead>
                      <TableHead>Periodo</TableHead>
                      <TableHead>Stato</TableHead>
                      <TableHead className="text-right">Importo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {freeBillingRows.slice(0, 5).map(row => (
                      <TableRow key={row.id}>
                        <TableCell>{row.description || row.article_description || '-'}</TableCell>
                        <TableCell>
                          {row.period_from && row.period_to 
                            ? `${format(new Date(row.period_from), 'dd/MM/yy', { locale: it })} - ${format(new Date(row.period_to), 'dd/MM/yy', { locale: it })}`
                            : '-'
                          }
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.status === 'invoiced' ? 'default' : 'secondary'}>
                            {row.status === 'invoiced' ? 'Fatturato' : row.status === 'draft' ? 'Bozza' : row.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(row.total_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Nessuna riga libera registrata
                </div>
              )}

              {freeBillingRows.length > 0 && (
                <div className="mt-4 pt-4 border-t flex justify-between items-center">
                  <span className="font-medium">Totale Righe Libere</span>
                  <span className="text-xl font-bold">{formatCurrency(freeTotal)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Log e Attività */}
        <TabsContent value="log" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Log e Attività</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Tickets summary */}
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded">
                  <div className="flex items-center gap-3">
                    <Activity className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="font-medium">Ticket Assistenza</div>
                      <div className="text-sm text-muted-foreground">{tickets.length} ticket totali</div>
                    </div>
                  </div>
                  <Badge variant="outline">{totalHours}h stimate</Badge>
                </div>

                {/* Readings summary */}
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <div className="font-medium">Letture Contatori</div>
                      <div className="text-sm text-muted-foreground">{readings.length} letture registrate</div>
                    </div>
                  </div>
                </div>

                {/* Recent tickets */}
                {tickets.length > 0 && (
                  <div className="mt-4">
                    <div className="text-sm font-medium mb-2">Ultimi Ticket</div>
                    <div className="space-y-2">
                      {tickets.slice(0, 5).map(ticket => (
                        <div key={ticket.id} className="flex items-center justify-between py-2 border-b last:border-0">
                          <div className="text-sm">
                            {ticket.description?.substring(0, 50) || 'Ticket'}{ticket.description && ticket.description.length > 50 ? '...' : ''}
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {ticket.status}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(ticket.created_at), 'dd/MM/yy', { locale: it })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Documenti */}
        <TabsContent value="documenti" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Documenti Contratto</CardTitle>
            </CardHeader>
            <CardContent>
              {documents.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Numero</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">Totale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {documents.map(doc => (
                      <TableRow key={doc.id}>
                        <TableCell>{doc.doc_type_name || doc.doc_type_code || '-'}</TableCell>
                        <TableCell>{doc.doc_number || '-'}</TableCell>
                        <TableCell>
                          {doc.doc_date 
                            ? format(new Date(doc.doc_date), 'dd/MM/yyyy', { locale: it })
                            : '-'
                          }
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {doc.doc_total ? formatCurrency(doc.doc_total) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Nessun documento registrato
                </div>
              )}

              {documents.length > 0 && (
                <div className="mt-4 pt-4 border-t text-sm text-muted-foreground text-center">
                  {documents.length} documenti totali
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
