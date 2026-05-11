import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  Clock, 
  Target,
  Activity
} from "lucide-react";
import { FleetDevice } from "@/hooks/useMPSFleetStats";
import { format, addDays, differenceInDays } from "date-fns";
import { it } from "date-fns/locale";

interface FleetPredictiveAnalyticsProps {
  devices: FleetDevice[];
  isLoading?: boolean;
}

interface PredictedExhaustion {
  device: FleetDevice;
  color: string;
  currentLevel: number;
  daysToExhaustion: number;
  exhaustionDate: Date;
  dailyConsumption: number;
}

export function FleetPredictiveAnalytics({ devices, isLoading }: FleetPredictiveAnalyticsProps) {
  // Calculate predicted exhaustion dates based on consumption patterns
  const predictions: PredictedExhaustion[] = [];
  
  devices.forEach(device => {
    const tonerLevels = [
      { color: 'black', level: device.toner_black },
      { color: 'cyan', level: device.toner_cyan },
      { color: 'magenta', level: device.toner_magenta },
      { color: 'yellow', level: device.toner_yellow },
    ];

    tonerLevels.forEach(({ color, level }) => {
      if (level !== null && level !== undefined && level < 50) {
        // Estimate daily consumption based on monthly volume
        const monthlyPages = ((device.counter_mono || 0) + (device.counter_color || 0)) / 12; // Rough estimate
        const dailyPages = monthlyPages / 30;
        
        // Assume linear consumption: 100% toner = 5000 pages average
        const pagesPerPercent = 50;
        const dailyConsumption = dailyPages / pagesPerPercent;
        const daysToExhaustion = level / Math.max(dailyConsumption, 0.5);
        
        predictions.push({
          device,
          color,
          currentLevel: level,
          daysToExhaustion: Math.round(daysToExhaustion),
          exhaustionDate: addDays(new Date(), daysToExhaustion),
          dailyConsumption: dailyConsumption,
        });
      }
    });
  });

  // Sort by urgency
  const sortedPredictions = predictions.sort((a, b) => a.daysToExhaustion - b.daysToExhaustion);
  const criticalPredictions = sortedPredictions.filter(p => p.daysToExhaustion <= 7);
  const warningPredictions = sortedPredictions.filter(p => p.daysToExhaustion > 7 && p.daysToExhaustion <= 14);

  const getColorBg = (color: string) => {
    switch (color) {
      case 'black': return 'bg-gray-900';
      case 'cyan': return 'bg-cyan-500';
      case 'magenta': return 'bg-pink-500';
      case 'yellow': return 'bg-yellow-400';
      default: return 'bg-gray-500';
    }
  };

  const getColorName = (color: string) => {
    switch (color) {
      case 'black': return 'Nero';
      case 'cyan': return 'Ciano';
      case 'magenta': return 'Magenta';
      case 'yellow': return 'Giallo';
      default: return color;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          Caricamento analisi predittiva...
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Esaurimento Imminente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">{criticalPredictions.length}</div>
            <p className="text-xs text-muted-foreground">Entro 7 giorni</p>
          </CardContent>
        </Card>

        <Card className="border-yellow-500/50 bg-yellow-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-600" />
              Attenzione Richiesta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-yellow-600">{warningPredictions.length}</div>
            <p className="text-xs text-muted-foreground">Entro 14 giorni</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              Previsioni Totali
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{sortedPredictions.length}</div>
            <p className="text-xs text-muted-foreground">Consumabili monitorati</p>
          </CardContent>
        </Card>
      </div>

      {/* Critical Predictions */}
      {criticalPredictions.length > 0 && (
        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-destructive" />
              Esaurimento Critico
            </CardTitle>
            <CardDescription>
              Dispositivi con consumabili in esaurimento entro 7 giorni
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {criticalPredictions.slice(0, 5).map((prediction, idx) => (
                <div key={`${prediction.device.id}-${prediction.color}-${idx}`} className="flex items-center gap-4 p-3 rounded-lg bg-destructive/5">
                  <div className={`w-4 h-4 rounded-full ${getColorBg(prediction.color)}`} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {prediction.device.product_model || 'Modello sconosciuto'}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {prediction.device.customer_description} • {prediction.device.serial_number}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge variant="destructive">
                      {prediction.daysToExhaustion} giorni
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {getColorName(prediction.color)} al {prediction.currentLevel}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Warning Predictions */}
      {warningPredictions.length > 0 && (
        <Card className="border-yellow-500/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5 text-yellow-600" />
              Monitoraggio Attivo
            </CardTitle>
            <CardDescription>
              Dispositivi da monitorare nelle prossime 2 settimane
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {warningPredictions.slice(0, 5).map((prediction, idx) => (
                <div key={`${prediction.device.id}-${prediction.color}-${idx}`} className="flex items-center gap-4 p-3 rounded-lg bg-yellow-500/5">
                  <div className={`w-4 h-4 rounded-full ${getColorBg(prediction.color)}`} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {prediction.device.product_model || 'Modello sconosciuto'}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {prediction.device.customer_description}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge className="bg-yellow-500/20 text-yellow-700 border-yellow-500/30">
                      {prediction.daysToExhaustion} giorni
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">
                      {format(prediction.exhaustionDate, 'd MMM', { locale: it })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {sortedPredictions.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <TrendingUp className="h-12 w-12 mx-auto text-green-500 mb-4" />
            <h3 className="font-semibold text-lg">Nessuna previsione critica</h3>
            <p className="text-muted-foreground">
              Tutti i dispositivi hanno livelli di consumabili adeguati
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
