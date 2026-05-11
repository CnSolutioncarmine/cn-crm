import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calculator, BookOpen } from "lucide-react";

const frequencyMultiplier: Record<string, number> = {
  mensile: 1,
  trimestrale: 3,
  semestrale: 6,
  annuale: 12,
  biennale: 24,
  quinquennale: 60,
};

interface CopieConguaglioData {
  contatore_unico: boolean;
  included_copies_bw: number;
  included_copies_color: number;
  eccedenza_bw: number;
  eccedenza_colore: number;
  eccedenza_scansioni: number;
  conguaglio_copie_bw: string;
  conguaglio_copie_colore: string;
  conguaglio_eccedenze: string;
  soglia_bw: number;
  soglia_colore: number;
  copy_cost_bw: number;
  copy_cost_color: number;
  omaggi: string;
}

interface QuoteCopieConguaglioSectionProps {
  data: CopieConguaglioData;
  onChange: (field: string, value: any) => void;
}

const FrequencySelect = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => (
  <div className="space-y-2">
    <Label>{label}</Label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="mensile">Mensile</SelectItem>
        <SelectItem value="trimestrale">Trimestrale</SelectItem>
        <SelectItem value="semestrale">Semestrale</SelectItem>
        <SelectItem value="annuale">Annuale</SelectItem>
        <SelectItem value="biennale">Biennale</SelectItem>
        <SelectItem value="quinquennale">Quinquennale</SelectItem>
      </SelectContent>
    </Select>
  </div>
);

const QuoteCopieConguaglioSection = ({ data, onChange }: QuoteCopieConguaglioSectionProps) => {
  const sogliaPeriodBw = data.included_copies_bw * (frequencyMultiplier[data.conguaglio_copie_bw] || 1);
  const sogliaPeriodColor = data.included_copies_color * (frequencyMultiplier[data.conguaglio_copie_colore] || 1);

  return (
    <div className="space-y-4">
      <h3 className="font-heading font-semibold text-foreground border-b border-border pb-2 flex items-center gap-2">
        <Calculator className="w-4 h-4 text-primary" />
        Copie e Conguaglio
      </h3>

      {/* Contatore unico toggle */}
      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
        <div>
          <Label className="font-semibold">Contatore Unico</Label>
          <p className="text-xs text-muted-foreground">Se attivo, le copie sono globali per tutto il preventivo</p>
        </div>
        <Switch
          checked={data.contatore_unico}
          onCheckedChange={(checked) => onChange("contatore_unico", checked)}
        />
      </div>

      {data.contatore_unico && (
        <>
          {/* Copie incluse */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Copie B/N incluse/mese</Label>
              <Input
                type="number"
                value={data.included_copies_bw || ""}
                onChange={(e) => onChange("included_copies_bw", parseInt(e.target.value) || 0)}
                placeholder="es. 5000"
              />
            </div>
            <div className="space-y-2">
              <Label>Copie Colore incluse/mese</Label>
              <Input
                type="number"
                value={data.included_copies_color || ""}
                onChange={(e) => onChange("included_copies_color", parseInt(e.target.value) || 0)}
                placeholder="es. 2000"
              />
            </div>
            <div className="space-y-2">
              <Label>Costo Copia B/N (€)</Label>
              <Input
                type="number"
                step="0.001"
                value={data.copy_cost_bw || ""}
                onChange={(e) => onChange("copy_cost_bw", parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="space-y-2">
              <Label>Costo Copia Colore (€)</Label>
              <Input
                type="number"
                step="0.001"
                value={data.copy_cost_color || ""}
                onChange={(e) => onChange("copy_cost_color", parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>

          {/* Frequenze conguaglio */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <FrequencySelect
              value={data.conguaglio_copie_bw}
              onChange={(v) => onChange("conguaglio_copie_bw", v)}
              label="Conguaglio Copie B/N"
            />
            <FrequencySelect
              value={data.conguaglio_copie_colore}
              onChange={(v) => onChange("conguaglio_copie_colore", v)}
              label="Conguaglio Copie Colore"
            />
            <FrequencySelect
              value={data.conguaglio_eccedenze}
              onChange={(v) => onChange("conguaglio_eccedenze", v)}
              label="Conguaglio Eccedenze"
            />
          </div>

          {/* Eccedenze */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Eccedenza B/N (€)</Label>
              <Input
                type="number"
                step="0.0001"
                value={data.eccedenza_bw || ""}
                onChange={(e) => onChange("eccedenza_bw", parseFloat(e.target.value) || 0)}
                placeholder="0.0080"
              />
            </div>
            <div className="space-y-2">
              <Label>Eccedenza Colore (€)</Label>
              <Input
                type="number"
                step="0.0001"
                value={data.eccedenza_colore || ""}
                onChange={(e) => onChange("eccedenza_colore", parseFloat(e.target.value) || 0)}
                placeholder="0.0600"
              />
            </div>
            <div className="space-y-2">
              <Label>Eccedenza Scansioni (€)</Label>
              <Input
                type="number"
                step="0.0001"
                value={data.eccedenza_scansioni || ""}
                onChange={(e) => onChange("eccedenza_scansioni", parseFloat(e.target.value) || 0)}
                placeholder="0.0000"
              />
            </div>
          </div>

          {/* Soglie assolute */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Soglia Assoluta B/N</Label>
              <Input
                type="number"
                value={data.soglia_bw || ""}
                onChange={(e) => onChange("soglia_bw", parseInt(e.target.value) || 0)}
                placeholder="es. 50000"
              />
            </div>
            <div className="space-y-2">
              <Label>Soglia Assoluta Colore</Label>
              <Input
                type="number"
                value={data.soglia_colore || ""}
                onChange={(e) => onChange("soglia_colore", parseInt(e.target.value) || 0)}
                placeholder="es. 20000"
              />
            </div>
            {/* Soglie periodiche calcolate */}
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs">Soglia Periodica B/N</Label>
              <div className="px-3 py-2 bg-muted/50 rounded-md text-sm font-mono">
                {sogliaPeriodBw.toLocaleString("it-IT")}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-muted-foreground text-xs">Soglia Periodica Colore</Label>
              <div className="px-3 py-2 bg-muted/50 rounded-md text-sm font-mono">
                {sogliaPeriodColor.toLocaleString("it-IT")}
              </div>
            </div>
          </div>

          {/* Omaggi */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Omaggi
            </Label>
            <Textarea
              value={data.omaggi}
              onChange={(e) => onChange("omaggi", e.target.value)}
              placeholder="Es. 500 copie B/N omaggio per il primo mese..."
              rows={2}
            />
          </div>
        </>
      )}

      {!data.contatore_unico && (
        <div className="p-4 bg-muted/30 rounded-lg border border-border text-sm text-muted-foreground">
          <p>Con contatore non unico, le copie e il conguaglio sono gestiti per ogni singolo bene nella sezione "Prodotti".</p>
        </div>
      )}
    </div>
  );
};

export default QuoteCopieConguaglioSection;
