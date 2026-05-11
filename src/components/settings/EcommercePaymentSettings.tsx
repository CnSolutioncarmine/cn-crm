import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, CreditCard, Building2 } from "lucide-react";
import { EcommerceSettings, useUpdateEcommerceSettings } from "@/hooks/useEcommerceSettings";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface Props {
  settings: EcommerceSettings;
}

export function EcommercePaymentSettings({ settings }: Props) {
  const updateSettings = useUpdateEcommerceSettings();
  const { currentCompany } = useCompanyContext();
  
  const [enableStripe, setEnableStripe] = useState(settings.enable_stripe);
  const [enableBankTransfer, setEnableBankTransfer] = useState(settings.enable_bank_transfer);
  const [stripeKey, setStripeKey] = useState(settings.stripe_publishable_key || "");
  const [bankIban, setBankIban] = useState(settings.bank_iban || currentCompany?.bank_iban || "");
  const [bankBeneficiary, setBankBeneficiary] = useState(settings.bank_beneficiary || currentCompany?.bank_beneficiary || "");
  const [bankBic, setBankBic] = useState(settings.bank_bic || currentCompany?.bank_bic || "");

  useEffect(() => {
    setEnableStripe(settings.enable_stripe);
    setEnableBankTransfer(settings.enable_bank_transfer);
    setStripeKey(settings.stripe_publishable_key || "");
    setBankIban(settings.bank_iban || currentCompany?.bank_iban || "");
    setBankBeneficiary(settings.bank_beneficiary || currentCompany?.bank_beneficiary || "");
    setBankBic(settings.bank_bic || currentCompany?.bank_bic || "");
  }, [settings, currentCompany]);

  const handleSave = async () => {
    await updateSettings.mutateAsync({
      id: settings.id,
      enable_stripe: enableStripe,
      enable_bank_transfer: enableBankTransfer,
      stripe_publishable_key: stripeKey || null,
      bank_iban: bankIban || null,
      bank_beneficiary: bankBeneficiary || null,
      bank_bic: bankBic || null,
    });
  };

  return (
    <div className="space-y-6">
      {/* Stripe */}
      <div className="p-4 border rounded-lg space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <CreditCard className="w-5 h-5 text-primary" />
            </div>
            <div>
              <Label className="text-base font-medium">Pagamento con Carta (Stripe)</Label>
              <p className="text-sm text-muted-foreground">
                Accetta pagamenti con carta di credito/debito
              </p>
            </div>
          </div>
          <Switch checked={enableStripe} onCheckedChange={setEnableStripe} />
        </div>
        
        {enableStripe && (
          <div className="space-y-2 pt-2 border-t">
            <Label>Stripe Publishable Key</Label>
            <Input
              value={stripeKey}
              onChange={(e) => setStripeKey(e.target.value)}
              placeholder="pk_live_..."
              type="password"
            />
            <p className="text-xs text-muted-foreground">
              Chiave pubblica Stripe (inizia con pk_live_ o pk_test_)
            </p>
          </div>
        )}
      </div>

      {/* Bank Transfer */}
      <div className="p-4 border rounded-lg space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Building2 className="w-5 h-5 text-primary" />
            </div>
            <div>
              <Label className="text-base font-medium">Bonifico Bancario</Label>
              <p className="text-sm text-muted-foreground">
                Permetti pagamenti tramite bonifico
              </p>
            </div>
          </div>
          <Switch checked={enableBankTransfer} onCheckedChange={setEnableBankTransfer} />
        </div>
        
        {enableBankTransfer && (
          <div className="space-y-4 pt-2 border-t">
            <div className="space-y-2">
              <Label>Intestatario Conto</Label>
              <Input
                value={bankBeneficiary}
                onChange={(e) => setBankBeneficiary(e.target.value)}
                placeholder="Azienda Srl"
              />
            </div>
            <div className="space-y-2">
              <Label>IBAN</Label>
              <Input
                value={bankIban}
                onChange={(e) => setBankIban(e.target.value)}
                placeholder="IT60X0542811101000000123456"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>BIC/SWIFT</Label>
              <Input
                value={bankBic}
                onChange={(e) => setBankBic(e.target.value)}
                placeholder="BPPIITRRXXX"
                className="font-mono"
              />
            </div>
            {currentCompany?.bank_iban && (
              <p className="text-xs text-muted-foreground">
                💡 I dati bancari dell'azienda vengono usati come default
              </p>
            )}
          </div>
        )}
      </div>

      {/* Save Button */}
      <div className="flex justify-end pt-4 border-t">
        <Button onClick={handleSave} disabled={updateSettings.isPending}>
          {updateSettings.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salva Impostazioni Pagamento
        </Button>
      </div>
    </div>
  );
}
