import { useState, useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, Monitor, Euro, Landmark } from "lucide-react";
import { ContractGroupSection } from "./ContractGroupSection";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useFinancingBanks } from "@/hooks/useFinancingBanks";
import { BILLING_FREQUENCY_MULTIPLIERS, BILLING_FREQUENCY_LABELS } from "@/hooks/useContractCalculations";
import type { ContractFormData } from "./ContractWizard";
import type { ContractStatus, BillingFrequency } from "@/hooks/useContracts";
import { calculateMaturityDate, calculateEffectiveEndDate } from "@/utils/contractEndDate";

interface Props {
  formData: ContractFormData;
  updateFormData: (updates: Partial<ContractFormData>) => void;
}

const durationOptions = [12, 24, 36, 48, 60];

const contractStatuses: { value: ContractStatus; label: string }[] = [
  { value: "bozza", label: "Bozza" },
  { value: "attivo", label: "Attivo" },
];

export function ComputerStep2Config({ formData, updateFormData }: Props) {
  const { data: banks = [] } = useFinancingBanks();
  const maturityDate = calculateMaturityDate(formData.start_date, formData.duration_months);
  const endDate = calculateEffectiveEndDate(
    formData.start_date,
    formData.duration_months,
    formData.fee_billing_frequency
  );
  const isFinanziato = formData.financing_type === "finanziato";

  // Local string state for fee input to allow typing decimals like "0." or "150."
  const multiplier = BILLING_FREQUENCY_MULTIPLIERS[formData.fee_billing_frequency];
  const displayFee = formData.fee_billing_frequency === "mensile"
    ? formData.monthly_fee
    : formData.monthly_fee * multiplier;
  const [feeInput, setFeeInput] = useState(displayFee > 0 ? displayFee.toString() : "");

  useEffect(() => {
    const newDisplay = formData.fee_billing_frequency === "mensile"
      ? formData.monthly_fee
      : formData.monthly_fee * multiplier;
    setFeeInput(newDisplay > 0 ? newDisplay.toString() : "");
  }, [formData.fee_billing_frequency]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Monitor className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Configurazione Contratto Computer</h2>
      </div>

      {/* Tipo finanziamento */}
      <div className="space-y-3">
        <Label>Tipo Finanziamento *</Label>
        <RadioGroup
          value={formData.financing_type || "diretto"}
          onValueChange={(value) => updateFormData({ financing_type: value })}
          className="grid grid-cols-2 gap-3"
        >
          <div>
            <RadioGroupItem value="diretto" id="fin_diretto" className="peer sr-only" />
            <Label
              htmlFor="fin_diretto"
              className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer text-sm text-center"
            >
              <div>
                <div className="font-medium">Diretto</div>
                <div className="text-xs text-muted-foreground mt-1">Noleggio diretto senza banca</div>
              </div>
            </Label>
          </div>
          <div>
            <RadioGroupItem value="finanziato" id="fin_finanziato" className="peer sr-only" />
            <Label
              htmlFor="fin_finanziato"
              className="flex items-center justify-center rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer text-sm text-center"
            >
              <div>
                <div className="font-medium">Finanziato</div>
                <div className="text-xs text-muted-foreground mt-1">Tramite banca finanziatrice</div>
              </div>
            </Label>
          </div>
        </RadioGroup>
      </div>

      {/* Frequenza, Canone e Stato */}
      <div className="grid gap-6 md:grid-cols-3">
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
              {Object.entries(BILLING_FREQUENCY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="monthly_fee" className="flex items-center gap-2">
            <Euro className="h-4 w-4" />
            Canone {BILLING_FREQUENCY_LABELS[formData.fee_billing_frequency]?.slice(0, -1) || "Mensil"}e + IVA *
          </Label>
          <Input
            id="monthly_fee"
            type="text"
            inputMode="decimal"
            value={feeInput}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "" || /^\d*\.?\d*$/.test(raw)) {
                setFeeInput(raw);
                const parsed = parseFloat(raw);
                if (!isNaN(parsed)) {
                  const monthlyValue = formData.fee_billing_frequency === "mensile"
                    ? parsed
                    : parsed / multiplier;
                  updateFormData({ monthly_fee: Math.round(monthlyValue * 100) / 100 });
                } else if (raw === "") {
                  updateFormData({ monthly_fee: 0 });
                }
              }
            }}
            placeholder="Es: 150.00"
          />
          {formData.monthly_fee > 0 && formData.fee_billing_frequency !== "mensile" && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">Equivalente mensile:</span>
              <Badge variant="secondary" className="font-bold">
                € {formData.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
              </Badge>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label>Stato iniziale</Label>
          <Select
            value={formData.status}
            onValueChange={(value) => updateFormData({ status: value as ContractStatus })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {contractStatuses.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Durata */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Durata (mesi)</Label>
          <Select
            value={formData.duration_months.toString()}
            onValueChange={(value) => updateFormData({ duration_months: parseInt(value) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {durationOptions.map((months) => (
                <SelectItem key={months} value={months.toString()}>
                  {months} mesi ({months / 12} {months / 12 === 1 ? "anno" : "anni"})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Data Inizio</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start text-left font-normal">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(formData.start_date, "dd MMMM yyyy", { locale: it })}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={formData.start_date}
                onSelect={(date) => date && updateFormData({ start_date: date })}
                locale={it}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Date calcolate */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Scadenza naturale</Label>
          <div className="flex items-center h-10 px-3 rounded-md border bg-muted/50 text-muted-foreground">
            <CalendarIcon className="mr-2 h-4 w-4" />
            {format(maturityDate, "dd MMMM yyyy", { locale: it })}
          </div>
          <p className="text-xs text-muted-foreground">Anniversario ({formData.duration_months} mesi)</p>
        </div>
        <div className="space-y-2">
          <Label>Fine fatturazione</Label>
          <div className="flex items-center h-10 px-3 rounded-md border border-primary/30 bg-primary/5 text-foreground">
            <CalendarIcon className="mr-2 h-4 w-4 text-primary" />
            <strong>{format(endDate, "dd MMMM yyyy", { locale: it })}</strong>
          </div>
          <p className="text-xs text-muted-foreground">Allineata al periodo di canone</p>
        </div>
      </div>

      {/* Sezione banca - solo se finanziato */}
      {isFinanziato && !formData.is_bundle && (
        <div className="space-y-4 p-4 border border-primary/20 rounded-lg bg-primary/5">
          <div className="flex items-center gap-2 mb-2">
            <Landmark className="h-4 w-4 text-primary" />
            <Label className="font-medium">Dettagli Finanziamento</Label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Banca Finanziatrice</Label>
              <Select
                value={formData.bank_name || ""}
                onValueChange={(value) => updateFormData({ bank_name: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona banca..." />
                </SelectTrigger>
                <SelectContent>
                  {banks.map((bank) => (
                    <SelectItem key={bank.id} value={bank.name}>{bank.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bank_practice_number">Numero Pratica Banca</Label>
              <Input
                id="bank_practice_number"
                value={formData.bank_practice_number}
                onChange={(e) => updateFormData({ bank_practice_number: e.target.value })}
                placeholder="Es: PRX-2024-00123"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bank_received_amount" className="flex items-center gap-2">
              <Euro className="h-4 w-4" />
              Importo Ricevuto dalla Banca
            </Label>
            <Input
              id="bank_received_amount"
              type="number"
              step="0.01"
              min="0"
              value={formData.bank_received_amount || ""}
              onChange={(e) => updateFormData({ bank_received_amount: parseFloat(e.target.value) || 0 })}
              placeholder="Es: 15000.00"
            />
            <p className="text-xs text-muted-foreground">
              Importo una tantum ricevuto dalla banca finanziatrice (ricavo effettivo)
            </p>
          </div>
        </div>
      )}

      {/* === BUNDLE / GRUPPO CONTRATTO === */}
      <ContractGroupSection formData={formData} updateFormData={updateFormData} />
    </div>
  );
}
