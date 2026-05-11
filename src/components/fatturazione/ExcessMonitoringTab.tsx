import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  AlertCircle,
  CheckCircle,
  Search,
  ArrowUpDown,
  Eye,
  Receipt,
  Target,
  Activity,
  Zap,
  BarChart3,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useExcessMonitoring, useExcessMonitoringStats, ExcessMonitoringData } from "@/hooks/useExcessMonitoring";
import { ExcessTrendChart } from "./ExcessTrendChart";
import { cn } from "@/lib/utils";

type SortField = 'current' | 'predicted' | 'risk' | 'client';
type RiskFilter = 'all' | 'critical' | 'warning' | 'attention' | 'ok';

const riskConfig = {
  critical: { 
    label: 'Critico', 
    icon: AlertCircle, 
    className: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    emoji: '🔴'
  },
  warning: { 
    label: 'Attenzione', 
    icon: AlertTriangle, 
    className: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
    emoji: '🟠'
  },
  attention: { 
    label: 'Monitorare', 
    icon: Activity, 
    className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
    emoji: '🟡'
  },
  ok: { 
    label: 'OK', 
    icon: CheckCircle, 
    className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    emoji: '🟢'
  },
};

export function ExcessMonitoringTab() {
  const navigate = useNavigate();
  const { data: monitoring = [], isLoading } = useExcessMonitoring();
  const stats = useExcessMonitoringStats();

  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>('predicted');
  const [sortAsc, setSortAsc] = useState(false);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("it-IT").format(Math.round(num));
  };

  // Filter and sort data
  const filteredData = monitoring
    .filter((item) => {
      const matchesSearch = 
        item.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.contract_number.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesRisk = riskFilter === 'all' || item.risk_level === riskFilter;
      return matchesSearch && matchesRisk;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'current':
          comparison = a.total_excess_amount - b.total_excess_amount;
          break;
        case 'predicted':
          comparison = a.predicted_excess_amount - b.predicted_excess_amount;
          break;
        case 'risk':
          const riskOrder = { critical: 4, warning: 3, attention: 2, ok: 1 };
          comparison = riskOrder[a.risk_level] - riskOrder[b.risk_level];
          break;
        case 'client':
          comparison = a.client_name.localeCompare(b.client_name);
          break;
      }
      return sortAsc ? comparison : -comparison;
    });

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-6">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full mb-2" />
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Eccedenze Attuali</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats.totalCurrentExcess)}</div>
            <p className="text-xs text-muted-foreground">
              {formatNumber(stats.totalExcessBw)} B/N + {formatNumber(stats.totalExcessColor)} Colore
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Previsione Fine Periodo</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {formatCurrency(stats.totalPredictedExcess)}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.totalPredictedExcess > stats.totalCurrentExcess ? '+' : ''}
              {formatCurrency(stats.totalPredictedExcess - stats.totalCurrentExcess)} previsto
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contratti con Eccedenze</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.contractsWithExcess}</div>
            <p className="text-xs text-muted-foreground">
              contratti attivi
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contratti a Rischio</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.contractsAtRisk}</div>
            <p className="text-xs text-muted-foreground">
              sopra soglia o in previsione
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca cliente o contratto..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={riskFilter} onValueChange={(v) => setRiskFilter(v as RiskFilter)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Livello rischio" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i livelli</SelectItem>
            <SelectItem value="critical">🔴 Critico</SelectItem>
            <SelectItem value="warning">🟠 Attenzione</SelectItem>
            <SelectItem value="attention">🟡 Monitorare</SelectItem>
            <SelectItem value="ok">🟢 OK</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortField} onValueChange={(v) => setSortField(v as SortField)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Ordina per" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="predicted">Previsione importo</SelectItem>
            <SelectItem value="current">Importo attuale</SelectItem>
            <SelectItem value="risk">Livello rischio</SelectItem>
            <SelectItem value="client">Cliente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Monitoraggio Eccedenze</CardTitle>
          <CardDescription>
            Contratti con copie eccedenti o previsione di eccedenze a fine periodo
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {filteredData.length === 0 ? (
            <div className="p-12 text-center">
              <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
              <h3 className="text-lg font-medium">Nessuna eccedenza</h3>
              <p className="text-muted-foreground">
                {searchTerm || riskFilter !== 'all'
                  ? "Nessun risultato per i filtri selezionati"
                  : "Tutti i contratti sono entro le soglie incluse"}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contratto</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead className="text-center">Progresso Periodo</TableHead>
                    <TableHead className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1"
                        onClick={() => toggleSort('current')}
                      >
                        Eccedenze Attuali
                        <ArrowUpDown className="h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead className="text-center">Trend</TableHead>
                    <TableHead className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1"
                        onClick={() => toggleSort('predicted')}
                      >
                        Previsione
                        <ArrowUpDown className="h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead className="text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1"
                        onClick={() => toggleSort('risk')}
                      >
                        Stato
                        <ArrowUpDown className="h-3 w-3" />
                      </Button>
                    </TableHead>
                    <TableHead className="text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((item) => (
                    <ExcessMonitoringRow
                      key={item.contract_id}
                      item={item}
                      onViewContract={() => navigate(`/contratti/${item.contract_id}`)}
                      formatCurrency={formatCurrency}
                      formatNumber={formatNumber}
                    />
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface ExcessMonitoringRowProps {
  item: ExcessMonitoringData;
  onViewContract: () => void;
  formatCurrency: (amount: number) => string;
  formatNumber: (num: number) => string;
}

function ExcessMonitoringRow({ item, onViewContract, formatCurrency, formatNumber }: ExcessMonitoringRowProps) {
  const risk = riskConfig[item.risk_level];
  const RiskIcon = risk.icon;

  const trendBw = item.trend_percentage_bw;
  const trendColor = item.trend_percentage_color;
  const maxTrend = Math.abs(trendBw) > Math.abs(trendColor) ? trendBw : trendColor;

  return (
    <TableRow>
      <TableCell>
        <div className="font-medium">{item.contract_number}</div>
        {item.machine_model && (
          <div className="text-xs text-muted-foreground">{item.machine_model}</div>
        )}
      </TableCell>
      <TableCell>
        <div className="font-medium">{item.client_name}</div>
        {item.serial_number && (
          <div className="text-xs text-muted-foreground">S/N: {item.serial_number}</div>
        )}
      </TableCell>
      <TableCell>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="space-y-1">
                <Progress value={item.period_progress} className="h-2" />
                <div className="text-xs text-muted-foreground text-center">
                  {item.days_elapsed}/{item.days_in_period} giorni
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>{Math.round(item.period_progress)}% del periodo completato</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </TableCell>
      <TableCell className="text-right">
        <div className="space-y-1">
          <div className="font-medium">{formatCurrency(item.total_excess_amount)}</div>
          <div className="text-xs text-muted-foreground">
            {item.excess_bw > 0 && <span>B/N: {formatNumber(item.excess_bw)}</span>}
            {item.excess_bw > 0 && item.excess_color > 0 && <span> | </span>}
            {item.excess_color > 0 && <span>Col: {formatNumber(item.excess_color)}</span>}
          </div>
        </div>
      </TableCell>
      <TableCell>
        <ExcessTrendChart
          dailyAvgBw={item.daily_avg_bw}
          dailyAvgColor={item.daily_avg_color}
          includedBw={item.copies_included_bw}
          includedColor={item.copies_included_color}
          daysInPeriod={item.days_in_period}
          daysElapsed={item.days_elapsed}
        />
        <div className="flex items-center justify-center gap-1 mt-1">
          {maxTrend > 0 ? (
            <TrendingUp className="h-3 w-3 text-red-500" />
          ) : maxTrend < 0 ? (
            <TrendingDown className="h-3 w-3 text-green-500" />
          ) : null}
          <span className={cn(
            "text-xs",
            maxTrend > 0 ? "text-red-500" : maxTrend < 0 ? "text-green-500" : "text-muted-foreground"
          )}>
            {maxTrend > 0 ? '+' : ''}{Math.round(maxTrend)}%
          </span>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <div className="space-y-1">
          <div className="font-bold text-orange-600">{formatCurrency(item.predicted_excess_amount)}</div>
          <div className="text-xs text-muted-foreground">
            {item.predicted_excess_bw > 0 && <span>B/N: {formatNumber(item.predicted_excess_bw)}</span>}
            {item.predicted_excess_bw > 0 && item.predicted_excess_color > 0 && <span> | </span>}
            {item.predicted_excess_color > 0 && <span>Col: {formatNumber(item.predicted_excess_color)}</span>}
          </div>
        </div>
      </TableCell>
      <TableCell className="text-center">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge className={cn("gap-1", risk.className)}>
                <RiskIcon className="h-3 w-3" />
                {risk.label}
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              {item.notification_enabled ? (
                <p>
                  Soglia B/N: {item.threshold_bw || 'N/D'} | 
                  Soglia Colore: {item.threshold_color || 'N/D'}
                </p>
              ) : (
                <p>Notifiche soglia non configurate</p>
              )}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onViewContract}
            title="Visualizza contratto"
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Genera fattura"
          >
            <Receipt className="h-4 w-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
