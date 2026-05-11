import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Settings2 } from "lucide-react";
import type { WizardState } from "./types";

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
}

export function Step2Esigenze({ state, setState }: Props) {
  const r = state.recommendation;
  const setNeed = (key: keyof typeof r.needs, val: boolean) =>
    setState({ ...state, recommendation: { ...r, needs: { ...r.needs, [key]: val } } });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings2 className="w-5 h-5 text-primary" />
          Step 2 — Cosa serve fare
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { k: "print" as const, label: "Stampa" },
            { k: "copy" as const, label: "Copia" },
            { k: "scan" as const, label: "Scansione" },
            { k: "fax" as const, label: "Fax" },
          ].map((n) => (
            <label
              key={n.k}
              className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50"
            >
              <Checkbox checked={r.needs[n.k]} onCheckedChange={(v) => setNeed(n.k, !!v)} />
              <span className="font-medium text-sm">{n.label}</span>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between p-3 border rounded-lg">
          <div>
            <Label className="text-sm font-medium">Stampa a colori</Label>
            <p className="text-xs text-muted-foreground">Se disabilitato verrà proposto un dispositivo monocromatico</p>
          </div>
          <Switch checked={r.color} onCheckedChange={(v) => setState({ ...state, recommendation: { ...r, color: v } })} />
        </div>
      </CardContent>
    </Card>
  );
}