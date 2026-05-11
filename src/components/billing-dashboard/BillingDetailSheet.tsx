import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  AlertTriangle, 
  AlertCircle, 
  Info, 
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar,
  Activity,
  ExternalLink,
  FileText,
  Palette,
  CircleDot
} from "lucide-react";
import { BillingPrediction, RiskLevel } from "@/hooks/useBillingPredictions";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

interface BillingDetailSheetProps {
  prediction: BillingPrediction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const getRiskInfo = (level: RiskLevel) => {
  switch (level) {
    case 'critical':
      return { icon: AlertTriangle, label: 'Critico', color: 'text-destructive', bgColor: 'bg-destructive/10' };
    case 'warning':
      return { icon: AlertCircle, label: 'Attenzione', color: 'text-amber-500', bgColor: 'bg-amber-500/10' };
    case 'attention':
      return { icon: Info, label: 'Monitorare', color: 'text-blue-500', bgColor: 'bg-blue-500/10' };
    default:
      return { icon: CheckCircle2, label: 'OK', color: 'text-emerald-500', bgColor: 'bg-emerald-500/10' };
  }
};

const getTrendIcon = (trend: 'up' | 'down' | 'stable', size = 4) => {
  const className = `h-${size} w-${size}`;
  switch (trend) {
    case 'up':
      return <TrendingUp className={`${className} text-destructive`} />;
    case 'down':
      return <TrendingDown className={`${className} text-emerald-500`} />;
    default:
      return <Minus className={`${className} text-muted-foreground`} />;
  }
};

function CopyProgressBar({ produced, included, label, icon: Icon, iconColor }: { 
  produced: number; included: number; label: string; icon: React.ElementType; iconColor: string 
}) {
  const percentage = included > 0 ? Math.min(150, (produced / included) * 100) : 0;
  const isOver = produced > included;
  
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-1.5">
          <Icon className={cn("h-3.5 w-3.5", iconColor)} />
          <span className="text-muted-foreground">{label}</span>
        </div>
        <span className={cn("font-medium tabular-nums", isOver && "text-destructive")}>
          {new Intl.NumberFormat('it-IT').format(Math.round(produced))} / {new Intl.NumberFormat('it-IT').format(Math.round(included))}
        </span>
      </div>
      <Progress 
        value={Math.min(100, percentage)} 
        className={cn(
          "h-2",
          isOver ? "[&>div]:bg-destructive" : percentage > 80 ? "[&>div]:bg-amber-500" : "[&>div]:bg-emerald-500"
        )}
      />
      {isOver && (
        <p className="text-xs text-destructive">
          +{new Intl.NumberFormat('it-IT').format(Math.round(produced - included))} copie in eccedenza
        </p>
      )}
    </div>
  );
}

export function BillingDetailSheet({ prediction, open, onOpenChange }: BillingDetailSheetProps) {
  const navigate = useNavigate();

  if (!prediction) return null;

  const riskInfo = getRiskInfo(prediction.risk_level);
  
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('it-IT').format(Math.round(value));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[500px] sm:max-w-[540px] overflow-y-auto flex flex-col">
        <SheetHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div>
              <SheetTitle>{prediction.client_name}</SheetTitle>
              <SheetDescription>
                {prediction.contract_number} • {prediction.machine_model || 'N/D'}
              </SheetDescription>
            </div>
            <div className={cn("p-2 rounded-full", riskInfo.bgColor)}>
              <riskInfo.icon className={cn("h-5 w-5", riskInfo.color)} />
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-6 flex-1">
          {/* Period Progress */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Periodo di Fatturazione
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span>{format(new Date(prediction.period_start), 'dd MMM yyyy', { locale: it })}</span>
                  <span>{format(new Date(prediction.period_end), 'dd MMM yyyy', { locale: it })}</span>
                </div>
                <Progress value={prediction.period_progress} className="h-3" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{prediction.days_elapsed} giorni trascorsi</span>
                  <span>{prediction.days_remaining} giorni rimanenti</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Copy Progress Bars */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Copie Prodotte vs Incluse
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <CopyProgressBar
                produced={prediction.current_produced_bw}
                included={prediction.included_bw}
                label="Copie B/N"
                icon={CircleDot}
                iconColor="text-foreground"
              />
              {prediction.included_color > 0 && (
                <CopyProgressBar
                  produced={prediction.current_produced_color}
                  included={prediction.included_color}
                  label="Copie Colore"
                  icon={Palette}
                  iconColor="text-blue-500"
                />
              )}
            </CardContent>
          </Card>

          {/* Invoice Breakdown */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Dettaglio Fattura Prevista
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!prediction.is_financed ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Canone finanziario</span>
                    <span>{formatCurrency(prediction.financial_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Servizio assistenza</span>
                    <span>{formatCurrency(prediction.service_amount)}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>Totale Canone</span>
                    <span>{formatCurrency(prediction.fee_amount)}</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                  <Info className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    Canone fatturato dalla banca (contratto finanziato)
                  </span>
                </div>
              )}

              <Separator />

              {/* B/W Excess */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium flex items-center gap-1.5">
                    <CircleDot className="h-3.5 w-3.5" />
                    Copie B/N
                  </span>
                  {getTrendIcon(prediction.trend_bw)}
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground">Media giornaliera</div>
                    <div>{formatNumber(prediction.avg_daily_bw)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Previste fine periodo</div>
                    <div>{formatNumber(prediction.predicted_total_bw)}</div>
                  </div>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-muted-foreground">Eccedenza B/N</span>
                  <span className={prediction.predicted_excess_amount_bw > 0 ? "text-destructive font-medium" : ""}>
                    {formatNumber(prediction.predicted_excess_bw)} × {formatCurrency(prediction.price_bw)} = {formatCurrency(prediction.predicted_excess_amount_bw)}
                  </span>
                </div>
              </div>

              {prediction.included_color > 0 && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5 text-blue-500" />
                        Copie Colore
                      </span>
                      {getTrendIcon(prediction.trend_color)}
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground">Media giornaliera</div>
                        <div>{formatNumber(prediction.avg_daily_color)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Previste fine periodo</div>
                        <div>{formatNumber(prediction.predicted_total_color)}</div>
                      </div>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-muted-foreground">Eccedenza colore</span>
                      <span className={prediction.predicted_excess_amount_color > 0 ? "text-destructive font-medium" : ""}>
                        {formatNumber(prediction.predicted_excess_color)} × {formatCurrency(prediction.price_color)} = {formatCurrency(prediction.predicted_excess_amount_color)}
                      </span>
                    </div>
                  </div>
                </>
              )}

              <Separator />

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Totale eccedenze</span>
                  <span className={prediction.total_excess_amount > 0 ? "text-destructive" : ""}>
                    {formatCurrency(prediction.total_excess_amount)}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <span>TOTALE FATTURA</span>
                  <span>{formatCurrency(prediction.total_invoice_amount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Data Quality */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Qualità Dati
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Affidabilità previsione</span>
                  <Badge variant={prediction.confidence >= 70 ? "default" : prediction.confidence >= 40 ? "secondary" : "outline"}>
                    {prediction.confidence}%
                  </Badge>
                </div>
                <Progress 
                  value={prediction.confidence}
                  className={cn(
                    "h-2",
                    prediction.confidence >= 70 ? "[&>div]:bg-emerald-500" :
                    prediction.confidence >= 40 ? "[&>div]:bg-amber-500" : "[&>div]:bg-destructive"
                  )}
                />
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Letture MPS disponibili</span>
                  <span>{prediction.readings_count}</span>
                </div>
                {prediction.last_reading_date && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Ultima lettura</span>
                    <span className={prediction.days_since_reading && prediction.days_since_reading > 5 ? "text-amber-500" : ""}>
                      {format(new Date(prediction.last_reading_date), 'dd/MM/yyyy', { locale: it })}
                      {prediction.days_since_reading && ` (${prediction.days_since_reading}gg fa)`}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Alerts */}
          {prediction.alerts.length > 0 && (
            <Card className="border-amber-500/50 bg-amber-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2 text-amber-600">
                  <AlertCircle className="h-4 w-4" />
                  Avvisi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm">
                  {prediction.alerts.map((alert, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      {alert}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 pt-4 pb-2 bg-background border-t mt-4">
          <Button 
            className="w-full"
            onClick={() => navigate(`/contratti/${prediction.contract_id}`)}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Vai al Contratto
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
