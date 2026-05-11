import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Sparkles,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { PricingConfig } from "@/hooks/useCompetitorPrices";

interface ProductSuggestedPriceProps {
  purchasePrice: number;
  currentSalePrice: number;
  pricingConfig: PricingConfig | null;
  loading: boolean;
  searching: boolean;
  onSearch: () => void;
  onUpdateConfig: (updates: Partial<PricingConfig>) => Promise<void>;
  onApplySuggested: () => Promise<void>;
}

export function ProductSuggestedPrice({
  purchasePrice,
  currentSalePrice,
  pricingConfig,
  loading,
  searching,
  onSearch,
  onUpdateConfig,
  onApplySuggested,
}: ProductSuggestedPriceProps) {
  const [minMargin, setMinMargin] = useState<string>(
    pricingConfig?.min_margin_percent?.toString() || "10"
  );
  const [updating, setUpdating] = useState(false);

  if (loading) {
    return <Skeleton className="h-64 w-full" />;
  }

  const suggestedPrice = pricingConfig?.suggested_price || 0;
  const isValid = pricingConfig?.is_suggested_valid !== false;
  const suggestion = pricingConfig?.last_ai_suggestion;

  // Use current price as fallback when no competitor data
  const displaySuggestedPrice = suggestedPrice > 0 ? suggestedPrice : currentSalePrice;
  const hasCompetitorData = (suggestion?.avg_competitor_price || 0) > 0;

  // Calculate margins
  const currentMargin = purchasePrice > 0
    ? ((currentSalePrice - purchasePrice) / purchasePrice) * 100
    : 0;

  const suggestedMargin = purchasePrice > 0 && displaySuggestedPrice > 0
    ? ((displaySuggestedPrice - purchasePrice) / purchasePrice) * 100
    : 0;

  const avgCompetitorPrice = suggestion?.avg_competitor_price || 0;
  const lowestCompetitorPrice = suggestion?.lowest_competitor_price || 0;

  const formatPrice = (value: number) =>
    `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const formatPercent = (value: number) =>
    `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;

  const getMarginColor = (margin: number, minMargin: number) => {
    if (margin < 0) return "text-destructive";
    if (margin < minMargin) return "text-yellow-600 dark:text-yellow-400";
    return "text-green-600 dark:text-green-400";
  };

  const handleMinMarginChange = async () => {
    const value = parseFloat(minMargin);
    if (isNaN(value) || value < 0) return;

    setUpdating(true);
    await onUpdateConfig({ min_margin_percent: value });
    setUpdating(false);
  };

  const handleAutoApplyToggle = async (checked: boolean) => {
    setUpdating(true);
    await onUpdateConfig({ auto_apply_suggested: checked });
    setUpdating(false);
  };

  const handleApply = async () => {
    setUpdating(true);
    await onApplySuggested();
    setUpdating(false);
  };

  return (
    <Card className={!isValid ? "border-destructive" : ""}>
      <CardHeader className="pb-3 sm:pb-6">
        <CardTitle className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="text-base sm:text-lg">Prezzo Suggerito AI</span>
          </div>
          {suggestion?.confidence && (
            <Badge 
              variant={
                suggestion.confidence === "high" ? "default" :
                suggestion.confidence === "medium" ? "secondary" : "outline"
              }
              className="w-fit"
            >
              Confidenza: {suggestion.confidence}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 sm:space-y-6 px-3 sm:px-6">
        {/* Alert if invalid */}
        {!isValid && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="text-sm">Prezzo sotto costo!</AlertTitle>
            <AlertDescription className="text-xs sm:text-sm">
              Il prezzo suggerito è inferiore al costo di acquisto. 
              L'applicazione automatica è disabilitata.
            </AlertDescription>
          </Alert>
        )}

        {/* Price Comparison Grid - Mobile optimized */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {/* Purchase Price */}
          <div className="p-3 bg-muted/30 rounded-lg space-y-1">
            <p className="text-xs sm:text-sm text-muted-foreground">Prezzo Acquisto</p>
            <p className="text-base sm:text-lg font-bold">{formatPrice(purchasePrice)}</p>
            <p className="text-[10px] sm:text-xs text-muted-foreground">+ IVA</p>
          </div>

          {/* Current Sale Price */}
          <div className="p-3 bg-muted/30 rounded-lg space-y-1">
            <p className="text-xs sm:text-sm text-muted-foreground">Prezzo Attuale</p>
            <p className="text-base sm:text-lg font-bold">{formatPrice(currentSalePrice)}</p>
            <p className={`text-xs sm:text-sm font-medium ${getMarginColor(currentMargin, parseFloat(minMargin))}`}>
              Margine: {formatPercent(currentMargin)}
            </p>
            <p className="text-[10px] sm:text-xs text-muted-foreground">+ IVA</p>
          </div>

          {/* Suggested Price */}
          <div className="p-3 bg-primary/5 rounded-lg space-y-1 border border-primary/20">
            <p className="text-xs sm:text-sm text-muted-foreground">
              Prezzo Suggerito
              {!hasCompetitorData && displaySuggestedPrice > 0 && (
                <span className="text-[10px] ml-1">(= attuale)</span>
              )}
            </p>
            <p className={`text-base sm:text-lg font-bold ${!isValid ? "text-destructive" : "text-primary"}`}>
              {displaySuggestedPrice > 0 ? formatPrice(displaySuggestedPrice) : "-"}
            </p>
            {displaySuggestedPrice > 0 && (
              <>
                <p className={`text-xs sm:text-sm font-medium ${getMarginColor(suggestedMargin, parseFloat(minMargin))}`}>
                  Margine: {formatPercent(suggestedMargin)}
                </p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">+ IVA</p>
              </>
            )}
          </div>

          {/* Competitor Average */}
          <div className="p-3 bg-muted/30 rounded-lg space-y-1">
            <p className="text-xs sm:text-sm text-muted-foreground">Media Concorrenti</p>
            <p className="text-base sm:text-lg font-bold">
              {avgCompetitorPrice > 0 ? formatPrice(avgCompetitorPrice) : "-"}
            </p>
            {lowestCompetitorPrice > 0 && (
              <p className="text-xs sm:text-sm text-muted-foreground">
                Min: {formatPrice(lowestCompetitorPrice)}
              </p>
            )}
            {avgCompetitorPrice > 0 && (
              <p className="text-[10px] sm:text-xs text-muted-foreground">+ IVA</p>
            )}
          </div>
        </div>

        {/* Suggestion Reason */}
        {suggestion?.reason && (
          <div className="flex items-start gap-2 p-3 bg-muted rounded-lg">
            {isValid ? (
              <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-primary shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-destructive shrink-0 mt-0.5" />
            )}
            <p className="text-xs sm:text-sm">{suggestion.reason}</p>
          </div>
        )}

        {/* Price Difference Visual - Mobile optimized */}
        {suggestedPrice > 0 && currentSalePrice > 0 && suggestedPrice !== currentSalePrice && (
          <div className="flex items-center justify-center gap-2 sm:gap-4 p-3 sm:p-4 bg-muted/50 rounded-lg">
            <div className="text-center flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground">Attuale</p>
              <p className="text-sm sm:text-base font-bold">{formatPrice(currentSalePrice)}</p>
              <p className="text-[10px] text-muted-foreground">+ IVA</p>
            </div>
            <div className="flex flex-col items-center">
              <ArrowRight className="h-5 w-5 sm:h-6 sm:w-6 text-muted-foreground" />
              <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                {formatPercent(((suggestedPrice - currentSalePrice) / currentSalePrice) * 100)}
              </p>
            </div>
            <div className="text-center flex-1">
              <p className="text-xs sm:text-sm text-muted-foreground">Suggerito</p>
              <p className={`text-sm sm:text-base font-bold ${!isValid ? "text-destructive" : "text-primary"}`}>
                {formatPrice(suggestedPrice)}
              </p>
              <p className="text-[10px] text-muted-foreground">+ IVA</p>
            </div>
            <div className="hidden sm:block text-center ml-2">
              {suggestedPrice < currentSalePrice ? (
                <TrendingDown className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
              ) : (
                <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-destructive" />
              )}
            </div>
          </div>
        )}

        {/* Configuration */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 pt-4 border-t">
          {/* Min Margin Setting */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <Label htmlFor="minMargin" className="text-sm">Soglia Margine Minimo</Label>
              <p className="text-xs text-muted-foreground hidden sm:block">Percentuale minima di guadagno</p>
            </div>
            <div className="flex gap-2">
              <Input
                id="minMargin"
                type="number"
                value={minMargin}
                onChange={(e) => setMinMargin(e.target.value)}
                className="w-20 h-9"
                min="0"
                max="100"
                step="0.5"
              />
              <span className="flex items-center text-sm text-muted-foreground">%</span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleMinMarginChange}
                disabled={updating}
                className="h-9"
              >
                Salva
              </Button>
            </div>
          </div>

          {/* Auto Apply Toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5 flex-1">
              <Label className="text-sm">Applica Automaticamente</Label>
              <p className="text-xs text-muted-foreground">
                Aggiorna quando trovato
              </p>
            </div>
            <Switch
              checked={pricingConfig?.auto_apply_suggested || false}
              onCheckedChange={handleAutoApplyToggle}
              disabled={updating || !isValid}
            />
          </div>
        </div>

        {/* Action Buttons - Mobile optimized */}
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-4">
          <Button
            onClick={handleApply}
            disabled={updating || !suggestedPrice || !isValid}
            className="flex-1 h-10 sm:h-9"
          >
            {updating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            <span className="text-sm">Applica Prezzo</span>
          </Button>
          <Button
            variant="outline"
            onClick={onSearch}
            disabled={searching}
            className="h-10 sm:h-9"
          >
            {searching ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            <span className="text-sm">Analizza Ora</span>
          </Button>
        </div>

        {/* Last Analysis Info */}
        {pricingConfig?.last_ai_analysis_at && (
          <p className="text-[10px] sm:text-xs text-muted-foreground text-center pt-2">
            Ultima analisi: {new Date(pricingConfig.last_ai_analysis_at).toLocaleString("it-IT")}
            {suggestion?.sources_count && ` • ${suggestion.sources_count} fonti`}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
