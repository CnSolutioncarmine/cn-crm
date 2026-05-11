import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EPPModel } from "../types/epp";
import { ShippingMethod } from "./types";
import { FileText, Palette, Percent, Truck, MapPin, CheckCircle2, TrendingDown, Clock, Package, AlertTriangle } from "lucide-react";
import { useCalculatorSettings } from "@/hooks/useCalculatorSettings";
import { useShippingCostCalculator } from "@/hooks/useShippingCostCalculator";
import { useTonerConsumption, TonerData } from "@/hooks/useTonerConsumption";
import { InstallationAddressInput } from "./InstallationAddressInput";
import type { RouteInfo } from "@/lib/geoUtils";
import { PrinterModel } from "../types/printers";

interface VolumeInputProps {
  model: EPPModel;
  printer?: PrinterModel | null;
  monthlyMono: number;
  monthlyColor: number;
  coveragePercent?: number;
  shippingMethod?: ShippingMethod;
  clientDistanceKm?: number;
  durationMonths?: number;
  isEpson?: boolean;
  // Installation address props
  installationAddress?: string;
  installationCity?: string;
  installationCap?: string;
  installationProvince?: string;
  installationLat?: number | null;
  installationLon?: number | null;
  // Route info from Mapbox Directions API
  routeDistanceKm?: number | null;
  routeDurationMinutes?: number | null;
  onMonoChange: (value: number) => void;
  onColorChange: (value: number) => void;
  onCoverageChange?: (value: number) => void;
  onShippingMethodChange?: (value: ShippingMethod) => void;
  onDistanceChange?: (value: number) => void;
  // Installation address handlers
  onInstallationAddressChange?: (value: string) => void;
  onInstallationCityChange?: (value: string) => void;
  onInstallationCapChange?: (value: string) => void;
  onInstallationProvinceChange?: (value: string) => void;
  onInstallationCoordinatesChange?: (lat: number | null, lon: number | null) => void;
  onRouteCalculated?: (routeInfo: RouteInfo) => void;
  // Callback for calculated shipments
  onCalculatedShippingsChange?: (shippingsPerYear: number) => void;
}

export function VolumeInput({ 
  model, 
  printer,
  monthlyMono, 
  monthlyColor, 
  coveragePercent = 5,
  shippingMethod = "courier",
  clientDistanceKm = 20,
  durationMonths = 60,
  isEpson = true,
  installationAddress = "",
  installationCity = "",
  installationCap = "",
  installationProvince = "",
  installationLat = null,
  installationLon = null,
  routeDistanceKm = null,
  routeDurationMinutes = null,
  onMonoChange, 
  onColorChange,
  onCoverageChange,
  onShippingMethodChange,
  onDistanceChange,
  onInstallationAddressChange,
  onInstallationCityChange,
  onInstallationCapChange,
  onInstallationProvinceChange,
  onInstallationCoordinatesChange,
  onRouteCalculated,
  onCalculatedShippingsChange,
}: VolumeInputProps) {
  const { costSettings } = useCalculatorSettings();
  
  const isColor = model.category === "color";
  const totalVolume = monthlyMono + monthlyColor;

  // Extract toner data from printer if available
  const tonerData: TonerData | null = printer?.toner ? {
    monoCostPerPage: printer.toner.monoCostPerPage,
    monoCartridgePrice: printer.toner.monoCartridgePrice,
    monoYield: printer.toner.monoYield,
    colorCostPerPage: printer.toner.colorCostPerPage,
    colorCartridgePrice: printer.toner.colorCartridgePrice,
    colorYield: printer.toner.colorYield,
  } : null;

  // Calculate toner consumption based on coverage
  const tonerConsumption = useTonerConsumption(
    monthlyMono,
    monthlyColor,
    coveragePercent,
    durationMonths,
    tonerData,
    isColor
  );

  // Use calculated shipments or fallback to settings
  const effectiveShippingsPerYear = tonerData 
    ? Math.max(1, Math.ceil(tonerConsumption.calculatedShippingsPerYear))
    : costSettings.shippingsPerYear;

  // Notify parent of calculated shipments when they change
  React.useEffect(() => {
    if (!isEpson && tonerData && onCalculatedShippingsChange) {
      onCalculatedShippingsChange(effectiveShippingsPerYear);
    }
  }, [effectiveShippingsPerYear, isEpson, tonerData, onCalculatedShippingsChange]);

  // Use Mapbox travel time for more accurate technician cost calculation
  const shippingComparison = useShippingCostCalculator(
    routeDistanceKm ?? clientDistanceKm,  // Prefer road distance over manual
    effectiveShippingsPerYear,
    durationMonths,
    routeDurationMinutes  // Pass Mapbox travel time
  );

  const getVolumeLevel = (volume: number) => {
    if (volume < 2000) return { label: "Basso", color: "bg-green-500" };
    if (volume < 5000) return { label: "Medio", color: "bg-yellow-500" };
    if (volume < 10000) return { label: "Alto", color: "bg-orange-500" };
    return { label: "Molto Alto", color: "bg-red-500" };
  };

  const volumeLevel = getVolumeLevel(totalVolume);

  // Calculate coverage multiplier info
  const coverageMultiplier = coveragePercent / 5;

  // Format time for display
  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${Math.round(minutes)} min`;
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
  };

  // Get coverage impact badge color
  const getCoverageImpactColor = (impact: string) => {
    switch (impact) {
      case "low": return "bg-green-500";
      case "medium": return "bg-yellow-500";
      case "high": return "bg-orange-500";
      case "very_high": return "bg-red-500";
      default: return "bg-muted";
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Volumi mensili stimati</h2>
        <p className="text-muted-foreground">
          Inserisci i volumi di stampa mensili previsti per il cliente
        </p>
      </div>

      <div className="max-w-xl mx-auto space-y-6">
        {/* Mono Volume */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Copie Mono (B/N)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Slider
                value={[monthlyMono]}
                onValueChange={([v]) => onMonoChange(v)}
                min={100}
                max={50000}
                step={100}
                className="flex-1"
              />
              <Input
                type="number"
                value={monthlyMono}
                onChange={(e) => onMonoChange(parseInt(e.target.value) || 0)}
                className="w-28"
              />
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>100</span>
              <span>50.000</span>
            </div>
          </CardContent>
        </Card>

        {/* Color Volume */}
        {isColor && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Copie Colore
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Slider
                  value={[monthlyColor]}
                  onValueChange={([v]) => onColorChange(v)}
                  min={0}
                  max={30000}
                  step={100}
                  className="flex-1"
                />
                <Input
                  type="number"
                  value={monthlyColor}
                  onChange={(e) => onColorChange(parseInt(e.target.value) || 0)}
                  className="w-28"
                />
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>0</span>
                <span>30.000</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Coverage and Shipping - Only for non-EPP (Brother/Toshiba or Epson without EPP) */}
        {!isEpson && (
          <>
            {/* Coverage Percentage */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Percent className="h-5 w-5" />
                  Copertura Media Pagina
                </CardTitle>
                <CardDescription>
                  Percentuale di inchiostro/toner per pagina (base: 5%)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <Slider
                    value={[coveragePercent]}
                    onValueChange={([v]) => onCoverageChange?.(v)}
                    min={5}
                    max={50}
                    step={5}
                    className="flex-1"
                  />
                  <div className="w-24 text-center">
                    <Badge variant="secondary" className="text-lg px-3 py-1">
                      {coveragePercent}%
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>5%</span>
                  <span>50%</span>
                </div>
                {coveragePercent > 5 && (
                  <p className="text-sm text-orange-600 bg-orange-50 dark:bg-orange-950 p-2 rounded">
                    ⚠️ Costo toner sarà {coverageMultiplier}x rispetto al costo base (5%)
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Toner Consumption Preview */}
            {tonerData && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Stima Consumo Toner
                  </CardTitle>
                  <CardDescription>
                    Calcolo automatico in base a volume e copertura
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    {/* Effective Yield */}
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Resa effettiva toner</p>
                      <p className="text-lg font-semibold">
                        {tonerConsumption.effectiveMonoYield.toLocaleString()} pag
                      </p>
                      {coveragePercent > 5 && (
                        <p className="text-xs text-muted-foreground">
                          (base: {tonerData.monoYield?.toLocaleString()} @ 5%)
                        </p>
                      )}
                    </div>

                    {/* Total Copies */}
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Copie totali contratto</p>
                      <p className="text-lg font-semibold">
                        {tonerConsumption.totalMonoCopies.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        ({monthlyMono.toLocaleString()}/mese × {durationMonths} mesi)
                      </p>
                    </div>

                    {/* Cartridges Consumed */}
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Cartucce stimate</p>
                      <p className="text-lg font-semibold">
                        {tonerConsumption.monoCartridgesConsumed.toFixed(1)} cartucce
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Mono: €{tonerConsumption.monoTonerCost.toFixed(0)} totale
                      </p>
                    </div>

                    {/* Shipments Per Year */}
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground">Spedizioni/anno</p>
                      <p className="text-lg font-semibold flex items-center gap-2">
                        ~{effectiveShippingsPerYear}
                        <Badge className={getCoverageImpactColor(tonerConsumption.coverageImpact)}>
                          {tonerConsumption.coverageImpact === "low" && "Standard"}
                          {tonerConsumption.coverageImpact === "medium" && "Normale"}
                          {tonerConsumption.coverageImpact === "high" && "Frequente"}
                          {tonerConsumption.coverageImpact === "very_high" && "Intensivo"}
                        </Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        ({tonerConsumption.totalShippingsInContract} totali in {durationMonths/12} anni)
                      </p>
                    </div>
                  </div>

                  {/* Warning for high coverage */}
                  {tonerConsumption.coverageImpact === "high" || tonerConsumption.coverageImpact === "very_high" ? (
                    <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-950/30">
                      <AlertTriangle className="h-4 w-4 text-orange-500" />
                      <AlertDescription className="text-sm">
                        {tonerConsumption.suggestion}
                      </AlertDescription>
                    </Alert>
                  ) : null}

                  {/* Color toner info if applicable */}
                  {isColor && tonerData.colorYield && (
                    <div className="pt-3 border-t">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Toner colore:</span>{" "}
                          <span className="font-medium">{tonerConsumption.colorCartridgesConsumed.toFixed(1)} cart.</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Costo colore:</span>{" "}
                          <span className="font-medium">€{tonerConsumption.colorTonerCost.toFixed(0)}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Installation Address with Mapbox Autocomplete */}
            <InstallationAddressInput
              address={installationAddress}
              city={installationCity}
              cap={installationCap}
              province={installationProvince}
              lat={installationLat}
              lon={installationLon}
              calculatedDistanceKm={installationLat !== null ? (routeDistanceKm ?? clientDistanceKm) : null}
              routeDurationMinutes={routeDurationMinutes}
              onAddressChange={onInstallationAddressChange || (() => {})}
              onCityChange={onInstallationCityChange || (() => {})}
              onCapChange={onInstallationCapChange || (() => {})}
              onProvinceChange={onInstallationProvinceChange || (() => {})}
              onCoordinatesChange={onInstallationCoordinatesChange || (() => {})}
              onDistanceCalculated={onDistanceChange || (() => {})}
              onRouteCalculated={onRouteCalculated || (() => {})}
            />

            {/* Manual Client Distance (fallback) */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Distanza Cliente
                </CardTitle>
                <CardDescription>
                  Distanza dalla sede per calcolo costo consegna tecnico
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <Slider
                    value={[clientDistanceKm]}
                    onValueChange={([v]) => onDistanceChange?.(v)}
                    min={1}
                    max={100}
                    step={1}
                    className="flex-1"
                  />
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={clientDistanceKm}
                      onChange={(e) => onDistanceChange?.(parseInt(e.target.value) || 1)}
                      className="w-20"
                      min={1}
                    />
                    <span className="text-muted-foreground">km</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>1 km</span>
                  <span>100 km</span>
                </div>
              </CardContent>
            </Card>

            {/* Shipping Method with Smart Comparison */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-5 w-5" />
                  Metodo Consegna Toner
                </CardTitle>
                <CardDescription>
                  Confronto automatico basato sulla distanza cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Comparison Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Courier Option */}
                  <div 
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      shippingMethod === "courier" 
                        ? "border-primary bg-primary/5" 
                        : "border-muted hover:border-muted-foreground/50"
                    }`}
                    onClick={() => onShippingMethodChange?.("courier")}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium">📦 Corriere</span>
                      {shippingComparison.recommended === "courier" && (
                        <Badge variant="default" className="text-xs">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Consigliato
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="text-xl font-bold text-primary">
                        €{shippingComparison.courier.costPerShipment.toFixed(2)}<span className="text-sm font-normal text-muted-foreground">/sped.</span>
                      </p>
                      <p className="text-muted-foreground">~24-48h consegna</p>
                      <p className="text-xs text-muted-foreground">
                        Anno: €{shippingComparison.courier.annualCost.toFixed(0)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Contratto: €{shippingComparison.courier.totalContractCost.toFixed(0)}
                      </p>
                    </div>
                  </div>

                  {/* Technician Option */}
                  <div 
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      shippingMethod === "technician" 
                        ? "border-primary bg-primary/5" 
                        : "border-muted hover:border-muted-foreground/50"
                    }`}
                    onClick={() => onShippingMethodChange?.("technician")}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium">🔧 Tecnico</span>
                      {shippingComparison.recommended === "technician" && (
                        <Badge variant="default" className="text-xs">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Consigliato
                        </Badge>
                      )}
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="text-xl font-bold text-primary">
                        €{shippingComparison.technician.costPerShipment.toFixed(2)}<span className="text-sm font-normal text-muted-foreground">/sped.</span>
                      </p>
                      <p className="text-muted-foreground">
                        ~{formatTime(shippingComparison.technician.deliveryTimeMinutes || 0)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Anno: €{shippingComparison.technician.annualCost.toFixed(0)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Contratto: €{shippingComparison.technician.totalContractCost.toFixed(0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recommendation Alert */}
                <Alert className={shippingComparison.recommended === "courier" ? "border-blue-200 bg-blue-50 dark:bg-blue-950/20" : "border-green-200 bg-green-50 dark:bg-green-950/20"}>
                  <TrendingDown className="h-4 w-4" />
                  <AlertDescription className="space-y-1">
                    <p className="font-medium">
                      {shippingComparison.recommended === "courier" 
                        ? `✅ Consigliato: Corriere` 
                        : `✅ Consigliato: Tecnico`}
                    </p>
                    <p className="text-sm">
                      Risparmi <strong>€{shippingComparison.savings.toFixed(0)}</strong> sull'intera durata del contratto
                      {shippingComparison.annualSavings > 0 && (
                        <span className="text-muted-foreground"> (€{shippingComparison.annualSavings.toFixed(0)}/anno)</span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      📍 Break-even: {shippingComparison.breakEvenDistanceKm.toFixed(1)} km 
                      {(routeDistanceKm ?? clientDistanceKm) <= shippingComparison.breakEvenDistanceKm 
                        ? " — sotto questa distanza conviene il tecnico"
                        : " — oltre questa distanza conviene il corriere"}
                    </p>
                    {shippingComparison.isMapboxTime && (
                      <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Tempo viaggio calcolato con limiti di velocità reali
                      </p>
                    )}
                  </AlertDescription>
                </Alert>

                {/* Technician Cost Breakdown */}
                <details className="text-xs text-muted-foreground">
                  <summary className="cursor-pointer hover:text-foreground">
                    Dettaglio calcolo costo tecnico
                  </summary>
                  <div className="mt-2 p-2 bg-muted/50 rounded space-y-1">
                    <p>Distanza: {(routeDistanceKm ?? clientDistanceKm).toFixed(1)} km × 2 = {((routeDistanceKm ?? clientDistanceKm) * 2).toFixed(1)} km (A/R)
                      {routeDistanceKm != null && <span className="text-green-600"> (su strada)</span>}
                    </p>
                    <p>Tempo viaggio: {formatTime(shippingComparison.technician.breakdown.travelTimeMinutes)}
                      {shippingComparison.isMapboxTime && <span className="text-green-600"> (da Mapbox)</span>}
                    </p>
                    <p>Tempo consegna: {costSettings.technicianMinDeliveryTime} min</p>
                    <p>Costo lavoro: €{shippingComparison.technician.breakdown.laborCost.toFixed(2)}</p>
                    <p>Costo viaggio: €{shippingComparison.technician.breakdown.travelCost.toFixed(2)} ({costSettings.technicianCostPerKm}€/km)</p>
                    <p className="font-medium pt-1 border-t">
                      Totale: €{shippingComparison.technician.costPerShipment.toFixed(2)}/spedizione
                    </p>
                  </div>
                </details>

                <p className="text-sm text-muted-foreground">
                  {tonerData 
                    ? `📦 ${effectiveShippingsPerYear} spedizioni/anno (calcolate da consumo)`
                    : `Stimate ~${costSettings.shippingsPerYear} spedizioni/anno`
                  }
                </p>
              </CardContent>
            </Card>
          </>
        )}

        {/* Summary */}
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Volume mensile totale</p>
                <p className="text-2xl font-bold">{totalVolume.toLocaleString()} copie</p>
              </div>
              <Badge className={volumeLevel.color}>{volumeLevel.label}</Badge>
            </div>
            {isColor && (
              <div className="mt-3 pt-3 border-t flex gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Mono:</span>{" "}
                  <span className="font-medium">{monthlyMono.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Colore:</span>{" "}
                  <span className="font-medium">{monthlyColor.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Ratio:</span>{" "}
                  <span className="font-medium">
                    {totalVolume > 0 ? ((monthlyColor / totalVolume) * 100).toFixed(0) : 0}% colore
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
