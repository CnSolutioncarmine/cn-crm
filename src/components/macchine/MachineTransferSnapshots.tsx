import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Gauge } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useMachineTransferSnapshots } from "@/hooks/useMachineTransfers";

const MODE_LABELS: Record<string, string> = {
  subentro: "Subentro",
  termina_e_nuovo: "Risoluzione + nuovo",
  solo_macchina: "Solo macchina",
};

const REASON_LABELS: Record<string, string> = {
  cessione_attivita: "Cessione attività",
  richiesta_cliente: "Richiesta cliente",
  cliente_moroso: "Cliente moroso",
  trasloco_gruppo: "Trasloco gruppo",
  errore_anagrafica: "Correzione anagrafica",
  altro: "Altro",
};

interface Props {
  machineId: string;
}

export function MachineTransferSnapshots({ machineId }: Props) {
  const { data: snapshots = [], isLoading } = useMachineTransferSnapshots(machineId);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Caricamento snapshot...</p>;
  }

  if (snapshots.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Gauge className="h-4 w-4" />
          Snapshot contatori per trasferimenti
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {snapshots.map((s) => {
          const baselineChanged =
            (s.baseline_before_bw ?? 0) !== (s.baseline_after_bw ?? 0) ||
            (s.baseline_before_color ?? 0) !== (s.baseline_after_color ?? 0);

          return (
            <div key={s.history_id} className="rounded-md border p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <div className="font-medium">
                    {format(new Date(s.event_date), "dd MMM yyyy HH:mm", { locale: it })}
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    {s.from_client_name || "—"}
                    <ArrowRight className="h-3 w-3" />
                    {s.to_client_name || "—"}
                  </div>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {s.mode && <Badge variant="default">{MODE_LABELS[s.mode] || s.mode}</Badge>}
                  {s.reason_code && (
                    <Badge variant="secondary">{REASON_LABELS[s.reason_code] || s.reason_code}</Badge>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded bg-muted/50 p-3 space-y-1">
                  <div className="font-medium text-muted-foreground uppercase tracking-wide">Cliente origine</div>
                  <div className="flex justify-between">
                    <span>Baseline B/N</span>
                    <span className="font-mono">{s.baseline_before_bw ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Baseline Colore</span>
                    <span className="font-mono">{s.baseline_before_color ?? 0}</span>
                  </div>
                </div>

                <div className="rounded bg-muted/50 p-3 space-y-1">
                  <div className="font-medium text-muted-foreground uppercase tracking-wide">Al trasferimento</div>
                  <div className="flex justify-between">
                    <span>Contatore B/N</span>
                    <span className="font-mono">{s.current_at_transfer_bw ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Contatore Colore</span>
                    <span className="font-mono">{s.current_at_transfer_color ?? 0}</span>
                  </div>
                  <div className="pt-1 border-t border-border/50">
                    <div className="flex justify-between text-primary font-medium">
                      <span>Usate B/N</span>
                      <span className="font-mono">{s.used_at_origin_bw ?? 0}</span>
                    </div>
                    <div className="flex justify-between text-primary font-medium">
                      <span>Usate Colore</span>
                      <span className="font-mono">{s.used_at_origin_color ?? 0}</span>
                    </div>
                  </div>
                </div>

                <div className={`rounded p-3 space-y-1 ${baselineChanged ? "bg-amber-50 border border-amber-200" : "bg-muted/50"}`}>
                  <div className="font-medium text-muted-foreground uppercase tracking-wide">
                    Cliente destinazione {baselineChanged && <Badge variant="outline" className="ml-1">RESET</Badge>}
                  </div>
                  <div className="flex justify-between">
                    <span>Baseline B/N</span>
                    <span className="font-mono">{s.baseline_after_bw ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Baseline Colore</span>
                    <span className="font-mono">{s.baseline_after_color ?? 0}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground pt-1">
                    {baselineChanged
                      ? "Le nuove letture conteggeranno da questo punto."
                      : "Continuità di fatturazione mantenuta."}
                  </p>
                </div>
              </div>

              {s.notes && (
                <p className="text-xs text-muted-foreground italic border-t pt-2">{s.notes}</p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}