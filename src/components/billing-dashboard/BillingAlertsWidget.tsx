import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  AlertTriangle, 
  AlertCircle, 
  Activity, 
  TrendingUp,
  Clock
} from "lucide-react";
import { BillingPrediction } from "@/hooks/useBillingPredictions";
import { Skeleton } from "@/components/ui/skeleton";

interface BillingAlertsWidgetProps {
  predictions: BillingPrediction[];
  isLoading: boolean;
  onSelectPrediction: (prediction: BillingPrediction) => void;
}

interface Alert {
  type: 'critical' | 'warning' | 'info';
  icon: React.ElementType;
  title: string;
  description: string;
  prediction: BillingPrediction;
}

export function BillingAlertsWidget({ predictions, isLoading, onSelectPrediction }: BillingAlertsWidgetProps) {
  // Generate alerts from predictions
  const alerts: Alert[] = [];

  for (const p of predictions) {
    // Critical risk
    if (p.risk_level === 'critical') {
      alerts.push({
        type: 'critical',
        icon: AlertTriangle,
        title: `Eccedenza critica: ${p.client_name}`,
        description: `Previste €${Math.round(p.total_excess_amount)} di eccedenze`,
        prediction: p
      });
    }

    // No readings
    if (p.days_since_reading !== null && p.days_since_reading > 5) {
      alerts.push({
        type: 'warning',
        icon: Clock,
        title: `Nessuna lettura: ${p.client_name}`,
        description: `Ultima lettura ${p.days_since_reading} giorni fa`,
        prediction: p
      });
    }

    // Threshold exceeded
    if (p.current_produced_bw > p.included_bw || p.current_produced_color > p.included_color) {
      alerts.push({
        type: 'warning',
        icon: AlertCircle,
        title: `Soglia superata: ${p.client_name}`,
        description: `Già in eccedenza nel periodo corrente`,
        prediction: p
      });
    }

    // Rising trend with predicted excess
    if ((p.trend_bw === 'up' || p.trend_color === 'up') && p.total_excess_amount > 100) {
      alerts.push({
        type: 'info',
        icon: TrendingUp,
        title: `Trend in crescita: ${p.client_name}`,
        description: `Consumo in aumento, eccedenze previste`,
        prediction: p
      });
    }

    // Low confidence
    if (p.confidence < 30 && p.total_excess_amount > 0) {
      alerts.push({
        type: 'info',
        icon: Activity,
        title: `Dati insufficienti: ${p.client_name}`,
        description: `Previsione con bassa affidabilità`,
        prediction: p
      });
    }
  }

  // Sort by severity
  const sortedAlerts = alerts.sort((a, b) => {
    const order = { critical: 0, warning: 1, info: 2 };
    return order[a.type] - order[b.type];
  }).slice(0, 10); // Limit to 10 alerts

  const getAlertStyles = (type: 'critical' | 'warning' | 'info') => {
    switch (type) {
      case 'critical':
        return { bg: 'bg-destructive/10', text: 'text-destructive', badge: 'bg-destructive' };
      case 'warning':
        return { bg: 'bg-amber-500/10', text: 'text-amber-600', badge: 'bg-amber-500' };
      default:
        return { bg: 'bg-blue-500/10', text: 'text-blue-600', badge: 'bg-blue-500' };
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Avvisi
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (sortedAlerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Avvisi
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-8 text-muted-foreground">
          <Activity className="h-8 w-8 mb-2 opacity-50" />
          <p>Nessun avviso</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Avvisi
          </CardTitle>
          <Badge variant="secondary">{sortedAlerts.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <div className="space-y-1 p-4 pt-0">
            {sortedAlerts.map((alert, index) => {
              const styles = getAlertStyles(alert.type);
              return (
                <button
                  key={index}
                  onClick={() => onSelectPrediction(alert.prediction)}
                  className={`w-full text-left p-3 rounded-lg ${styles.bg} hover:opacity-80 transition-opacity`}
                >
                  <div className="flex items-start gap-3">
                    <alert.icon className={`h-5 w-5 ${styles.text} flex-shrink-0 mt-0.5`} />
                    <div className="flex-1 min-w-0">
                      <div className={`font-medium text-sm ${styles.text} truncate`}>
                        {alert.title}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {alert.description}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
