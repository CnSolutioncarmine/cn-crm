import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Calculator, TrendingDown } from "lucide-react";
import type { EarlyTerminationCalculation } from "@/hooks/useContractCalculations";

interface EarlyTerminationPreviewProps {
  calculation: EarlyTerminationCalculation;
  durationMonths: number;
  hasAbsoluteThreshold: boolean;
}

export function EarlyTerminationPreview({ 
  calculation, 
  durationMonths,
  hasAbsoluteThreshold 
}: EarlyTerminationPreviewProps) {
  const { remainingMonths, monthlyFee, penaltyAmount, proRataAbsoluteThresholdMono, proRataAbsoluteThresholdColor } = calculation;

  return (
    <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Calculator className="h-4 w-4 text-amber-600" />
          Penale Recesso Anticipato
          <Badge variant="outline" className="text-xs ml-auto">
            Calcolo Automatico
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Formula explanation */}
        <div className="p-3 bg-background/80 rounded-md border">
          <div className="text-xs font-medium text-muted-foreground mb-2">
            Formula di calcolo:
          </div>
          <div className="text-sm font-mono">
            Penale = Canone mensile × Mesi residui
          </div>
        </div>

        {/* Current calculation */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Canone mensile + IVA:</span>
            <span className="font-medium">€ {monthlyFee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Durata contratto:</span>
            <span className="font-medium">{durationMonths} mesi</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Mesi residui (oggi):</span>
            <span className="font-medium">{remainingMonths} mesi</span>
          </div>
          <div className="border-t pt-2 mt-2">
            <div className="flex justify-between text-sm">
              <span className="font-medium">Penale attuale:</span>
              <span className="font-bold text-amber-700 dark:text-amber-400 text-lg">
                € {penaltyAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>

        {/* Pro-rata thresholds if applicable */}
        {hasAbsoluteThreshold && (proRataAbsoluteThresholdMono > 0 || proRataAbsoluteThresholdColor > 0) && (
          <div className="p-3 bg-background/80 rounded-md border space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <TrendingDown className="h-3 w-3" />
              Soglie pro-rata in caso di recesso oggi:
            </div>
            <div className="space-y-1 text-sm">
              {proRataAbsoluteThresholdMono > 0 && (
                <div className="flex justify-between">
                  <span>Soglia B/N pro-rata:</span>
                  <span className="font-medium">{proRataAbsoluteThresholdMono.toLocaleString("it-IT")} copie</span>
                </div>
              )}
              {proRataAbsoluteThresholdColor > 0 && (
                <div className="flex justify-between">
                  <span>Soglia Colore pro-rata:</span>
                  <span className="font-medium">{proRataAbsoluteThresholdColor.toLocaleString("it-IT")} copie</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Note */}
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <AlertCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
          <span>
            La penale si aggiorna automaticamente mese per mese. 
            Nessuna percentuale o importo aggiuntivo viene applicato.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
