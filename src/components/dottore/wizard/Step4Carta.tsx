import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { FileType2 } from "lucide-react";
import type { WizardState } from "./types";
import type { PaperFormat } from "@/lib/dottore/types";

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
}

const FORMATS: { value: PaperFormat; label: string }[] = [
  { value: "A4", label: "A4" },
  { value: "A3", label: "A3" },
  { value: "A3+", label: "A3+" },
  { value: "banner", label: "Banner / Lunghi" },
];

export function Step4Carta({ state, setState }: Props) {
  const r = state.recommendation;
  const toggleFormat = (f: PaperFormat, on: boolean) => {
    const next = on ? Array.from(new Set([...r.paperFormat, f])) : r.paperFormat.filter((x) => x !== f);
    setState({ ...state, recommendation: { ...r, paperFormat: next.length ? next : ["A4"] } });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileType2 className="w-5 h-5 text-primary" />
          Step 4 — Carta e cassetti
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="mb-2 block">Formati richiesti</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {FORMATS.map((f) => (
              <label key={f.value} className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50">
                <Checkbox checked={r.paperFormat.includes(f.value)} onCheckedChange={(v) => toggleFormat(f.value, !!v)} />
                <span className="text-sm font-medium">{f.label}</span>
              </label>
            ))}
          </div>
        </div>

        {[
          { k: "highCapacityPaper" as const, label: "Capienza carta elevata", desc: "Cassetto ad alta capacità (>1.500 fogli)" },
          { k: "needsExtraTray" as const, label: "Cassetto carta aggiuntivo", desc: "Per supporti diversi o moduli prestampati" },
          { k: "needsCabinet" as const, label: "Mobiletto / Cabinet", desc: "Base d'appoggio o contenitore" },
        ].map((opt) => (
          <div key={opt.k} className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <Label className="text-sm font-medium">{opt.label}</Label>
              <p className="text-xs text-muted-foreground">{opt.desc}</p>
            </div>
            <Switch
              checked={r[opt.k]}
              onCheckedChange={(v) => setState({ ...state, recommendation: { ...r, [opt.k]: v } })}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}