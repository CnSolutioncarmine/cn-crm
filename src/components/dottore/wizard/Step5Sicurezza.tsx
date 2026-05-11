import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldCheck } from "lucide-react";
import type { WizardState } from "./types";
import { SECTORS } from "./types";

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
}

export function Step5Sicurezza({ state, setState }: Props) {
  const r = state.recommendation;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-primary" />
          Step 5 — Finiture, sicurezza e contesto
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>Settore di utilizzo</Label>
          <Select
            value={r.sector ?? ""}
            onValueChange={(v) => setState({ ...state, recommendation: { ...r, sector: v } })}
          >
            <SelectTrigger><SelectValue placeholder="Seleziona settore" /></SelectTrigger>
            <SelectContent>
              {SECTORS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {[
          { k: "finishing" as const, label: "Finiture (pinzatura, foratura)", desc: "Necessità di documenti rifiniti" },
          { k: "securityFeatures" as const, label: "Sicurezza avanzata", desc: "Crittografia, badge, log accessi" },
          { k: "perUserAccount" as const, label: "Account per utente", desc: "Tracciatura per persona, code stampa" },
          { k: "openToPublic" as const, label: "Aperto al pubblico", desc: "Studi, sportelli, showroom" },
        ].map((opt) => (
          <div key={opt.k} className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <Label className="text-sm font-medium">{opt.label}</Label>
              <p className="text-xs text-muted-foreground">{opt.desc}</p>
            </div>
            <Switch
              checked={!!r[opt.k]}
              onCheckedChange={(v) => setState({ ...state, recommendation: { ...r, [opt.k]: v } })}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}