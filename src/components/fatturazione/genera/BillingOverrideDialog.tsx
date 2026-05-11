import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, ShieldCheck } from "lucide-react";

export interface BillingOverride {
  reason: string;
  at: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contract?: any;
  onConfirm: (reason: string) => void;
}

const PRESETS = [
  "Letture non disponibili dal cliente — fatturazione concordata sul canone",
  "Macchina temporaneamente non raggiungibile via rete — letture in recupero",
  "Cliente in chiusura: fatturazione anticipata su accordo commerciale",
  "Letture rilevate manualmente in cantiere, da inserire successivamente",
];

export function BillingOverrideDialog({ open, onOpenChange, contract, onConfirm }: Props) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) setReason(contract?._billingOverride?.reason || "");
  }, [open, contract?._billingOverride?.reason]);

  const missing = (contract?._missingMachines || []) as Array<{
    serialNumber: string;
    brand?: string;
    model?: string;
    counterType: "bw" | "color";
  }>;

  const canConfirm = reason.trim().length >= 10;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            Fattura senza letture
          </DialogTitle>
          <DialogDescription>
            Sblocca la fatturazione del contratto{" "}
            <strong>{contract?.contract_number}</strong> nonostante manchino
            letture o ci siano discordanze. La motivazione verrà salvata nelle
            note interne della fattura.
          </DialogDescription>
        </DialogHeader>

        {missing.length > 0 && (
          <Alert variant="default" className="border-amber-200 bg-amber-50 text-amber-900">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="text-sm">Macchine senza letture nel periodo</AlertTitle>
            <AlertDescription className="text-xs">
              <ul className="mt-1 space-y-0.5 max-h-28 overflow-auto">
                {missing.slice(0, 8).map((m, i) => (
                  <li key={i}>
                    • <strong>{m.serialNumber}</strong>{" "}
                    {m.brand || m.model ? `(${[m.brand, m.model].filter(Boolean).join(" ")})` : ""}{" "}
                    — {m.counterType === "bw" ? "B/N" : "Colore"}
                  </li>
                ))}
                {missing.length > 8 && <li>… e altre {missing.length - 8}</li>}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="override-reason">Motivazione *</Label>
          <Textarea
            id="override-reason"
            rows={4}
            placeholder="Spiega perché stai forzando la fatturazione senza letture aggiornate…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <p className="text-[11px] text-muted-foreground">
            Minimo 10 caratteri. Comparirà nelle note interne della fattura.
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Motivazioni rapide:</p>
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReason(p)}
                className="text-[11px] px-2 py-1 rounded border bg-muted hover:bg-accent text-left"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            disabled={!canConfirm}
            onClick={() => onConfirm(reason.trim())}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            Conferma e sblocca
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}