import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Euro, Ticket as TicketIcon, CheckCircle2, Loader2, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

type Mode = "invoice_draft" | "carnet_usage" | "skip";

interface Props {
  ticketId: string;
  defaultHours?: number;
  defaultHourlyRate?: number;
  hasContract: boolean;
  onDone?: (result: any) => void;
}

export function FieldFinalizeCard({
  ticketId,
  defaultHours = 1,
  defaultHourlyRate = 0,
  hasContract,
  onDone,
}: Props) {
  const [mode, setMode] = useState<Mode>(hasContract ? "carnet_usage" : "invoice_draft");
  const [hours, setHours] = useState(defaultHours);
  const [rate, setRate] = useState(defaultHourlyRate);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<any>(null);

  const submit = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("field-finalize-intervention", {
        body: { ticket_id: ticketId, mode, hours, hourly_rate: rate, notes },
      });
      if (error) throw error;
      setDone(data);
      logTecnicoEvent({ event_name: "field.finalize.done", ticket_id: ticketId, metadata: { mode } });
      toast.success(
        mode === "invoice_draft"
          ? `Bozza fattura ${data?.invoice_number ?? ""} creata`
          : mode === "carnet_usage"
          ? `Scarico carnet ${hours}h registrato`
          : "Saltato",
      );
      onDone?.(data);
    } catch (e: any) {
      toast.error(e?.message ?? "Errore finalizzazione");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <Card className="border-emerald-300 bg-emerald-50">
        <CardContent className="p-3 flex items-center gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>
            {done.action === "invoice_draft" && (
              <>Bozza fattura <strong>{done.invoice_number}</strong> creata · €{done.total}</>
            )}
            {done.action === "carnet_usage" && <>Carnet scaricato di {done.hours}h</>}
            {done.action === "carnet_already_used" && <>Carnet già scaricato per questo ticket</>}
            {done.action === "skipped" && <>Finalizzazione saltata</>}
          </span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/30">
      <CardContent className="p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold">Finalizza intervento</div>
          <Badge variant="outline" className="text-[10px]">end-to-end</Badge>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <Button
            type="button"
            size="sm"
            variant={mode === "carnet_usage" ? "default" : "outline"}
            disabled={!hasContract}
            onClick={() => setMode("carnet_usage")}
            className="h-auto py-2 flex-col gap-1"
          >
            <TicketIcon className="h-4 w-4" />
            <span className="text-[10px]">Scarico carnet</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "invoice_draft" ? "default" : "outline"}
            onClick={() => setMode("invoice_draft")}
            className="h-auto py-2 flex-col gap-1"
          >
            <Euro className="h-4 w-4" />
            <span className="text-[10px]">Bozza fattura</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "skip" ? "default" : "outline"}
            onClick={() => setMode("skip")}
            className="h-auto py-2 flex-col gap-1"
          >
            <SkipForward className="h-4 w-4" />
            <span className="text-[10px]">Salta</span>
          </Button>
        </div>

        {mode !== "skip" && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Ore</Label>
              <Input
                type="number"
                step="0.25"
                min={0.25}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </div>
            {mode === "invoice_draft" && (
              <div>
                <Label className="text-xs">€/ora</Label>
                <Input
                  type="number"
                  step="1"
                  min={0}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                />
              </div>
            )}
          </div>
        )}

        {mode !== "skip" && (
          <Input
            placeholder="Note (opzionale)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        )}

        <Button onClick={submit} disabled={loading} className="w-full" size="sm">
          {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
          Conferma
        </Button>
      </CardContent>
    </Card>
  );
}