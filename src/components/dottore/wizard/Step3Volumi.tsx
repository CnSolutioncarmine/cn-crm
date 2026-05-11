import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { BarChart3, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { WizardState } from "./types";
import { useState, useEffect } from "react";

interface VolumeInputProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  disabled?: boolean;
  step?: number;
  hint?: string;
}

function VolumeInput({ label, value, onChange, disabled, step = 100, hint }: VolumeInputProps) {
  const [text, setText] = useState<string>(value > 0 ? String(value) : "");

  useEffect(() => {
    // mantieni l'input sincronizzato con lo stato esterno
    const current = Number(text.replace(/\D/g, "")) || 0;
    if (current !== value) {
      setText(value > 0 ? String(value) : "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const commit = (raw: string) => {
    // accetta solo cifre, rimuove zeri iniziali
    const cleaned = raw.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
    setText(cleaned);
    onChange(Number(cleaned) || 0);
  };

  const bump = (delta: number) => {
    const next = Math.max(0, (Number(text) || 0) + delta);
    setText(next > 0 ? String(next) : "");
    onChange(next);
  };

  const formatted = value > 0 ? value.toLocaleString("it-IT") : "";

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <Label className="text-sm">{label}</Label>
        {value > 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">{formatted}/mese</span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          disabled={disabled || (Number(text) || 0) <= 0}
          onClick={() => bump(-step)}
          aria-label={`Diminuisci ${label}`}
        >
          <Minus className="w-4 h-4" />
        </Button>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          disabled={disabled}
          value={text}
          placeholder="0"
          onChange={(e) => commit(e.target.value)}
          onFocus={(e) => e.target.select()}
          className="h-11 flex-1 min-w-0 rounded-md border border-input bg-background px-3 text-center text-base font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          disabled={disabled}
          onClick={() => bump(step)}
          aria-label={`Aumenta ${label}`}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}

interface Props {
  state: WizardState;
  setState: (next: WizardState) => void;
}

export function Step3Volumi({ state, setState }: Props) {
  const r = state.recommendation;
  const setVol = (k: keyof typeof r.monthlyVolume, val: number) =>
    setState({ ...state, recommendation: { ...r, monthlyVolume: { ...r.monthlyVolume, [k]: val } } });

  const totale = r.monthlyVolume.mono + (r.color ? r.monthlyVolume.color : 0);
  const PRESETS = [500, 1000, 2500, 5000];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Step 3 — Volumi mensili stimati
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <VolumeInput
            label="Stampe B/N"
            value={r.monthlyVolume.mono}
            onChange={(v) => setVol("mono", v)}
          />
          <VolumeInput
            label="Stampe Colore"
            value={r.monthlyVolume.color}
            onChange={(v) => setVol("color", v)}
            disabled={!r.color}
            hint={!r.color ? "Abilitato solo con stampa colore" : undefined}
          />
          <VolumeInput
            label="Scansioni"
            value={r.monthlyVolume.scan}
            onChange={(v) => setVol("scan", v)}
            disabled={!r.needs.scan}
            hint={!r.needs.scan ? "Abilita la funzione scansione nello Step 2" : undefined}
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground uppercase tracking-wide">Volumi rapidi B/N</Label>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p}
                type="button"
                variant={r.monthlyVolume.mono === p ? "default" : "outline"}
                size="sm"
                onClick={() => setVol("mono", p)}
              >
                {p.toLocaleString("it-IT")}
              </Button>
            ))}
          </div>
        </div>

        {totale > 0 && (
          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
            <span className="text-sm text-muted-foreground">Totale stampe mensili</span>
            <span className="text-base font-semibold tabular-nums">
              {totale.toLocaleString("it-IT")}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between p-3 border rounded-lg">
          <div>
            <Label className="text-sm font-medium">Volume scansioni elevato</Label>
            <p className="text-xs text-muted-foreground">Oltre 1.000 scansioni/mese — privilegia MFP performanti</p>
          </div>
          <Switch
            checked={r.highScanVolume}
            onCheckedChange={(v) => setState({ ...state, recommendation: { ...r, highScanVolume: v } })}
          />
        </div>
      </CardContent>
    </Card>
  );
}