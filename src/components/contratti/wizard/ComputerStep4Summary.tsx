import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Monitor, Shield, Calendar, Euro, Landmark, Settings } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { ContractFormData } from "./ContractWizard";
import type { Machine } from "@/hooks/useMachines";
import { calculateMaturityDate, calculateEffectiveEndDate } from "@/utils/contractEndDate";

interface Props {
  formData: ContractFormData;
  clientName: string;
  machines?: Machine[];
}

export function ComputerStep4Summary({ formData, clientName, machines = [] }: Props) {
  const maturityDate = calculateMaturityDate(formData.start_date, formData.duration_months);
  const endDate = calculateEffectiveEndDate(
    formData.start_date,
    formData.duration_months,
    formData.fee_billing_frequency
  );
  const isAligned = maturityDate.getTime() !== endDate.getTime();
  const isFinanziato = formData.financing_type === "finanziato";
  const isFirewall = (formData.contract_type as string) === "assistenza_firewall";
  const totalContractValue = useMemo(() => formData.monthly_fee * formData.duration_months, [formData.monthly_fee, formData.duration_months]);

  const IconComponent = isFirewall ? Shield : Monitor;
  const typeLabel = isFirewall ? "Assistenza Firewall" : "Noleggio Computer";
  const devicesLabel = isFirewall ? "Firewall" : "Dispositivi";
  const selectedMachines = machines.filter(m => formData.machine_ids.includes(m.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <IconComponent className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Riepilogo Contratto {typeLabel}</h2>
      </div>

      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            Riepilogo
            <Badge variant="outline" className="ml-auto">
              {isFinanziato ? "Finanziato" : "Diretto"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 text-sm">
            {/* Cliente */}
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Cliente:</span>
              <strong>{clientName || "—"}</strong>
            </div>

            {/* Tipo */}
            <div className="flex items-center gap-2">
              <IconComponent className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Tipo:</span>
              <strong>{typeLabel}</strong>
              <span className="text-muted-foreground">—</span>
              <Badge variant="secondary">{isFinanziato ? "Finanziato" : "Diretto"}</Badge>
            </div>

            {/* Dispositivi */}
            {selectedMachines.length > 0 && (
              <div className="flex items-start gap-2">
                <IconComponent className="h-4 w-4 text-muted-foreground mt-0.5" />
                <span className="text-muted-foreground">{devicesLabel}:</span>
                <div className="flex flex-wrap gap-1">
                  {selectedMachines.map((m) => (
                    <Badge key={m.id} variant="outline" className="text-xs">
                      {m.brand} {m.model} <span className="ml-1 font-mono opacity-70">{m.serial_number}</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Date */}
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Periodo:</span>
              <strong>{format(formData.start_date, "dd/MM/yyyy", { locale: it })}</strong>
              <span className="text-muted-foreground">→</span>
              <strong>{format(endDate, "dd/MM/yyyy", { locale: it })}</strong>
              <span className="text-muted-foreground">({formData.duration_months} mesi)</span>
            </div>
            {isAligned && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground pl-6">
                <span>Scadenza naturale: <strong>{format(maturityDate, "dd/MM/yyyy", { locale: it })}</strong></span>
                <span>•</span>
                <span>Fine fatturazione allineata al periodo: <strong>{format(endDate, "dd/MM/yyyy", { locale: it })}</strong></span>
              </div>
            )}

            {/* Canone */}
            <div className="flex items-center gap-2">
              <Euro className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Canone mensile + IVA:</span>
              <strong className="text-primary">€ {formData.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</strong>
              <span className="text-muted-foreground">• Valore totale:</span>
              <strong>€ {totalContractValue.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</strong>
            </div>

            {/* Banca */}
            {isFinanziato && (
              <div className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Banca:</span>
                <strong>{formData.bank_name || "—"}</strong>
                {formData.bank_practice_number && (
                  <>
                    <span className="text-muted-foreground">• Pratica:</span>
                    <strong>{formData.bank_practice_number}</strong>
                  </>
                )}
                {formData.bank_received_amount > 0 && (
                  <>
                    <span className="text-muted-foreground">• Importo:</span>
                    <strong className="text-primary">€ {formData.bank_received_amount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</strong>
                  </>
                )}
              </div>
            )}

            {/* Opzioni */}
            <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground pt-2 border-t">
              <Settings className="h-3 w-3" />
              <span>Assistenza: {formData.assistance_included ? "✓ Inclusa" : "✗ No"}</span>
              <span>•</span>
              <span>SLA: {formData.sla || "Nessuno"}</span>
              <span>•</span>
              <span>Rinnovo: {formData.auto_renewal ? `✓ Auto ${formData.renewal_months}m` : "✗ Manuale"}</span>
              <span>•</span>
              <span>ISTAT: {formData.istat_indexed ? `✓ ${formData.istat_percentage}%` : "✗ No"}</span>
            </div>

            {formData.notes && (
              <div className="pt-2 border-t">
                <span className="text-muted-foreground text-xs">Note:</span>
                <p className="text-sm mt-1">{formData.notes}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
