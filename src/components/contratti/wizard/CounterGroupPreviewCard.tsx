import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Copy, Palette, AlertTriangle, Info } from "lucide-react";
import { BILLING_FREQUENCY_LABELS } from "@/hooks/useContractCalculations";
import type { CounterGroupPreview, AbsoluteThresholdInfo } from "@/hooks/useContractCalculations";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CounterGroupPreviewCardProps {
  group: CounterGroupPreview;
  absoluteThreshold?: AbsoluteThresholdInfo | null;
}

export function CounterGroupPreviewCard({ group, absoluteThreshold }: CounterGroupPreviewCardProps) {
  const isBw = group.type === "bw";
  const Icon = isBw ? Copy : Palette;
  const iconColor = isBw ? "text-muted-foreground" : "text-orange-500";
  const borderColor = isBw ? "border-l-muted-foreground" : "border-l-orange-500";

  return (
    <Card className={`border-l-4 ${borderColor}`}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className={`h-4 w-4 ${iconColor}`} />
            {group.name}
          </div>
          <Badge variant="outline" className="text-xs">
            {BILLING_FREQUENCY_LABELS[group.frequency]}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Period info */}
        <div className="text-sm">
          <span className="text-muted-foreground">Copie incluse per periodo:</span>{" "}
          <span className="font-semibold">{group.includedCopiesPerPeriod.toLocaleString("it-IT")}</span>
        </div>

        {/* Price tiers */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Fasce di Prezzo
          </div>
          <div className="bg-muted/50 rounded-md p-2 space-y-1.5">
            {group.tiers.map((tier, idx) => (
              <div key={idx} className="flex justify-between text-sm">
                <span>
                  {tier.from.toLocaleString("it-IT")} - {tier.to ? tier.to.toLocaleString("it-IT") : "∞"} copie
                </span>
                <span className={tier.pricePerCopy === 0 ? "text-green-600 font-medium" : "font-medium"}>
                  € {tier.pricePerCopy.toFixed(4)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Absolute threshold info */}
        {absoluteThreshold && (
          <div className="mt-3 p-2 bg-amber-50 dark:bg-amber-950/20 rounded-md border border-amber-200 dark:border-amber-800">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <div className="text-xs font-medium text-amber-800 dark:text-amber-200">
                  Soglia Assoluta Attiva
                </div>
                <div className="text-xs text-amber-700 dark:text-amber-300">
                  Limite totale: <strong>{absoluteThreshold.totalThreshold.toLocaleString("it-IT")}</strong> copie
                </div>
                <div className="text-xs text-amber-600 dark:text-amber-400">
                  ≈ {absoluteThreshold.copiesPerPeriod.toLocaleString("it-IT")} copie/periodo
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface AbsoluteThresholdExplanationProps {
  thresholdMono: number;
  thresholdColor: number;
  durationMonths: number;
}

export function AbsoluteThresholdExplanation({ 
  thresholdMono, 
  thresholdColor, 
  durationMonths 
}: AbsoluteThresholdExplanationProps) {
  return (
    <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800">
      <div className="flex items-start gap-3">
        <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
        <div className="space-y-2">
          <div className="font-medium text-blue-900 dark:text-blue-100">
            Cos'è la Soglia Assoluta?
          </div>
          <p className="text-sm text-blue-800 dark:text-blue-200">
            La <strong>Soglia Assoluta</strong> rappresenta il numero massimo di copie complessive 
            utilizzabili dal Cliente nell'<strong>intera durata del contratto</strong> ({durationMonths} mesi), 
            indipendentemente dalla fatturazione periodica.
          </p>
          <div className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
            <div>
              • <strong>Non si azzera</strong> a ogni fatturazione
            </div>
            <div>
              • Le copie sono <strong>cumulative</strong> nel tempo
            </div>
            <div>
              • Superata la soglia, si applica automaticamente il <strong>costo eccedenza</strong>
            </div>
          </div>
          
          {(thresholdMono > 0 || thresholdColor > 0) && (
            <div className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-700">
              <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                Soglie configurate:
              </div>
              <div className="flex gap-4 text-sm">
                {thresholdMono > 0 && (
                  <span className="text-blue-800 dark:text-blue-200">
                    B/N: <strong>{thresholdMono.toLocaleString("it-IT")}</strong> copie
                  </span>
                )}
                {thresholdColor > 0 && (
                  <span className="text-blue-800 dark:text-blue-200">
                    Colore: <strong>{thresholdColor.toLocaleString("it-IT")}</strong> copie
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
