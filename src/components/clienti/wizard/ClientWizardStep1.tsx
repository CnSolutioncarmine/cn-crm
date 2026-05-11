import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ClientWizardData } from "./types";

interface Step1Props {
  data: ClientWizardData;
  onChange: (data: Partial<ClientWizardData>) => void;
}

const statusOptions = [
  { value: "lead", label: "Lead" },
  { value: "prospect", label: "Prospect" },
  { value: "attivo", label: "Attivo" },
  { value: "sospeso", label: "Sospeso" },
  { value: "cessato", label: "Cessato" },
];

export const ClientWizardStep1 = ({ data, onChange }: Step1Props) => {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Dati Aziendali</h3>
        <p className="text-sm text-muted-foreground">
          Inserisci le informazioni principali dell'azienda
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-2">
          <Label htmlFor="company_name">Ragione Sociale *</Label>
          <Input
            id="company_name"
            value={data.company_name || ""}
            onChange={(e) => onChange({ company_name: e.target.value })}
            placeholder="Nome azienda"
          />
        </div>

        <div className="sm:col-span-2 space-y-2">
          <Label htmlFor="business_sign">Insegna Azienda</Label>
          <Input
            id="business_sign"
            value={data.business_sign || ""}
            onChange={(e) => onChange({ business_sign: e.target.value })}
            placeholder="Insegna visibile dell'azienda"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="vat_number">Partita IVA</Label>
          <Input
            id="vat_number"
            maxLength={11}
            value={data.vat_number || ""}
            onChange={(e) => onChange({ vat_number: e.target.value })}
            placeholder="00000000000"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="fiscal_code">Codice Fiscale</Label>
          <Input
            id="fiscal_code"
            value={data.fiscal_code || ""}
            onChange={(e) => onChange({ fiscal_code: e.target.value })}
            placeholder="RSSMRA80A01H501U"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="pec">PEC</Label>
          <Input
            id="pec"
            type="email"
            value={data.pec || ""}
            onChange={(e) => onChange({ pec: e.target.value })}
            placeholder="azienda@pec.it"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sdi">Codice SDI</Label>
          <Input
            id="sdi"
            value={data.sdi || ""}
            onChange={(e) => onChange({ sdi: e.target.value })}
            placeholder="XXXXXXX"
            maxLength={7}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Telefono</Label>
          <Input
            id="phone"
            value={data.phone || ""}
            onChange={(e) => onChange({ phone: e.target.value })}
            placeholder="+39 02 1234567"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone2">Telefono 2</Label>
          <Input
            id="phone2"
            value={data.phone2 || ""}
            onChange={(e) => onChange({ phone2: e.target.value })}
            placeholder="+39 02 7654321"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={data.email || ""}
            onChange={(e) => onChange({ email: e.target.value })}
            placeholder="info@azienda.it"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="website">Sito Web</Label>
          <Input
            id="website"
            value={data.website || ""}
            onChange={(e) => onChange({ website: e.target.value })}
            placeholder="https://www.azienda.it"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Stato</Label>
          <Select 
            value={data.status} 
            onValueChange={(v) => onChange({ status: v as ClientWizardData["status"] })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};
