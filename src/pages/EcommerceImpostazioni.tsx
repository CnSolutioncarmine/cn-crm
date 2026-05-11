import { EcommerceSettingsTab } from "@/components/settings/EcommerceSettingsTab";

export default function EcommerceImpostazioni() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Impostazioni E-Commerce</h1>
        <p className="text-muted-foreground">Configura markup, spedizioni, pagamenti e sincronizzazione prodotti</p>
      </div>
      <EcommerceSettingsTab />
    </div>
  );
}
