import { useState } from "react";
import { useBillingPredictions, useBillingPredictionStats, BillingPrediction } from "@/hooks/useBillingPredictions";
import { BillingKPICards } from "@/components/billing-dashboard/BillingKPICards";
import { BillingPredictionsList } from "@/components/billing-dashboard/BillingPredictionsList";
import { BillingDetailSheet } from "@/components/billing-dashboard/BillingDetailSheet";
import { BillingTrendChart } from "@/components/billing-dashboard/BillingTrendChart";
import { BillingAlertsWidget } from "@/components/billing-dashboard/BillingAlertsWidget";
import { BillingQuickReadingDialog } from "@/components/billing-dashboard/BillingQuickReadingDialog";
import { GenerateInvoicesDialog } from "@/components/fatturazione/GenerateInvoicesDialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RefreshCcw, Download, Receipt, CalendarIcon, TrendingUp, FileText, BarChart3, AlertTriangle, CheckCircle2, Activity } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useInvoices } from "@/hooks/useInvoices";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";

export default function BillingDashboardUnified() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: predictions = [], isLoading, isRefetching } = useBillingPredictions();
  const stats = useBillingPredictionStats();
  const { data: invoices = [], isLoading: isLoadingInvoices } = useInvoices();
  
  const [selectedPrediction, setSelectedPrediction] = useState<BillingPrediction | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [readingDialogOpen, setReadingDialogOpen] = useState(false);
  const [selectedMachineForReading, setSelectedMachineForReading] = useState<{
    machineId: string;
    machineInfo: { brand: string; model: string; serialNumber: string };
    showColorCounter: boolean;
  } | null>(null);
  
  // Period filters
  const [periodStart, setPeriodStart] = useState(startOfMonth(subMonths(new Date(), 1)));
  const [periodEnd, setPeriodEnd] = useState(endOfMonth(subMonths(new Date(), 1)));

  const handleSelectPrediction = (prediction: BillingPrediction) => {
    setSelectedPrediction(prediction);
    setDetailOpen(true);
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['billing-predictions'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
    toast.success('Dati aggiornati');
  };

  const handleExport = () => {
    const headers = [
      'Cliente', 'Contratto', 'Macchina', 'Periodo', 
      'Canone', 'Eccedenze Previste', 'Totale', 'Rischio'
    ];
    
    const rows = predictions.map(p => [
      p.client_name,
      p.contract_number,
      p.machine_model || '',
      `${p.period_start} - ${p.period_end}`,
      p.is_financed ? 'Banca' : p.fee_amount.toFixed(2),
      p.total_excess_amount.toFixed(2),
      p.total_invoice_amount.toFixed(2),
      p.risk_level
    ]);

    const csv = [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `previsione-fatturazione-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast.success('Report esportato');
  };

  const handleAddReading = (prediction: BillingPrediction) => {
    if (!prediction.machine_id) {
      toast.error('Nessuna macchina associata al contratto');
      return;
    }
    
    const [brand, ...modelParts] = (prediction.machine_model || '').split(' ');
    setSelectedMachineForReading({
      machineId: prediction.machine_id,
      machineInfo: {
        brand: brand || '',
        model: modelParts.join(' ') || '',
        serialNumber: prediction.serial_number || ''
      },
      showColorCounter: prediction.included_color > 0
    });
    setReadingDialogOpen(true);
  };

  const handleGenerateInvoice = (prediction: BillingPrediction) => {
    setPeriodStart(new Date(prediction.period_start));
    setPeriodEnd(new Date(prediction.period_end));
    setGenerateDialogOpen(true);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  // Filter recent invoices (last 30 days)
  const recentInvoices = invoices
    .filter(inv => {
      const invDate = new Date(inv.invoice_date);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      return invDate >= thirtyDaysAgo;
    })
    .slice(0, 10);

  // Invoice mini-KPIs
  const invoiceTotals = recentInvoices.reduce((acc, inv) => {
    acc.total += inv.total_amount || 0;
    if (inv.status === 'pagata') acc.paid += inv.total_amount || 0;
    if (inv.status === 'scaduta') { acc.overdue += inv.total_amount || 0; acc.overdueCount++; }
    return acc;
  }, { total: 0, paid: 0, overdue: 0, overdueCount: 0 });

  // Risk distribution for donut chart
  const riskDistribution = [
    { name: 'Critici', value: stats.contractsCritical, color: 'hsl(var(--destructive))' },
    { name: 'A rischio', value: stats.contractsAtRisk - stats.contractsCritical, color: '#f59e0b' },
    { name: 'Senza dati', value: stats.contractsWithoutData, color: 'hsl(var(--muted-foreground))' },
    { name: 'OK', value: Math.max(0, stats.contractsCount - stats.contractsAtRisk - stats.contractsWithoutData), color: '#10b981' },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Header with inline filters */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10">
              <Receipt className="h-6 w-6 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">Dashboard Fatturazione</h1>
                {!isLoading && (
                  <Badge variant="secondary" className="font-normal">
                    {stats.contractsCount} contratti
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Previsioni, letture e generazione fatture
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isRefetching}>
              <RefreshCcw className={cn("h-4 w-4 mr-2", isRefetching && "animate-spin")} />
              Aggiorna
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={predictions.length === 0}>
              <Download className="h-4 w-4 mr-2" />
              Esporta
            </Button>
            <Button size="sm" onClick={() => setGenerateDialogOpen(true)}>
              <Receipt className="h-4 w-4 mr-2" />
              Genera Fatture
            </Button>
          </div>
        </div>

        {/* Inline period filters */}
        <div className="flex flex-wrap items-center gap-3 px-1">
          <span className="text-sm font-medium text-muted-foreground">Periodo:</span>
          <div className="flex items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 w-[130px] text-xs">
                  <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                  {format(periodStart, "dd/MM/yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={periodStart} onSelect={(date) => date && setPeriodStart(date)} locale={it} initialFocus />
              </PopoverContent>
            </Popover>
            <span className="text-muted-foreground text-xs">→</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 w-[130px] text-xs">
                  <CalendarIcon className="mr-1.5 h-3.5 w-3.5" />
                  {format(periodEnd, "dd/MM/yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={periodEnd} onSelect={(date) => date && setPeriodEnd(date)} locale={it} initialFocus />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex gap-1.5 ml-auto">
            <Button
              variant="outline" size="sm" className="h-8 rounded-full text-xs px-3"
              onClick={() => {
                setPeriodStart(startOfMonth(subMonths(new Date(), 1)));
                setPeriodEnd(endOfMonth(subMonths(new Date(), 1)));
              }}
            >
              Mese Scorso
            </Button>
            <Button
              variant="outline" size="sm" className="h-8 rounded-full text-xs px-3"
              onClick={() => {
                setPeriodStart(startOfMonth(new Date()));
                setPeriodEnd(endOfMonth(new Date()));
              }}
            >
              Mese Corrente
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <BillingKPICards stats={stats} isLoading={isLoading} />

      {/* Tabs */}
      <Tabs defaultValue="previsioni" className="space-y-4">
        <TabsList>
          <TabsTrigger value="previsioni" className="gap-2">
            <TrendingUp className="h-4 w-4" />
            Previsioni
          </TabsTrigger>
          <TabsTrigger value="fatture" className="gap-2">
            <FileText className="h-4 w-4" />
            Fatture Emesse
          </TabsTrigger>
          <TabsTrigger value="statistiche" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Statistiche
          </TabsTrigger>
        </TabsList>

        {/* Tab: Previsioni */}
        <TabsContent value="previsioni" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <BillingTrendChart predictions={predictions} isLoading={isLoading} />
            </div>
            <div>
              <BillingAlertsWidget 
                predictions={predictions} 
                isLoading={isLoading}
                onSelectPrediction={handleSelectPrediction}
              />
            </div>
          </div>

          <BillingPredictionsList 
            predictions={predictions} 
            isLoading={isLoading}
            onSelectPrediction={handleSelectPrediction}
            onAddReading={handleAddReading}
            onGenerateInvoice={handleGenerateInvoice}
          />
        </TabsContent>

        {/* Tab: Fatture Emesse */}
        <TabsContent value="fatture" className="space-y-4">
          {/* Mini-KPIs */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Receipt className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Totale Fatturato</p>
                  <p className="text-lg font-bold">{formatCurrency(invoiceTotals.total)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fatture Pagate</p>
                  <p className="text-lg font-bold">{formatCurrency(invoiceTotals.paid)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Fatture Scadute</p>
                  <p className="text-lg font-bold">{formatCurrency(invoiceTotals.overdue)}</p>
                  {invoiceTotals.overdueCount > 0 && (
                    <p className="text-xs text-destructive">{invoiceTotals.overdueCount} fatture</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Fatture Recenti</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingInvoices ? (
                <div className="space-y-4">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : recentInvoices.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <FileText className="h-8 w-8 opacity-50" />
                  </div>
                  <p className="font-medium">Nessuna fattura emessa</p>
                  <p className="text-sm mt-1">Negli ultimi 30 giorni non sono state emesse fatture</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Numero</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Data</TableHead>
                      <TableHead>Periodo</TableHead>
                      <TableHead className="text-right">Importo</TableHead>
                      <TableHead>Stato</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentInvoices.map((invoice) => (
                      <TableRow 
                        key={invoice.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => navigate(`/fatturazione?invoice=${invoice.id}`)}
                      >
                        <TableCell className="font-medium">{(invoice as any).erp_document?.document_number || invoice.invoice_number}</TableCell>
                        <TableCell>{invoice.client?.company_name || 'N/D'}</TableCell>
                        <TableCell>{format(new Date(invoice.invoice_date), 'dd/MM/yyyy')}</TableCell>
                        <TableCell>
                          {invoice.period_start && invoice.period_end ? (
                            <span className="text-sm text-muted-foreground">
                              {format(new Date(invoice.period_start), 'dd/MM')} - {format(new Date(invoice.period_end), 'dd/MM/yyyy')}
                            </span>
                          ) : '-'}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(invoice.total_amount || 0)}
                        </TableCell>
                        <TableCell>
                          <Badge className={cn(
                            "text-xs",
                            invoice.status === 'pagata' && "bg-emerald-500 text-white hover:bg-emerald-600",
                            invoice.status === 'scaduta' && "bg-destructive text-destructive-foreground",
                            (invoice.status === 'inviata' || invoice.status === 'emessa') && "bg-blue-500 text-white hover:bg-blue-600",
                            invoice.status === 'annullata' && "bg-muted text-muted-foreground"
                          )}>
                            {invoice.status === 'pagata' ? 'Pagata' :
                             invoice.status === 'inviata' ? 'Inviata' :
                             invoice.status === 'emessa' ? 'Emessa' :
                             invoice.status === 'scaduta' ? 'Scaduta' :
                             invoice.status === 'annullata' ? 'Annullata' : 'Bozza'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <div className="mt-4 flex justify-end">
                <Button variant="outline" onClick={() => navigate('/fatturazione')}>
                  Vedi tutte le fatture
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab: Statistiche */}
        <TabsContent value="statistiche">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Riepilogo Mensile - Card strutturate */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Receipt className="h-5 w-5 text-primary" />
                  Riepilogo Mensile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-blue-500/5">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <span className="text-sm text-muted-foreground">Canoni previsti</span>
                  </div>
                  <span className="font-semibold">{formatCurrency(stats.totalFeeAmount)}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/5">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="text-sm text-muted-foreground">Eccedenze previste</span>
                  </div>
                  <span className="font-semibold text-amber-600">{formatCurrency(stats.totalExcessAmount)}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-primary" />
                    <span className="text-sm font-medium">Totale previsto</span>
                  </div>
                  <span className="font-bold text-lg text-primary">{formatCurrency(stats.totalInvoiceAmount)}</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <span className="text-sm text-muted-foreground">Contratti da fatturare</span>
                  <Badge variant="secondary">{stats.contractsCount}</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Distribuzione Rischio con Donut */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Distribuzione Rischio
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-6">
                  {riskDistribution.length > 0 ? (
                    <div className="w-32 h-32 flex-shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={riskDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={30}
                            outerRadius={55}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {riskDistribution.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(value: number, name: string) => [value, name]} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : null}
                  <div className="flex-1 space-y-2">
                    {[
                      { label: 'Critici', value: stats.contractsCritical, color: 'bg-destructive' },
                      { label: 'A rischio', value: stats.contractsAtRisk - stats.contractsCritical, color: 'bg-amber-500' },
                      { label: 'Senza dati', value: stats.contractsWithoutData, color: 'bg-muted-foreground' },
                      { label: 'OK', value: Math.max(0, stats.contractsCount - stats.contractsAtRisk - stats.contractsWithoutData), color: 'bg-emerald-500' },
                    ].filter(d => d.value > 0).map((item) => (
                      <div key={item.label} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className={cn("w-3 h-3 rounded-full", item.color)} />
                          <span className="text-muted-foreground">{item.label}</span>
                        </div>
                        <span className="font-medium">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Affidabilità Media */}
            <Card className="md:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-5 w-5 text-primary" />
                  Affidabilità Previsioni
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-6">
                  <div className="flex-1 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Affidabilità media</span>
                      <span className={cn(
                        "font-bold text-lg",
                        stats.avgConfidence >= 70 ? "text-emerald-500" :
                        stats.avgConfidence >= 50 ? "text-amber-500" : "text-destructive"
                      )}>
                        {Math.round(stats.avgConfidence)}%
                      </span>
                    </div>
                    <Progress 
                      value={stats.avgConfidence} 
                      className={cn(
                        "h-3",
                        stats.avgConfidence >= 70 ? "[&>div]:bg-emerald-500" :
                        stats.avgConfidence >= 40 ? "[&>div]:bg-amber-500" : "[&>div]:bg-destructive"
                      )}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground pt-1">
                      <span>{stats.contractsWithoutData} contratti senza dati</span>
                      <span>{stats.readingsMissing} letture mancanti</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Detail Sheet */}
      <BillingDetailSheet 
        prediction={selectedPrediction}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />

      {/* Generate Invoices Dialog */}
      <GenerateInvoicesDialog
        open={generateDialogOpen}
        onOpenChange={setGenerateDialogOpen}
      />

      {/* Quick Reading Dialog */}
      {selectedMachineForReading && (
        <BillingQuickReadingDialog
          open={readingDialogOpen}
          onOpenChange={(open) => {
            setReadingDialogOpen(open);
            if (!open) setSelectedMachineForReading(null);
          }}
          machineId={selectedMachineForReading.machineId}
          machineInfo={selectedMachineForReading.machineInfo}
          showColorCounter={selectedMachineForReading.showColorCounter}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ['billing-predictions'] });
            queryClient.invalidateQueries({ queryKey: ['meter-readings'] });
          }}
        />
      )}
    </div>
  );
}
