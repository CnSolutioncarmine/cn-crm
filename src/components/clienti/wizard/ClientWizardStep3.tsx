import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import type { ClientWizardData } from "./types";

interface Step3Props {
  data: ClientWizardData;
  onChange: (data: Partial<ClientWizardData>) => void;
}

export const ClientWizardStep3 = ({ data, onChange }: Step3Props) => {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Dati Fiscali</h3>
        <p className="text-sm text-muted-foreground">
          Informazioni REA, capitale sociale ed esponenti
        </p>
      </div>

      {/* REA */}
      <div className="p-4 rounded-lg bg-muted/50 space-y-4">
        <p className="text-sm font-medium">REA (Registro Imprese)</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="rea_province">Provincia</Label>
            <Input
              id="rea_province"
              value={data.rea_province || ""}
              onChange={(e) => onChange({ rea_province: e.target.value.toUpperCase() })}
              placeholder="MI"
              maxLength={2}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rea_number">Numero REA</Label>
            <Input
              id="rea_number"
              value={data.rea_number || ""}
              onChange={(e) => onChange({ rea_number: e.target.value })}
              placeholder="123456"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="rea_date">Data Iscrizione</Label>
            <Input
              id="rea_date"
              type="date"
              value={data.rea_date || ""}
              onChange={(e) => onChange({ rea_date: e.target.value })}
            />
          </div>
        </div>
      </div>

      {/* Capitale Sociale */}
      <div className="p-4 rounded-lg bg-muted/50 space-y-4">
        <p className="text-sm font-medium">Capitale Sociale</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="share_capital_approved">Deliberato (€)</Label>
            <Input
              id="share_capital_approved"
              type="number"
              value={data.share_capital_approved ?? ""}
              onChange={(e) => onChange({ share_capital_approved: e.target.value ? parseFloat(e.target.value) : null })}
              placeholder="10000"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="share_capital_subscribed">Sottoscritto (€)</Label>
            <Input
              id="share_capital_subscribed"
              type="number"
              value={data.share_capital_subscribed ?? ""}
              onChange={(e) => onChange({ share_capital_subscribed: e.target.value ? parseFloat(e.target.value) : null })}
              placeholder="10000"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="share_capital_paid">Versato (€)</Label>
            <Input
              id="share_capital_paid"
              type="number"
              value={data.share_capital_paid ?? ""}
              onChange={(e) => onChange({ share_capital_paid: e.target.value ? parseFloat(e.target.value) : null })}
              placeholder="10000"
            />
          </div>
        </div>
      </div>

      {/* Esponenti */}
      <div className="space-y-4">
        <p className="text-sm font-medium">Esponenti</p>
        
        <div className="p-4 rounded-lg border space-y-3">
          <Badge variant="outline" className="text-xs">Rappresentante 1</Badge>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="representative1_name">Nome e Cognome</Label>
              <Input
                id="representative1_name"
                value={data.representative1_name || ""}
                onChange={(e) => onChange({ representative1_name: e.target.value })}
                placeholder="Mario Rossi"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="representative1_role">Incarico</Label>
              <Input
                id="representative1_role"
                value={data.representative1_role || ""}
                onChange={(e) => onChange({ representative1_role: e.target.value })}
                placeholder="Amministratore Unico"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="representative1_fiscal_code">Codice Fiscale</Label>
              <Input
                id="representative1_fiscal_code"
                value={data.representative1_fiscal_code || ""}
                onChange={(e) => onChange({ representative1_fiscal_code: e.target.value.toUpperCase() })}
                placeholder="RSSMRA80A01H501U"
              />
            </div>
          </div>
        </div>

        <div className="p-4 rounded-lg border space-y-3">
          <Badge variant="outline" className="text-xs">Rappresentante 2</Badge>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="representative2_name">Nome e Cognome</Label>
              <Input
                id="representative2_name"
                value={data.representative2_name || ""}
                onChange={(e) => onChange({ representative2_name: e.target.value })}
                placeholder="Luigi Verdi"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="representative2_role">Incarico</Label>
              <Input
                id="representative2_role"
                value={data.representative2_role || ""}
                onChange={(e) => onChange({ representative2_role: e.target.value })}
                placeholder="Procuratore"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="representative2_fiscal_code">Codice Fiscale</Label>
              <Input
                id="representative2_fiscal_code"
                value={data.representative2_fiscal_code || ""}
                onChange={(e) => onChange({ representative2_fiscal_code: e.target.value.toUpperCase() })}
                placeholder="VRDLGU75B02F205X"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Gruppo Aziendale */}
      <div className="p-4 rounded-lg bg-muted/50 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Appartenenza a Gruppo</p>
            <p className="text-xs text-muted-foreground">L'azienda fa parte di un gruppo societario?</p>
          </div>
          <Switch
            checked={data.belongs_to_group || false}
            onCheckedChange={(checked) => onChange({ belongs_to_group: checked })}
          />
        </div>
        
        {data.belongs_to_group && (
          <div className="space-y-2">
            <Label htmlFor="group_name">Nome del Gruppo</Label>
            <Input
              id="group_name"
              value={data.group_name || ""}
              onChange={(e) => onChange({ group_name: e.target.value })}
              placeholder="Gruppo XYZ S.p.A."
            />
          </div>
        )}
      </div>
    </div>
  );
};
