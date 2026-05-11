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

interface Step2Props {
  data: ClientWizardData;
  onChange: (data: Partial<ClientWizardData>) => void;
}

const companySizeOptions = [
  { value: "micro", label: "Micro (<10 dipendenti)" },
  { value: "piccola", label: "Piccola (10-49 dipendenti)" },
  { value: "media", label: "Media (50-249 dipendenti)" },
  { value: "grande", label: "Grande (250+ dipendenti)" },
];

const revenueTrendOptions = [
  { value: "in_crescita", label: "In crescita" },
  { value: "stabile", label: "Stabile" },
  { value: "in_calo", label: "In calo" },
];

export const ClientWizardStep2 = ({ data, onChange }: Step2Props) => {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-1">Profilo Aziendale</h3>
        <p className="text-sm text-muted-foreground">
          Informazioni sul settore e dimensioni dell'azienda
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="sector">Settore</Label>
          <Input
            id="sector"
            value={data.sector || ""}
            onChange={(e) => onChange({ sector: e.target.value })}
            placeholder="Es. Manifatturiero, Servizi..."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="company_size">Dimensione Azienda</Label>
          <Select 
            value={data.company_size || ""} 
            onValueChange={(v) => onChange({ company_size: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Seleziona..." />
            </SelectTrigger>
            <SelectContent>
              {companySizeOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ateco_code">Codice ATECO</Label>
          <Input
            id="ateco_code"
            value={data.ateco_code || ""}
            onChange={(e) => onChange({ ateco_code: e.target.value })}
            placeholder="00.00.00"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="employee_count">Numero Dipendenti</Label>
          <Input
            id="employee_count"
            type="number"
            value={data.employee_count ?? ""}
            onChange={(e) => onChange({ employee_count: e.target.value ? parseInt(e.target.value) : null })}
            placeholder="0"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="foundation_date">Data Costituzione</Label>
          <Input
            id="foundation_date"
            type="date"
            value={data.foundation_date || ""}
            onChange={(e) => onChange({ foundation_date: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="activity_start_date">Data Inizio Attività</Label>
          <Input
            id="activity_start_date"
            type="date"
            value={data.activity_start_date || ""}
            onChange={(e) => onChange({ activity_start_date: e.target.value })}
          />
        </div>

        <div className="sm:col-span-2 pt-4 border-t">
          <p className="text-sm font-medium mb-3">Fatturato</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="revenue_year">Anno</Label>
              <Input
                id="revenue_year"
                type="number"
                value={data.revenue_year ?? ""}
                onChange={(e) => onChange({ revenue_year: e.target.value ? parseInt(e.target.value) : null })}
                placeholder={new Date().getFullYear().toString()}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="revenue_amount">Importo (€)</Label>
              <Input
                id="revenue_amount"
                type="number"
                value={data.revenue_amount ?? ""}
                onChange={(e) => onChange({ revenue_amount: e.target.value ? parseFloat(e.target.value) : null })}
                placeholder="0"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="revenue_trend">Trend</Label>
              <Select 
                value={data.revenue_trend || ""} 
                onValueChange={(v) => onChange({ revenue_trend: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona..." />
                </SelectTrigger>
                <SelectContent>
                  {revenueTrendOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
