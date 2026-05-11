import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Contract, useUpdateContract } from "@/hooks/useContracts";
import { toast } from "sonner";
import { Save, Calculator } from "lucide-react";

interface ContractFeesTabProps {
  contract: Contract;
}

export function ContractFeesTab({ contract }: ContractFeesTabProps) {
  const updateContract = useUpdateContract();
  
  const [formData, setFormData] = useState({
    fee_billing_frequency: contract.fee_billing_frequency || "mensile",
    monthly_fee: contract.monthly_fee || 0,
    fee_type: (contract as any).fee_type || "standard",
    unit_fee: (contract as any).unit_fee || contract.monthly_fee || 0,
    fee_quantity: (contract as any).fee_quantity || 1,
    fee_discount_1: (contract as any).fee_discount_1 || 0,
    fee_discount_2: (contract as any).fee_discount_2 || 0,
    financing_fee: (contract as any).financing_fee || 0,
    service_fee: (contract as any).service_fee || 0,
    deposit_paid: (contract as any).deposit_paid || false,
    deposit_amount: (contract as any).deposit_amount || 0,
    payment_method: (contract as any).payment_method || "",
    payment_terms_days: (contract as any).payment_terms_days || 30,
    bank_name: (contract as any).bank_name || "",
    bank_branch: (contract as any).bank_branch || "",
    iban: (contract as any).iban || "",
    billing_day: contract.billing_day || 1,
  });

  useEffect(() => {
    setFormData({
      fee_billing_frequency: contract.fee_billing_frequency || "mensile",
      monthly_fee: contract.monthly_fee || 0,
      fee_type: (contract as any).fee_type || "standard",
      unit_fee: (contract as any).unit_fee || contract.monthly_fee || 0,
      fee_quantity: (contract as any).fee_quantity || 1,
      fee_discount_1: (contract as any).fee_discount_1 || 0,
      fee_discount_2: (contract as any).fee_discount_2 || 0,
      financing_fee: (contract as any).financing_fee || 0,
      service_fee: (contract as any).service_fee || 0,
      deposit_paid: (contract as any).deposit_paid || false,
      deposit_amount: (contract as any).deposit_amount || 0,
      payment_method: (contract as any).payment_method || "",
      payment_terms_days: (contract as any).payment_terms_days || 30,
      bank_name: (contract as any).bank_name || "",
      bank_branch: (contract as any).bank_branch || "",
      iban: (contract as any).iban || "",
      billing_day: contract.billing_day || 1,
    });
  }, [contract]);
  useEffect(() => {
    setFormData({
      fee_billing_frequency: contract.fee_billing_frequency || "mensile",
      monthly_fee: contract.monthly_fee || 0,
      fee_type: (contract as any).fee_type || "standard",
      unit_fee: (contract as any).unit_fee || contract.monthly_fee || 0,
      fee_quantity: (contract as any).fee_quantity || 1,
      fee_discount_1: (contract as any).fee_discount_1 || 0,
      fee_discount_2: (contract as any).fee_discount_2 || 0,
      financing_fee: (contract as any).financing_fee || 0,
      service_fee: (contract as any).service_fee || 0,
      deposit_paid: (contract as any).deposit_paid || false,
      deposit_amount: (contract as any).deposit_amount || 0,
      payment_method: (contract as any).payment_method || "",
      payment_terms_days: (contract as any).payment_terms_days || 30,
      bank_name: (contract as any).bank_name || "",
      bank_branch: (contract as any).bank_branch || "",
      iban: (contract as any).iban || "",
      billing_day: contract.billing_day || 1,
    });
  }, [contract]);

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Calcolo importi
  const calculateTotals = () => {
    const baseAmount = formData.unit_fee * formData.fee_quantity;
    const discount1Amount = baseAmount * (formData.fee_discount_1 / 100);
    const afterDiscount1 = baseAmount - discount1Amount;
    const discount2Amount = afterDiscount1 * (formData.fee_discount_2 / 100);
    const finalAmount = afterDiscount1 - discount2Amount;
    return {
      baseAmount,
      discount1Amount,
      afterDiscount1,
      discount2Amount,
      finalAmount,
      total: finalAmount + formData.financing_fee + formData.service_fee,
    };
  };

  const totals = calculateTotals();

  const handleSave = async () => {
    try {
      await updateContract.mutateAsync({
        id: contract.id,
        ...formData,
        monthly_fee: totals.total,
      });
      toast.success("Canoni salvati con successo");
    } catch (error) {
      toast.error("Errore nel salvataggio");
    }
  };

  const frequencyLabels: Record<string, string> = {
    mensile: "Mensile",
    bimestrale: "Bimestrale",
    trimestrale: "Trimestrale",
    quadrimestrale: "Quadrimestrale",
    semestrale: "Semestrale",
    annuale: "Annuale",
    una_tantum: "Una Tantum",
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Configurazione Canoni</h3>
        <Button onClick={handleSave} disabled={updateContract.isPending}>
          <Save className="h-4 w-4 mr-2" />
          Salva
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Frequenze e Date */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Frequenze Canoni</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Frequenza</Label>
                <Select 
                  value={formData.fee_billing_frequency} 
                  onValueChange={(v) => handleChange("fee_billing_frequency", v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(frequencyLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Giorno Fatturazione</Label>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={formData.billing_day}
                  onChange={(e) => handleChange("billing_day", parseInt(e.target.value) || 1)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Decorrenza Canoni</Label>
                <Input type="date" value={contract.start_date} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Scadenza Canoni</Label>
                <Input type="date" value={contract.end_date} disabled className="bg-muted" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quote Canoni */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Quote Canoni
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Tipologia Canone</Label>
              <Select 
                value={formData.fee_type} 
                onValueChange={(v) => handleChange("fee_type", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="financing">Finanziato</SelectItem>
                  <SelectItem value="service">Solo Servizi</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Importo Unitario (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.unit_fee}
                  onChange={(e) => handleChange("unit_fee", parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Quantità</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.fee_quantity}
                  onChange={(e) => handleChange("fee_quantity", parseFloat(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-2">
                <Label>Importo Totale (€)</Label>
                <Input
                  type="number"
                  value={totals.baseAmount.toFixed(2)}
                  disabled
                  className="bg-muted font-mono"
                />
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Sconto 1 (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.fee_discount_1}
                  onChange={(e) => handleChange("fee_discount_1", parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Sconto 2 (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.fee_discount_2}
                  onChange={(e) => handleChange("fee_discount_2", parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Importo Finanziario (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.financing_fee}
                  onChange={(e) => handleChange("financing_fee", parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-2">
                <Label>Importo Servizi (€)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.service_fee}
                  onChange={(e) => handleChange("service_fee", parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="bg-primary/10 p-4 rounded-lg">
              <div className="flex justify-between items-center">
                <span className="font-medium">Canone Totale</span>
                <span className="text-xl font-bold">€ {totals.total.toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cauzione */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Cauzione</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Switch
                checked={formData.deposit_paid}
                onCheckedChange={(v) => handleChange("deposit_paid", v)}
              />
              <Label>Cauzione Versata</Label>
            </div>
            <div className="space-y-2">
              <Label>Importo Cauzione (€)</Label>
              <Input
                type="number"
                step="0.01"
                value={formData.deposit_amount}
                onChange={(e) => handleChange("deposit_amount", parseFloat(e.target.value) || 0)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Dati Pagamento */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dati Pagamento</CardTitle>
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
                <Label>Termini Pagamento (gg)</Label>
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
      </div>
    </div>
  );
}
