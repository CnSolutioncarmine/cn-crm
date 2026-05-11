import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  CheckCircle2,
  Search,
  Building2,
  MoreHorizontal,
  Receipt,
  ScanLine,
  ExternalLink,
  XCircle
} from "lucide-react";
import { BillingPrediction, RiskLevel, ReadingStatus } from "@/hooks/useBillingPredictions";
import { Skeleton } from "@/components/ui/skeleton";
import { useNavigate } from "react-router-dom";

interface BillingPredictionsListProps {
  predictions: BillingPrediction[];
  isLoading: boolean;
  onSelectPrediction: (prediction: BillingPrediction) => void;
  onAddReading?: (prediction: BillingPrediction) => void;
  onGenerateInvoice?: (prediction: BillingPrediction) => void;
}

const getRiskBadge = (level: RiskLevel) => {
  switch (level) {
    case 'critical':
      return { icon: AlertTriangle, label: 'Critico', className: 'bg-destructive text-destructive-foreground' };
    case 'warning':
      return { icon: AlertCircle, label: 'Attenzione', className: 'bg-amber-500 text-white' };
    case 'attention':
      return { icon: Info, label: 'Monitorare', className: 'bg-blue-500 text-white' };
    default:
      return { icon: CheckCircle2, label: 'OK', className: 'bg-emerald-500 text-white' };
  }
};

const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
  switch (trend) {
    case 'up':
      return <TrendingUp className="h-4 w-4 text-destructive" />;
    case 'down':
      return <TrendingDown className="h-4 w-4 text-emerald-500" />;
    default:
      return <Minus className="h-4 w-4 text-muted-foreground" />;
  }
};

const getReadingStatusIndicator = (status: ReadingStatus, reason: string) => {
  switch (status) {
    case 'missing':
      return {
        color: 'bg-red-500',
        icon: XCircle,
        label: 'Mancante',
        tooltip: reason
      };
    case 'warning':
      return {
        color: 'bg-amber-500',
        icon: AlertCircle,
        label: 'Attenzione',
        tooltip: reason
      };
    default:
      return {
        color: 'bg-emerald-500',
        icon: CheckCircle2,
        label: 'OK',
        tooltip: reason
      };
  }
};

export function BillingPredictionsList({ 
  predictions, 
  isLoading, 
  onSelectPrediction,
  onAddReading,
  onGenerateInvoice
}: BillingPredictionsListProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [readingStatusFilter, setReadingStatusFilter] = useState<string>("all");
  const [contractTypeFilter, setContractTypeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("risk");

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('it-IT').format(Math.round(value));
  };

  // Filter and sort
  const filteredPredictions = predictions
    .filter(p => {
      const matchesSearch = 
        p.client_name.toLowerCase().includes(search.toLowerCase()) ||
        p.contract_number.toLowerCase().includes(search.toLowerCase()) ||
        (p.serial_number?.toLowerCase().includes(search.toLowerCase()) ?? false);
      
      const matchesRisk = riskFilter === 'all' || p.risk_level === riskFilter;
      const matchesReadingStatus = readingStatusFilter === 'all' || p.reading_status === readingStatusFilter;
      const matchesContractType = contractTypeFilter === 'all' || 
        (contractTypeFilter === 'financed' && p.is_financed) ||
        (contractTypeFilter === 'standard' && !p.is_financed);
      
      return matchesSearch && matchesRisk && matchesReadingStatus && matchesContractType;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'risk':
          return b.risk_score - a.risk_score;
        case 'excess':
          return b.total_excess_amount - a.total_excess_amount;
        case 'total':
          return b.total_invoice_amount - a.total_invoice_amount;
        case 'progress':
          return b.period_progress - a.period_progress;
        default:
          return 0;
      }
    });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Previsione Fatturazione</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle>Previsione Fatturazione ({filteredPredictions.length})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca cliente, contratto..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-[200px]"
              />
            </div>
            <Select value={riskFilter} onValueChange={setRiskFilter}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Rischio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti</SelectItem>
                <SelectItem value="critical">Critici</SelectItem>
                <SelectItem value="warning">Attenzione</SelectItem>
                <SelectItem value="attention">Monitorare</SelectItem>
                <SelectItem value="ok">OK</SelectItem>
              </SelectContent>
            </Select>
            <Select value={readingStatusFilter} onValueChange={setReadingStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Stato Letture" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le Letture</SelectItem>
                <SelectItem value="missing">🔴 Mancanti</SelectItem>
                <SelectItem value="warning">🟠 Da verificare</SelectItem>
                <SelectItem value="ok">🟢 OK</SelectItem>
              </SelectContent>
            </Select>
            <Select value={contractTypeFilter} onValueChange={setContractTypeFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Tipo Contratto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i Contratti</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="financed">Finanziati</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Ordina per" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="risk">Rischio</SelectItem>
                <SelectItem value="excess">Eccedenze</SelectItem>
                <SelectItem value="total">Totale Fattura</SelectItem>
                <SelectItem value="progress">Avanzamento</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredPredictions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Nessun contratto trovato</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente / Macchina</TableHead>
                  <TableHead className="text-center">Letture</TableHead>
                  <TableHead className="text-center">Periodo</TableHead>
                  <TableHead className="text-right">Canone</TableHead>
                  <TableHead className="text-center">Prodotte → Previste / Soglia</TableHead>
                  <TableHead className="text-center">Trend</TableHead>
                  <TableHead className="text-right">Eccedenze</TableHead>
                  <TableHead className="text-right">Totale</TableHead>
                  <TableHead className="text-center">Rischio</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPredictions.map((prediction) => {
                  const riskBadge = getRiskBadge(prediction.risk_level);
                  
                  return (
                    <TableRow 
                      key={prediction.contract_id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => onSelectPrediction(prediction)}
                    >
                      <TableCell>
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {prediction.client_name}
                            {prediction.is_financed && (
                              <Badge variant="outline" className="text-xs text-blue-600 border-blue-600">
                                Finanziato
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {prediction.machine_model || prediction.contract_number}
                            {prediction.serial_number && ` • ${prediction.serial_number}`}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center justify-center gap-1.5 cursor-help">
                                <div className={`w-3 h-3 rounded-full ${getReadingStatusIndicator(prediction.reading_status, prediction.reading_status_reason).color}`} />
                                <span className="text-xs">{getReadingStatusIndicator(prediction.reading_status, prediction.reading_status_reason).label}</span>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>{prediction.reading_status_reason}</p>
                              {prediction.last_reading_date && (
                                <p className="text-xs text-muted-foreground mt-1">
                                  Ultima lettura: {new Date(prediction.last_reading_date).toLocaleDateString('it-IT')}
                                </p>
                              )}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="space-y-1">
                          <Progress value={prediction.period_progress} className="h-2" />
                          <div className="text-xs text-muted-foreground">
                            {Math.round(prediction.period_progress)}% • {prediction.days_remaining}gg
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {prediction.is_financed ? (
                          <Badge variant="outline" className="text-xs">Banca</Badge>
                        ) : (
                          formatCurrency(prediction.fee_amount)
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-center space-y-1">
                          {/* B/N: Prodotte → Previste / Incluse */}
                          <div className="text-sm">
                            <span className={prediction.current_produced_bw > prediction.included_bw ? "text-destructive font-medium" : ""}>
                              {formatNumber(prediction.current_produced_bw)}
                            </span>
                            <span className="text-muted-foreground mx-1">→</span>
                            <span className={prediction.predicted_total_bw > prediction.included_bw ? "text-destructive font-medium" : "text-muted-foreground"}>
                              {formatNumber(prediction.predicted_total_bw)}
                            </span>
                            <span className="text-muted-foreground">/{formatNumber(prediction.included_bw)}</span>
                          </div>
                          {/* Color: Prodotte → Previste / Incluse */}
                          {prediction.included_color > 0 && (
                            <div className="text-xs">
                              <span className={prediction.current_produced_color > prediction.included_color ? "text-destructive" : "text-muted-foreground"}>
                                {formatNumber(prediction.current_produced_color)}
                              </span>
                              <span className="text-muted-foreground mx-1">→</span>
                              <span className={prediction.predicted_total_color > prediction.included_color ? "text-destructive" : "text-muted-foreground"}>
                                {formatNumber(prediction.predicted_total_color)}
                              </span>
                              <span className="text-muted-foreground">/{formatNumber(prediction.included_color)} col</span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          {getTrendIcon(prediction.trend_bw)}
                          {prediction.included_color > 0 && getTrendIcon(prediction.trend_color)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={prediction.total_excess_amount > 0 ? "text-destructive font-medium" : "text-muted-foreground"}>
                          {formatCurrency(prediction.total_excess_amount)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(prediction.total_invoice_amount)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge className={`${riskBadge.className} gap-1`}>
                          <riskBadge.icon className="h-3 w-3" />
                          {riskBadge.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {onAddReading && prediction.machine_id && (
                              <DropdownMenuItem onClick={(e) => {
                                e.stopPropagation();
                                onAddReading(prediction);
                              }}>
                                <ScanLine className="h-4 w-4 mr-2" />
                                Inserisci Lettura
                              </DropdownMenuItem>
                            )}
                            {onGenerateInvoice && (
                              <DropdownMenuItem onClick={(e) => {
                                e.stopPropagation();
                                onGenerateInvoice(prediction);
                              }}>
                                <Receipt className="h-4 w-4 mr-2" />
                                Genera Fattura
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/contratti/${prediction.contract_id}`);
                            }}>
                              <ExternalLink className="h-4 w-4 mr-2" />
                              Vai al Contratto
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
