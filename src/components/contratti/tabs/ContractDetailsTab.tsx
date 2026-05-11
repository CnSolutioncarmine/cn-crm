import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Contract, useUpdateContract } from "@/hooks/useContracts";
import { toast } from "sonner";
import { Save, Calendar, AlertTriangle, CreditCard, Building } from "lucide-react";
import { format, addMonths, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { ChangeContractTypeDialog } from "@/components/contratti/ChangeContractTypeDialog";

interface ContractDetailsTabProps {
  contract: Contract;
}

export function ContractDetailsTab({ contract }: ContractDetailsTabProps) {
  const updateContract = useUpdateContract();
  const [changeTypeOpen, setChangeTypeOpen] = useState(false);

  const [formData, setFormData] = useState({
    start_date: contract.start_date,
    end_date: contract.end_date,
    duration_months: contract.duration_months,
    auto_renewal: contract.auto_renewal ?? false,
    renewal_months: (contract as any).renewal_months || 12,
    notice_period_client_months: (contract as any).notice_period_client_months || 2,
    notice_period_company_months: (contract as any).notice_period_company_months || 2,
    extension_days: (contract as any).extension_days || 0,
    early_termination_penalty: (contract as any).early_termination_penalty || 0,
    payment_method: (contract as any).payment_method || "",
    payment_terms_days: (contract as any).payment_terms_days || 30,
    bank_name: (contract as any).bank_name || "",
    bank_branch: (contract as any).bank_branch || "",
    iban: (contract as any).iban || "",
    sla: contract.sla || "standard",
    toner_included: contract.toner_included ?? true,
    parts_included: contract.parts_included ?? true,
    assistance_included: contract.assistance_included ?? true,
    istat_indexed: contract.istat_indexed ?? false,
    istat_percentage: contract.istat_percentage || 0,
  });

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        ...formData,
        sla: formData.sla as any,
      });
      toast.success("Dettagli contratto salvati");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  // Calcolo limiti disdetta
  const calculateTerminationLimit = (months: number) => {
    if (!contract.end_date) return null;
    const endDate = new Date(contract.end_date);
    return subMonths(endDate, months);
  };

  const clientTerminationLimit = calculateTerminationLimit(formData.notice_period_client_months);
  const companyTerminationLimit = calculateTerminationLimit(formData.notice_period_company_months);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Dettaglio Contratto</h3>
        <Button onClick={handleSave} disabled={updateContract.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <CreditCard className="h-4 w-4" />
            Tipo Contratto
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">Tipo attuale</p>
            <p className="font-medium capitalize">{(contract.contract_type || "").replace(/_/g, " ")}</p>
            <p className="text-sm text-muted-foreground mt-2">
              Canone mensile: <span className="font-medium text-foreground">€ {Number(contract.monthly_fee || 0).toFixed(2)}</span>
              {(contract as any).bank_received_amount ? (
                <> · Banca: <span className="font-medium text-foreground">€ {Number((contract as any).bank_received_amount).toFixed(2)}</span></>
              ) : null}
            </p>
          </div>
          <Button variant="outline" onClick={() => setChangeTypeOpen(true)}>
            Cambia tipo / canone
          </Button>
        </CardContent>
      </Card>

      <ChangeContractTypeDialog
        contract={contract}
        open={changeTypeOpen}
        onOpenChange={setChangeTypeOpen}
      />

      {((contract as any).terminated_at || (contract as any).successor_contract_id || (contract as any).predecessor_contract_id) && (
        <Card className="border-amber-300">
          <CardHeader>
            <CardTitle className="text-base">Stato trasferimento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(contract as any).terminated_at && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-destructive/10 text-destructive font-medium text-xs">
                  RISOLTO il {new Date((contract as any).terminated_at).toLocaleDateString("it-IT")}
                </span>
                {(contract as any).termination_reason && (
                  <span className="text-muted-foreground">— {(contract as any).termination_reason}</span>
                )}
              </div>
            )}
            {(contract as any).successor_contract_id && (
              <p>
                → Contratto successore:{" "}
                <a className="underline text-primary" href={`/contratti/${(contract as any).successor_contract_id}`}>
                  apri contratto
                </a>
              </p>
            )}
            {(contract as any).predecessor_contract_id && (
              <p>
                ← Contratto predecessore:{" "}
                <a className="underline text-primary" href={`/contratti/${(contract as any).predecessor_contract_id}`}>
                  apri contratto
                </a>
              </p>
            )}
            {(contract as any).transferred_to_client_id && (
              <p className="text-muted-foreground">Subentro registrato a nuovo cliente.</p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Date e Durata */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Date e Durata
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Decorrenza Servizi</Label>
                <Input 
                  type="date" 
                  value={formData.start_date}
                  onChange={(e) => handleChange("start_date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Data Scadenza</Label>
                <Input 
                  type="date" 
                  value={formData.end_date}
                  onChange={(e) => handleChange("end_date", e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Durata (mesi)</Label>
                <Input
                  type="number"
                  value={formData.duration_months}
                  onChange={(e) => handleChange("duration_months", parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Giorni Proroga</Label>
                <Input
                  type="number"
                  value={formData.extension_days}
                  onChange={(e) => handleChange("extension_days", parseInt(e.target.value) || 0)}
                />
              </div>
            </div>

            <Separator />

            <div className="flex items-center gap-4">
              <Switch
                checked={formData.auto_renewal}
                onCheckedChange={(v) => handleChange("auto_renewal", v)}
              />
              <Label>Rinnovo Automatico</Label>
            </div>

            {formData.auto_renewal && (
              <div className="space-y-2">
                <Label>Durata Rinnovo (mesi)</Label>
                <Input
                  type="number"
                  value={formData.renewal_months}
                  onChange={(e) => handleChange("renewal_months", parseInt(e.target.value) || 12)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Disdetta e Modifiche */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Disdetta e Modifiche
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mesi Disdetta Cliente</Label>
                <Input
                  type="number"
                  value={formData.notice_period_client_months}
                  onChange={(e) => handleChange("notice_period_client_months", parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Limite Disdetta Cliente</Label>
                <Input
                  type="text"
                  value={clientTerminationLimit ? format(clientTerminationLimit, "dd/MM/yyyy", { locale: it }) : "-"}
                  disabled
                  className="bg-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mesi Disdetta Azienda</Label>
                <Input
                  type="number"
                  value={formData.notice_period_company_months}
                  onChange={(e) => handleChange("notice_period_company_months", parseInt(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Limite Disdetta Azienda</Label>
                <Input
                  type="text"
                  value={companyTerminationLimit ? format(companyTerminationLimit, "dd/MM/yyyy", { locale: it }) : "-"}
                  disabled
                  className="bg-muted"
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Penale Recesso Anticipato (€)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.early_termination_penalty}
                onChange={(e) => handleChange("early_termination_penalty", parseFloat(e.target.value) || 0)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Dati Pagamento */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Dati Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Modalità Pagamento</Label>
                <Select 
                  value={formData.payment_method} 
                  onValueChange={(v) => handleChange("payment_method", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rimessa_diretta">Rimessa Diretta</SelectItem>
                    <SelectItem value="bonifico">Bonifico Bancario</SelectItem>
                    <SelectItem value="rid">RID / SDD</SelectItem>
                    <SelectItem value="riba">RI.BA.</SelectItem>
                    <SelectItem value="contanti">Contanti</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Termini (gg)</Label>
                <Input
                  type="number"
                  value={formData.payment_terms_days}
                  onChange={(e) => handleChange("payment_terms_days", parseInt(e.target.value) || 30)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Banca</Label>
              <Input
                value={formData.bank_name}
                onChange={(e) => handleChange("bank_name", e.target.value)}
                placeholder="Nome banca"
              />
            </div>

            <div className="space-y-2">
              <Label>Filiale / Agenzia</Label>
              <Input
                value={formData.bank_branch}
                onChange={(e) => handleChange("bank_branch", e.target.value)}
                placeholder="Filiale"
              />
            </div>

            <div className="space-y-2">
              <Label>IBAN</Label>
              <Input
                value={formData.iban}
                onChange={(e) => handleChange("iban", e.target.value)}
                placeholder="IT..."
                className="font-mono"
              />
            </div>
          </CardContent>
        </Card>

        {/* Servizi Inclusi */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building className="h-4 w-4" />
              Servizi Inclusi
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>SLA</Label>
              <Select 
                value={formData.sla} 
                onValueChange={(v) => handleChange("sla", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="silver">Silver (8h)</SelectItem>
                  <SelectItem value="gold">Gold (4h)</SelectItem>
                  <SelectItem value="platinum">Platinum (NBD)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="font-normal">Toner Incluso</Label>
                <Switch
                  checked={formData.toner_included}
                  onCheckedChange={(v) => handleChange("toner_included", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="font-normal">Ricambi Inclusi</Label>
                <Switch
                  checked={formData.parts_included}
                  onCheckedChange={(v) => handleChange("parts_included", v)}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label className="font-normal">Assistenza Inclusa</Label>
                <Switch
                  checked={formData.assistance_included}
                  onCheckedChange={(v) => handleChange("assistance_included", v)}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center gap-4">
                <Switch
                  checked={formData.istat_indexed}
                  onCheckedChange={(v) => handleChange("istat_indexed", v)}
                />
                <Label>Indicizzazione ISTAT</Label>
              </div>

              {formData.istat_indexed && (
                <div className="space-y-2">
                  <Label>Percentuale ISTAT (%)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.istat_percentage}
                    onChange={(e) => handleChange("istat_percentage", parseFloat(e.target.value) || 0)}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
