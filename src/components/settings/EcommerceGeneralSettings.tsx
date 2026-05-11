import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save } from "lucide-react";
import { EcommerceSettings, useUpdateEcommerceSettings } from "@/hooks/useEcommerceSettings";

interface Props {
  settings: EcommerceSettings;
}

export function EcommerceGeneralSettings({ settings }: Props) {
  const updateSettings = useUpdateEcommerceSettings();
  
  const [storeName, setStoreName] = useState(settings.store_name);
  const [storeDomain, setStoreDomain] = useState(settings.store_domain || "");
  const [minOrderAmount, setMinOrderAmount] = useState(settings.min_order_amount.toString());
  const [vatRate, setVatRate] = useState(settings.vat_rate.toString());
  const [contactEmail, setContactEmail] = useState(settings.contact_email || "");
  const [contactPhone, setContactPhone] = useState(settings.contact_phone || "");
  const [isActive, setIsActive] = useState(settings.is_active);

  useEffect(() => {
    setStoreName(settings.store_name);
    setStoreDomain(settings.store_domain || "");
    setMinOrderAmount(settings.min_order_amount.toString());
    setVatRate(settings.vat_rate.toString());
    setContactEmail(settings.contact_email || "");
    setContactPhone(settings.contact_phone || "");
    setIsActive(settings.is_active);
  }, [settings]);

  const handleSave = async () => {
    await updateSettings.mutateAsync({
      id: settings.id,
      store_name: storeName,
      store_domain: storeDomain || null,
      min_order_amount: parseFloat(minOrderAmount) || 0,
      vat_rate: parseFloat(vatRate) || 22,
      contact_email: contactEmail || null,
      contact_phone: contactPhone || null,
      is_active: isActive,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
        <div>
          <Label className="text-base font-medium">Negozio Attivo</Label>
          <p className="text-sm text-muted-foreground">
            Abilita o disabilita il negozio online
          </p>
        </div>
        <Switch checked={isActive} onCheckedChange={setIsActive} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Nome Negozio</Label>
          <Input
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Il mio negozio"
          />
        </div>
        <div className="space-y-2">
          <Label>Dominio</Label>
          <Input
            value={storeDomain}
            onChange={(e) => setStoreDomain(e.target.value)}
            placeholder="mionegozio.it"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Ordine Minimo (€)</Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            placeholder="0.00"
          />
          <p className="text-xs text-muted-foreground">
            Imposta 0 per nessun ordine minimo
          </p>
        </div>
        <div className="space-y-2">
          <Label>Aliquota IVA (%)</Label>
          <Input
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={vatRate}
            onChange={(e) => setVatRate(e.target.value)}
            placeholder="22"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Email Contatto</Label>
          <Input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="info@mionegozio.it"
          />
        </div>
        <div className="space-y-2">
          <Label>Telefono</Label>
          <Input
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="+39 02 12345678"
          />
        </div>
      </div>

      <div className="flex justify-end pt-4 border-t">
        <Button onClick={handleSave} disabled={updateSettings.isPending}>
          {updateSettings.isPending ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          Salva Impostazioni
        </Button>
      </div>
    </div>
  );
}
