import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BillingType, PaymentTerms } from "./types";
import { Building2, Calendar, Banknote, CreditCard, AlertTriangle, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface FinancingConfigProps {
  clientName: string;
  durationMonths: 24 | 36 | 48 | 60 | 72;
  billingType: BillingType;
  paymentTerms: PaymentTerms;
  fee: number;
  // Minimum fees (break-even - all costs included)
  minimumFeeMonthly?: number;
  minimumFeeQuarterly?: number;
  // Recommended fees (break-even + margin)
  suggestedFeeMonthly?: number;
  suggestedFeeQuarterly?: number;
  targetMarginPercent?: number;
  onClientNameChange: (value: string) => void;
  onDurationChange: (value: 24 | 36 | 48 | 60 | 72) => void;
  onBillingTypeChange: (value: BillingType) => void;
  onPaymentTermsChange: (value: PaymentTerms) => void;
  onFeeChange: (value: number) => void;
}

export function FinancingConfig({
  clientName,
  durationMonths,
  billingType,
  paymentTerms,
  fee,
  minimumFeeMonthly,
  minimumFeeQuarterly,
  suggestedFeeMonthly,
  suggestedFeeQuarterly,
  targetMarginPercent = 20,
  onClientNameChange,
  onDurationChange,
  onBillingTypeChange,
  onPaymentTermsChange,
  onFeeChange,
}: FinancingConfigProps) {
  const durations = [
    { value: 24, label: "24 mesi", years: "2 anni" },
    { value: 36, label: "36 mesi", years: "3 anni" },
    { value: 48, label: "48 mesi", years: "4 anni" },
    { value: 60, label: "60 mesi", years: "5 anni" },
    { value: 72, label: "72 mesi", years: "6 anni" },
  ];

  const numeroRate = billingType === "mensile" ? durationMonths : Math.floor(durationMonths / 3);
  const totaleRate = fee * numeroRate;

  // Get current minimum fee based on billing type
  const currentMinimumFee = billingType === "mensile" ? minimumFeeMonthly : minimumFeeQuarterly;
  const isBelowMinimum = currentMinimumFee && fee > 0 && fee < currentMinimumFee;

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Configurazione Contratto</h2>
        <p className="text-muted-foreground">
          Imposta i parametri del finanziamento
        </p>
      </div>

      <div className="max-w-2xl mx-auto space-y-6">
        {/* Cliente */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Cliente
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              placeholder="Ragione sociale cliente"
              value={clientName}
              onChange={(e) => onClientNameChange(e.target.value)}
              className="text-lg"
            />
          </CardContent>
        </Card>

        {/* Durata */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Durata Contratto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-2">
              {durations.map((d) => (
                <button
                  key={d.value}
                  onClick={() => onDurationChange(d.value as 24 | 36 | 48 | 60 | 72)}
                  className={cn(
                    "p-3 rounded-lg border text-center transition-all",
                    durationMonths === d.value
                      ? "border-primary bg-primary/10 ring-2 ring-primary"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <p className="font-semibold">{d.value}</p>
                  <p className="text-xs text-muted-foreground">{d.years}</p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Fatturazione */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Fatturazione
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => onBillingTypeChange("mensile")}
                className={cn(
                  "p-4 rounded-lg border text-center transition-all",
                  billingType === "mensile"
                    ? "border-primary bg-primary/10 ring-2 ring-primary"
                    : "border-border hover:border-primary/50"
                )}
              >
                <p className="font-semibold">Mensile</p>
                <p className="text-xs text-muted-foreground">Spese incasso: €3/rata</p>
              </button>
              <button
                onClick={() => onBillingTypeChange("trimestrale")}
                className={cn(
                  "p-4 rounded-lg border text-center transition-all",
                  billingType === "trimestrale"
                    ? "border-primary bg-primary/10 ring-2 ring-primary"
                    : "border-border hover:border-primary/50"
                )}
              >
                <p className="font-semibold">Trimestrale</p>
                <p className="text-xs text-muted-foreground">Spese incasso: €4/rata</p>
              </button>
            </div>

            <div>
              <Label className="text-sm text-muted-foreground">Termini di pagamento</Label>
              <Select value={paymentTerms} onValueChange={(v) => onPaymentTermsChange(v as PaymentTerms)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aVista">A Vista</SelectItem>
                  <SelectItem value="30gg">30 giorni</SelectItem>
                  {billingType === "trimestrale" && (
                    <>
                      <SelectItem value="60gg">60 giorni</SelectItem>
                      <SelectItem value="90gg">90 giorni</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Canone Minimo (Break-Even) */}
        {((minimumFeeMonthly && minimumFeeMonthly > 0) || (minimumFeeQuarterly && minimumFeeQuarterly > 0)) && (
          <Card className="border-amber-500/50 bg-amber-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
                Canone Minimo (Break-Even)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Sotto questo canone si va in perdita. Include: hardware + toner + assistenza + spedizioni + ricambi.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {/* Mensile */}
                <div className={cn(
                  "p-4 border rounded-lg text-center transition-all",
                  billingType === "mensile" 
                    ? "border-amber-500 bg-amber-500/10" 
                    : "border-border opacity-60"
                )}>
                  <p className="text-sm text-muted-foreground font-medium">Mensile</p>
                  <p className="text-xl font-bold text-amber-600 my-1">
                    €{(minimumFeeMonthly || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {durationMonths} rate
                  </p>
                </div>

                {/* Trimestrale */}
                <div className={cn(
                  "p-4 border rounded-lg text-center transition-all",
                  billingType === "trimestrale" 
                    ? "border-amber-500 bg-amber-500/10" 
                    : "border-border opacity-60"
                )}>
                  <p className="text-sm text-muted-foreground font-medium">Trimestrale</p>
                  <p className="text-xl font-bold text-amber-600 my-1">
                    €{(minimumFeeQuarterly || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {Math.floor(durationMonths / 3)} rate
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Canone Consigliato (con Margine) */}
        {((suggestedFeeMonthly && suggestedFeeMonthly > 0) || (suggestedFeeQuarterly && suggestedFeeQuarterly > 0)) && (
          <Card className="border-green-500/50 bg-green-500/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-green-600">
                <TrendingUp className="h-5 w-5" />
                Canone Consigliato (Margine {targetMarginPercent}%)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Include tutti i costi + margine di profitto configurato nelle impostazioni.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                {/* Mensile */}
                <div className={cn(
                  "p-4 border rounded-lg text-center transition-all",
                  billingType === "mensile" 
                    ? "border-green-500 bg-green-500/10 ring-2 ring-green-500" 
                    : "border-border hover:border-green-500/50"
                )}>
                  <p className="text-sm text-muted-foreground font-medium">Mensile</p>
                  <p className="text-2xl font-bold text-green-600 my-2">
                    €{(suggestedFeeMonthly || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    {durationMonths} rate · Spese €3/rata
                  </p>
                  <Button
                    size="sm"
                    variant={billingType === "mensile" && fee === suggestedFeeMonthly ? "default" : "outline"}
                    onClick={() => {
                      onBillingTypeChange("mensile");
                      if (suggestedFeeMonthly) onFeeChange(suggestedFeeMonthly);
                    }}
                    className="w-full"
                  >
                    Applica
                  </Button>
                </div>

                {/* Trimestrale */}
                <div className={cn(
                  "p-4 border rounded-lg text-center transition-all",
                  billingType === "trimestrale" 
                    ? "border-green-500 bg-green-500/10 ring-2 ring-green-500" 
                    : "border-border hover:border-green-500/50"
                )}>
                  <p className="text-sm text-muted-foreground font-medium">Trimestrale</p>
                  <p className="text-2xl font-bold text-green-600 my-2">
                    €{(suggestedFeeQuarterly || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    {Math.floor(durationMonths / 3)} rate · Spese €4/rata
                  </p>
                  <Button
                    size="sm"
                    variant={billingType === "trimestrale" && fee === suggestedFeeQuarterly ? "default" : "outline"}
                    onClick={() => {
                      onBillingTypeChange("trimestrale");
                      if (suggestedFeeQuarterly) onFeeChange(suggestedFeeQuarterly);
                    }}
                    className="w-full"
                  >
                    Applica
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Canone Personalizzato */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Canone {billingType === "mensile" ? "Mensile" : "Trimestrale"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="text-2xl">€</span>
              <Input
                type="number"
                value={fee}
                onChange={(e) => onFeeChange(parseFloat(e.target.value) || 0)}
                className={cn(
                  "text-2xl font-bold flex-1",
                  isBelowMinimum && "border-destructive focus-visible:ring-destructive"
                )}
              />
            </div>

            {/* Alert sotto il minimo */}
            {isBelowMinimum && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Attenzione: con questo canone vai in <strong>perdita</strong>! 
                  Il minimo per il break-even è <strong>€{currentMinimumFee?.toFixed(2)}</strong> ({billingType}).
                </AlertDescription>
              </Alert>
            )}

            <Separator />

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-muted-foreground">Numero rate</p>
                <p className="text-xl font-semibold">{numeroRate}</p>
              </div>
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-muted-foreground">Totale dal cliente</p>
                <p className="text-xl font-semibold">€{totaleRate.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
