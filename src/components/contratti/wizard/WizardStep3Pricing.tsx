import { useMemo } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Euro, Copy, Palette, Info, ArrowRight, Target, TrendingUp, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { ContractFormData } from "./ContractWizard";
import type { BillingFrequency } from "@/hooks/useContracts";
import { 
  BILLING_FREQUENCY_MULTIPLIERS, 
  BILLING_FREQUENCY_LABELS,
  calculateIncludedCopiesPerPeriod,
  calculateEarlyTerminationPenalty,
} from "@/hooks/useContractCalculations";
import { CounterGroupPreviewCard } from "./CounterGroupPreviewCard";
import { EarlyTerminationPreview } from "./EarlyTerminationPreview";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
  selectedMachineType?: string;
}

const billingFrequencies: { value: BillingFrequency; label: string; multiplier: number }[] = [
  { value: "mensile", label: "Mensile", multiplier: 1 },
  { value: "trimestrale", label: "Trimestrale", multiplier: 3 },
  { value: "semestrale", label: "Semestrale", multiplier: 6 },
  { value: "annuale", label: "Annuale", multiplier: 12 },
];

export function WizardStep3Pricing({ formData, updateFormData, selectedMachineType }: Props) {
  const isCarnetContract = formData.contract_type === "carnet_ore";
  const isMonoMachine = selectedMachineType === "mono";
  const isAbsoluteMono = formData.threshold_type_mono === "absolute";
  const isAbsoluteColor = formData.threshold_type_color === "absolute";
  const pageFormat = formData.default_page_format ?? "a4";
  const isA5 = pageFormat === "a5";
  const fmtSuffix = isA5 ? " (A5)" : "";

  // Calculate included copies per period for preview
  const includedBwPerPeriod = useMemo(() => 
    calculateIncludedCopiesPerPeriod(formData.included_copies_bw, formData.copies_billing_frequency_mono),
    [formData.included_copies_bw, formData.copies_billing_frequency_mono]
  );

  const includedColorPerPeriod = useMemo(() => 
    calculateIncludedCopiesPerPeriod(formData.included_copies_color, formData.copies_billing_frequency_color),
    [formData.included_copies_color, formData.copies_billing_frequency_color]
  );

  // Early termination penalty calculation
  const earlyTerminationCalc = useMemo(() => {
    const remainingMonths = formData.duration_months;
    const penaltyAmount = calculateEarlyTerminationPenalty(formData.monthly_fee, remainingMonths);
    return {
      remainingMonths,
      monthlyFee: formData.monthly_fee,
      penaltyAmount,
      proRataAbsoluteThresholdMono: 0,
      proRataAbsoluteThresholdColor: 0,
    };
  }, [formData.monthly_fee, formData.duration_months]);

  // Counter group previews for display
  const counterGroupBw = useMemo(() => ({
    name: isAbsoluteMono ? "Soglia Assoluta B/N" : "Gruppo Contatori B/N",
    type: "bw" as const,
    frequency: formData.copies_billing_frequency_mono,
    includedCopiesPerPeriod: isAbsoluteMono ? formData.absolute_threshold_mono : includedBwPerPeriod,
    extraCopyCost: formData.extra_copy_cost_bw,
    tiers: isAbsoluteMono
      ? [
          { from: 0, to: formData.absolute_threshold_mono, pricePerCopy: 0, label: "Incluse (totale contratto)" },
          { from: formData.absolute_threshold_mono + 1, to: null, pricePerCopy: formData.extra_copy_cost_bw, label: "Eccedenze" },
        ]
      : [
          { from: 0, to: includedBwPerPeriod, pricePerCopy: 0, label: "Incluse" },
          { from: includedBwPerPeriod + 1, to: null, pricePerCopy: formData.extra_copy_cost_bw, label: "Eccedenze" },
        ],
  }), [isAbsoluteMono, formData.absolute_threshold_mono, includedBwPerPeriod, formData.copies_billing_frequency_mono, formData.extra_copy_cost_bw]);

  const counterGroupColor = useMemo(() => ({
    name: isAbsoluteColor ? "Soglia Assoluta Colore" : "Gruppo Contatori Colore",
    type: "color" as const,
    frequency: formData.copies_billing_frequency_color,
    includedCopiesPerPeriod: isAbsoluteColor ? formData.absolute_threshold_color : includedColorPerPeriod,
    extraCopyCost: formData.extra_copy_cost_color,
    tiers: isAbsoluteColor
      ? [
          { from: 0, to: formData.absolute_threshold_color, pricePerCopy: 0, label: "Incluse (totale contratto)" },
          { from: formData.absolute_threshold_color + 1, to: null, pricePerCopy: formData.extra_copy_cost_color, label: "Eccedenze" },
        ]
      : [
          { from: 0, to: includedColorPerPeriod, pricePerCopy: 0, label: "Incluse" },
          { from: includedColorPerPeriod + 1, to: null, pricePerCopy: formData.extra_copy_cost_color, label: "Eccedenze" },
        ],
  }), [isAbsoluteColor, formData.absolute_threshold_color, includedColorPerPeriod, formData.copies_billing_frequency_color, formData.extra_copy_cost_color]);

  // Absolute threshold per period
  const absoluteThresholdBwPerPeriod = useMemo(() => {
    if (!isAbsoluteMono || !formData.absolute_threshold_mono) return 0;
    const periodsInContract = Math.ceil(formData.duration_months / BILLING_FREQUENCY_MULTIPLIERS[formData.copies_billing_frequency_mono]);
    return Math.round(formData.absolute_threshold_mono / periodsInContract);
  }, [isAbsoluteMono, formData.absolute_threshold_mono, formData.duration_months, formData.copies_billing_frequency_mono]);

  const absoluteThresholdColorPerPeriod = useMemo(() => {
    if (!isAbsoluteColor || !formData.absolute_threshold_color) return 0;
    const periodsInContract = Math.ceil(formData.duration_months / BILLING_FREQUENCY_MULTIPLIERS[formData.copies_billing_frequency_color]);
    return Math.round(formData.absolute_threshold_color / periodsInContract);
  }, [isAbsoluteColor, formData.absolute_threshold_color, formData.duration_months, formData.copies_billing_frequency_color]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Euro className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">
          {isCarnetContract ? "Configurazione Carnet" : "Canoni e Copie"}
        </h2>
      </div>

      {isCarnetContract ? (
        /* Carnet Contract Fields */
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="carnet_hours">Ore Carnet *</Label>
            <Input
              id="carnet_hours"
              type="number"
              min="1"
              value={formData.carnet_hours || ""}
              onChange={(e) => updateFormData({ carnet_hours: parseFloat(e.target.value) || 0 })}
              placeholder="Es: 10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="carnet_hourly_rate">Tariffa Oraria (€)</Label>
            <Input
              id="carnet_hourly_rate"
              type="number"
              min="0"
              step="0.01"
              value={formData.carnet_hourly_rate || ""}
              onChange={(e) => updateFormData({ carnet_hourly_rate: parseFloat(e.target.value) || 0 })}
              placeholder="Es: 50.00"
            />
          </div>
        </div>
      ) : (
        /* Standard Contract Fields */
        <>
          {/* Canone Section */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Euro className="h-4 w-4" />
                Canone
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="monthly_fee">Canone Mensile (€ + IVA) *</Label>
                  <Input
                    id="monthly_fee"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.is_gift ? 0 : (formData.monthly_fee || "")}
                    onChange={(e) => updateFormData({ monthly_fee: parseFloat(e.target.value) || 0 })}
                    placeholder={formData.is_gift ? "OMAGGIO" : "Es: 150.00"}
                    disabled={formData.is_gift}
                    className="font-medium"
                  />
                  {formData.is_gift && (
                    <p className="text-xs text-green-700 dark:text-green-400 flex items-center gap-1">
                      🎁 Contratto in omaggio — canone azzerato
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Frequenza Fatturazione</Label>
                  <Select
                    value={formData.fee_billing_frequency}
                    onValueChange={(value) => updateFormData({ fee_billing_frequency: value as BillingFrequency })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {billingFrequencies.map((freq) => (
                        <SelectItem key={freq.value} value={freq.value}>
                          {freq.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="installation_cost">Costo Installazione (€)</Label>
                  <Input
                    id="installation_cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.installation_cost || ""}
                    onChange={(e) => updateFormData({ installation_cost: parseFloat(e.target.value) || 0 })}
                    placeholder="Es: 100.00"
                  />
                </div>
              </div>

              {/* Fee per period preview */}
              {formData.is_gift ? (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 rounded-lg text-sm border border-green-500/30">
                  <span className="text-muted-foreground">Canone per periodo:</span>
                  <Badge className="bg-green-600 hover:bg-green-700 text-white font-bold">🎁 OMAGGIO</Badge>
                </div>
              ) : formData.monthly_fee > 0 && (
                <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg text-sm border border-primary/10">
                  <span className="text-muted-foreground">Canone per periodo:</span>
                  <Badge variant="default" className="font-bold">
                    € {(formData.monthly_fee * BILLING_FREQUENCY_MULTIPLIERS[formData.fee_billing_frequency]).toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                    /{BILLING_FREQUENCY_LABELS[formData.fee_billing_frequency].toLowerCase().slice(0, -1)}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ============ COPIE B/N SECTION ============ */}
          {/* Formato di conteggio pagine */}
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Copy className="h-4 w-4" />
                Formato di conteggio pagine
                {isA5 && (
                  <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 dark:text-blue-300">
                    A5 — 1 A4 = 2 A5
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RadioGroup
                value={pageFormat}
                onValueChange={(v) => updateFormData({ default_page_format: v as "a4" | "a5" })}
                className="grid grid-cols-2 gap-3"
              >
                <label
                  htmlFor="pf-a4"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${pageFormat === "a4" ? "border-primary bg-primary/5" : ""}`}
                >
                  <RadioGroupItem value="a4" id="pf-a4" className="mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-medium">Formato A4 (default)</div>
                    <p className="text-xs text-muted-foreground">
                      Le copie incluse e le eccedenze sono espresse in pagine A4. La MFP conta 1 click = 1 A4.
                    </p>
                  </div>
                </label>
                <label
                  htmlFor="pf-a5"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer ${pageFormat === "a5" ? "border-primary bg-primary/5" : ""}`}
                >
                  <RadioGroupItem value="a5" id="pf-a5" className="mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-medium">Formato A5</div>
                    <p className="text-xs text-muted-foreground">
                      Copie e prezzi espressi in A5. Conversione automatica: 1 click A4 = 2 pagine A5.
                    </p>
                  </div>
                </label>
              </RadioGroup>
              {isA5 && (
                <Alert className="mt-3">
                  <Info className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Tutte le copie incluse, soglie ed eccedenze inserite in questo step saranno trattate come <strong>pagine A5</strong>. La conversione dai click A4 della multifunzione avviene automaticamente in fatturazione.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* ============ COPIE B/N SECTION ============ */}
          <Card className={isAbsoluteMono ? "border-l-4 border-l-purple-500" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Copy className="h-4 w-4" />
                  Copie Bianco/Nero{fmtSuffix}
                  {isAbsoluteMono && (
                    <Badge variant="outline" className="text-xs border-purple-300 text-purple-700 dark:text-purple-300">
                      <Target className="h-3 w-3 mr-1" />
                      Soglia Assoluta
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="threshold_mono" className="text-xs text-muted-foreground cursor-pointer">
                    Soglia Assoluta
                  </Label>
                  <Switch
                    id="threshold_mono"
                    checked={isAbsoluteMono}
                    onCheckedChange={(checked) => updateFormData({
                      threshold_type_mono: checked ? "absolute" : "relative",
                      ...(checked ? { included_copies_bw: 0 } : { absolute_threshold_mono: 0 }),
                    })}
                  />
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isAbsoluteMono ? (
                <>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="absolute_threshold_mono">Soglia B/N (totale contratto){fmtSuffix}</Label>
                      <Input
                        id="absolute_threshold_mono"
                        type="number"
                        min="0"
                        value={formData.absolute_threshold_mono || ""}
                        onChange={(e) => updateFormData({ absolute_threshold_mono: parseInt(e.target.value) || 0 })}
                        placeholder="Es: 6000"
                      />
                      {absoluteThresholdBwPerPeriod > 0 && (
                        <p className="text-xs text-muted-foreground">
                          ≈ {absoluteThresholdBwPerPeriod.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/periodo
                          {isA5 && (
                            <> · ≈ {Math.round(absoluteThresholdBwPerPeriod / 2).toLocaleString("it-IT")} click A4/periodo</>
                          )}
                        </p>
                      )}
                      {isA5 && formData.absolute_threshold_mono > 0 && (
                        <p className="text-xs text-blue-700 dark:text-blue-300">
                          Equivalente totale: {Math.round(formData.absolute_threshold_mono / 2).toLocaleString("it-IT")} click A4 (1 A4 = 2 A5)
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="extra_copy_cost_bw">Costo Eccedenza (€{isA5 ? "/A5" : ""})</Label>
                      <Input
                        id="extra_copy_cost_bw"
                        type="number"
                        min="0"
                        step="0.001"
                        value={formData.extra_copy_cost_bw || ""}
                        onChange={(e) => updateFormData({ extra_copy_cost_bw: parseFloat(e.target.value) || 0 })}
                        placeholder="Es: 0.01"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Frequenza Fatturazione</Label>
                      <Select
                        value={formData.copies_billing_frequency_mono}
                        onValueChange={(value) => updateFormData({ copies_billing_frequency_mono: value as BillingFrequency })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {billingFrequencies.map((freq) => (
                            <SelectItem key={freq.value} value={freq.value}>
                              {freq.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="included_copies_bw">Copie Incluse (Mensili){fmtSuffix}</Label>
                      <Input
                        id="included_copies_bw"
                        type="number"
                        min="0"
                        value={formData.included_copies_bw || ""}
                        onChange={(e) => updateFormData({ included_copies_bw: parseInt(e.target.value) || 0 })}
                        placeholder="Es: 1000"
                      />
                      {isA5 && formData.included_copies_bw > 0 && (
                        <p className="text-xs text-blue-700 dark:text-blue-300">
                          ≈ {Math.round(formData.included_copies_bw / 2).toLocaleString("it-IT")} click A4/mese sulla MFP
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="extra_copy_cost_bw">Costo Eccedenza (€{isA5 ? "/A5" : ""})</Label>
                      <Input
                        id="extra_copy_cost_bw"
                        type="number"
                        min="0"
                        step="0.001"
                        value={formData.extra_copy_cost_bw || ""}
                        onChange={(e) => updateFormData({ extra_copy_cost_bw: parseFloat(e.target.value) || 0 })}
                        placeholder="Es: 0.01"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Frequenza Fatturazione</Label>
                      <Select
                        value={formData.copies_billing_frequency_mono}
                        onValueChange={(value) => updateFormData({ copies_billing_frequency_mono: value as BillingFrequency })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {billingFrequencies.map((freq) => (
                            <SelectItem key={freq.value} value={freq.value}>
                              {freq.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Real-time calculation preview */}
                  {formData.included_copies_bw > 0 && (
                    <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
                      <span className="text-muted-foreground">Copie per periodo:</span>
                      <span>{formData.included_copies_bw.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/mese</span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      <Badge variant="secondary">
                        {includedBwPerPeriod.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/{BILLING_FREQUENCY_LABELS[formData.copies_billing_frequency_mono].toLowerCase().slice(0, -1)}
                      </Badge>
                      {isA5 && (
                        <span className="ml-auto text-xs text-blue-700 dark:text-blue-300">
                          ≈ {Math.round(includedBwPerPeriod / 2).toLocaleString("it-IT")} click A4/periodo
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* ============ COPIE COLORE SECTION ============ */}
          {!isMonoMachine && (
            <Card className={isAbsoluteColor ? "border-l-4 border-l-purple-500" : ""}>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-orange-500" />
                    Copie Colore{fmtSuffix}
                    {isAbsoluteColor && (
                      <Badge variant="outline" className="text-xs border-purple-300 text-purple-700 dark:text-purple-300">
                        <Target className="h-3 w-3 mr-1" />
                        Soglia Assoluta
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="threshold_color" className="text-xs text-muted-foreground cursor-pointer">
                      Soglia Assoluta
                    </Label>
                    <Switch
                      id="threshold_color"
                      checked={isAbsoluteColor}
                      onCheckedChange={(checked) => updateFormData({
                        threshold_type_color: checked ? "absolute" : "relative",
                        ...(checked ? { included_copies_color: 0 } : { absolute_threshold_color: 0 }),
                      })}
                    />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isAbsoluteColor ? (
                  <>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="absolute_threshold_color">Soglia Colore (totale contratto){fmtSuffix}</Label>
                        <Input
                          id="absolute_threshold_color"
                          type="number"
                          min="0"
                          value={formData.absolute_threshold_color || ""}
                          onChange={(e) => updateFormData({ absolute_threshold_color: parseInt(e.target.value) || 0 })}
                          placeholder="Es: 25000"
                        />
                        {absoluteThresholdColorPerPeriod > 0 && (
                          <p className="text-xs text-muted-foreground">
                            ≈ {absoluteThresholdColorPerPeriod.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/periodo
                            {isA5 && (
                              <> · ≈ {Math.round(absoluteThresholdColorPerPeriod / 2).toLocaleString("it-IT")} click A4/periodo</>
                            )}
                          </p>
                        )}
                        {isA5 && formData.absolute_threshold_color > 0 && (
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            Equivalente totale: {Math.round(formData.absolute_threshold_color / 2).toLocaleString("it-IT")} click A4 (1 A4 = 2 A5)
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="extra_copy_cost_color">Costo Eccedenza (€{isA5 ? "/A5" : ""})</Label>
                        <Input
                          id="extra_copy_cost_color"
                          type="number"
                          min="0"
                          step="0.001"
                          value={formData.extra_copy_cost_color || ""}
                          onChange={(e) => updateFormData({ extra_copy_cost_color: parseFloat(e.target.value) || 0 })}
                          placeholder="Es: 0.10"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Frequenza Fatturazione</Label>
                        <Select
                          value={formData.copies_billing_frequency_color}
                          onValueChange={(value) => updateFormData({ copies_billing_frequency_color: value as BillingFrequency })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {billingFrequencies.map((freq) => (
                              <SelectItem key={freq.value} value={freq.value}>
                                {freq.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="included_copies_color">Copie Incluse (Mensili){fmtSuffix}</Label>
                        <Input
                          id="included_copies_color"
                          type="number"
                          min="0"
                          value={formData.included_copies_color || ""}
                          onChange={(e) => updateFormData({ included_copies_color: parseInt(e.target.value) || 0 })}
                          placeholder="Es: 700"
                        />
                        {isA5 && formData.included_copies_color > 0 && (
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            ≈ {Math.round(formData.included_copies_color / 2).toLocaleString("it-IT")} click A4/mese sulla MFP
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="extra_copy_cost_color">Costo Eccedenza (€{isA5 ? "/A5" : ""})</Label>
                        <Input
                          id="extra_copy_cost_color"
                          type="number"
                          min="0"
                          step="0.001"
                          value={formData.extra_copy_cost_color || ""}
                          onChange={(e) => updateFormData({ extra_copy_cost_color: parseFloat(e.target.value) || 0 })}
                          placeholder="Es: 0.10"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Frequenza Fatturazione</Label>
                        <Select
                          value={formData.copies_billing_frequency_color}
                          onValueChange={(value) => updateFormData({ copies_billing_frequency_color: value as BillingFrequency })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {billingFrequencies.map((freq) => (
                              <SelectItem key={freq.value} value={freq.value}>
                                {freq.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Real-time calculation preview */}
                    {formData.included_copies_color > 0 && (
                      <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-sm">
                        <span className="text-muted-foreground">Copie per periodo:</span>
                        <span>{formData.included_copies_color.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/mese</span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground" />
                        <Badge variant="secondary" className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-200">
                          {includedColorPerPeriod.toLocaleString("it-IT")} {isA5 ? "A5" : "copie"}/{BILLING_FREQUENCY_LABELS[formData.copies_billing_frequency_color].toLowerCase().slice(0, -1)}
                        </Badge>
                        {isA5 && (
                          <span className="ml-auto text-xs text-blue-700 dark:text-blue-300">
                            ≈ {Math.round(includedColorPerPeriod / 2).toLocaleString("it-IT")} click A4/periodo
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Mono machine info */}
          {isMonoMachine && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                La macchina selezionata è monocromatica. Le copie colore non sono disponibili.
              </AlertDescription>
            </Alert>
          )}

          <Separator />

          {/* Recupero Economico Section */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-500" />
                Recupero Economico Copie Non Utilizzate
                <Badge variant="outline" className="text-xs">Premium</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div>
                  <Label htmlFor="enable_copy_recovery" className="cursor-pointer">
                    Attiva Recupero Economico
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Il cliente può recuperare una parte delle copie non utilizzate
                  </p>
                </div>
                <Switch
                  id="enable_copy_recovery"
                  checked={formData.recovery_enabled || false}
                  onCheckedChange={(checked) => updateFormData({ recovery_enabled: checked })}
                />
              </div>

              {formData.recovery_enabled && (
                <div className="space-y-4 pt-2">
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="recovery_percentage">% Recuperabile</Label>
                      <Input
                        id="recovery_percentage"
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={formData.recovery_percentage || 20}
                        onChange={(e) => updateFormData({ recovery_percentage: parseFloat(e.target.value) || 0 })}
                        placeholder="Es: 20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="recovery_value_bw">Valore Recupero B/N (€)</Label>
                      <Input
                        id="recovery_value_bw"
                        type="number"
                        min="0"
                        step="0.001"
                        value={formData.recovery_value_bw || 0.002}
                        onChange={(e) => updateFormData({ recovery_value_bw: parseFloat(e.target.value) || 0 })}
                        placeholder="Es: 0.002"
                      />
                    </div>
                    {!isMonoMachine && (
                      <div className="space-y-2">
                        <Label htmlFor="recovery_value_color">Valore Recupero Colore (€)</Label>
                        <Input
                          id="recovery_value_color"
                          type="number"
                          min="0"
                          step="0.001"
                          value={formData.recovery_value_color || 0.02}
                          onChange={(e) => updateFormData({ recovery_value_color: parseFloat(e.target.value) || 0 })}
                          placeholder="Es: 0.02"
                        />
                      </div>
                    )}
                  </div>
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      Il recupero si applica solo se il cliente produce meno copie delle incluse, non si accumula tra periodi e non si applica in caso di recesso anticipato.
                    </AlertDescription>
                  </Alert>
                </div>
              )}
            </CardContent>
          </Card>

          <Separator />

          {/* Preview Section */}
          <div className="space-y-4">
            <h3 className="font-medium flex items-center gap-2">
              Riepilogo Automatico
              <Badge variant="outline" className="text-xs">Anteprima</Badge>
            </h3>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* B/N Preview */}
              {(isAbsoluteMono ? formData.absolute_threshold_mono > 0 : formData.included_copies_bw > 0) && (
                <CounterGroupPreviewCard group={counterGroupBw} />
              )}
              {/* Color Preview */}
              {!isMonoMachine && (isAbsoluteColor ? formData.absolute_threshold_color > 0 : formData.included_copies_color > 0) && (
                <CounterGroupPreviewCard group={counterGroupColor} />
              )}
            </div>

            {/* Early Termination Preview */}
            {formData.monthly_fee > 0 && (
              <EarlyTerminationPreview 
                calculation={earlyTerminationCalc}
                durationMonths={formData.duration_months}
                hasAbsoluteThreshold={isAbsoluteMono || isAbsoluteColor}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}
