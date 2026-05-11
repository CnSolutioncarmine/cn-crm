import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, AlertTriangle, CheckCircle2, Info, History } from "lucide-react";
import { useContractBillingValidation } from "@/hooks/useContractBillingValidation";
import { format } from "date-fns";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEffect, useState } from "react";
import { fetchRecentSnapshots } from "@/lib/billingValidationSnapshots";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contract: any | null;
  periodFrom: Date;
  periodTo: Date;
}

export function BillingDebugDrawer({ open, onOpenChange, contract, periodFrom, periodTo }: Props) {
  const { data, isLoading } = useContractBillingValidation(
    open ? contract : null,
    format(periodFrom, "yyyy-MM-dd"),
    format(periodTo, "yyyy-MM-dd"),
  );
  const [snapshots, setSnapshots] = useState<any[]>([]);
  useEffect(() => {
    if (open && contract?.id) {
      fetchRecentSnapshots(contract.id, 5).then(setSnapshots);
    } else {
      setSnapshots([]);
    }
  }, [open, contract?.id]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Debug calcolo copie</SheetTitle>
          <SheetDescription>
            {contract?.client?.company_name} · {contract?.contract_number}
          </SheetDescription>
        </SheetHeader>

        {isLoading || !data ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4 mt-4">
            {data.status === "ok" ? (
              <Alert className="border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <AlertTitle>Calcoli coerenti</AlertTitle>
                <AlertDescription>Tutte le letture quadrano con il database.</AlertDescription>
              </Alert>
            ) : (
              <Alert variant={data.status === "missing_readings" ? "destructive" : "default"} className={data.status === "mismatch" ? "border-rose-300 bg-rose-50 dark:bg-rose-950/30" : ""}>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle className="capitalize">{data.status.replace("_", " ")}</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-4 space-y-1 text-xs mt-1">
                    {data.messages.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            {data.rowValidations.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                  <Info className="h-4 w-4" /> Righe billing vs letture
                </h4>
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">DB</TableHead>
                        <TableHead className="text-right">Atteso</TableHead>
                        <TableHead className="text-right">Δ</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.rowValidations.map((v) => (
                        <TableRow key={v.rowId}>
                          <TableCell className="text-xs uppercase">{v.counterType}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{v.actualCopies.toLocaleString("it-IT")}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{v.expectedCopies.toLocaleString("it-IT")}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{(v.actualCopies - v.expectedCopies).toLocaleString("it-IT")}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{v.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {Object.entries(data.machinesByCounter).map(([key, machines]) => (
              <div key={key}>
                <h4 className="text-sm font-semibold mb-2">Matricole — {key.split(":")[1]?.toUpperCase()}</h4>
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Matricola</TableHead>
                        <TableHead className="text-right">Iniziale</TableHead>
                        <TableHead className="text-right">Finale</TableHead>
                        <TableHead className="text-right">Δ</TableHead>
                        <TableHead className="text-right">Test</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {machines.map((m) => (
                        <TableRow key={m.machineId} className={!m.hasReadings ? "bg-rose-50 dark:bg-rose-950/20" : ""}>
                          <TableCell className="text-xs">
                            <div>{m.serialNumber}</div>
                            {!m.hasReadings && <span className="text-[10px] text-rose-600">Nessuna lettura</span>}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{m.startReading?.toLocaleString("it-IT") ?? "—"}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{m.endReading?.toLocaleString("it-IT") ?? "—"}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{m.copiesProduced.toLocaleString("it-IT")}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums text-muted-foreground">{m.testCopies}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}

            {data.computedExcessBw !== undefined && (data.computedExcessBw > 0 || (data.computedExcessColor ?? 0) > 0) && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Eccedenze contratto finanziato</AlertTitle>
                <AlertDescription className="text-xs">
                  B/N: {data.computedExcessBw} copie · {(data.computedExcessCostBw ?? 0).toFixed(2)} € <br/>
                  Colore: {data.computedExcessColor} copie · {(data.computedExcessCostColor ?? 0).toFixed(2)} €
                </AlertDescription>
              </Alert>
            )}

            {snapshots.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
                  <History className="h-4 w-4" /> Storico validazioni (ultime 5)
                </h4>
                <div className="rounded-lg border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Quando</TableHead>
                        <TableHead>Origine</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">DB</TableHead>
                        <TableHead className="text-right">Atteso</TableHead>
                        <TableHead>Stato</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {snapshots.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="text-xs">{format(new Date(s.created_at), "dd/MM HH:mm")}</TableCell>
                          <TableCell className="text-xs">{s.source}</TableCell>
                          <TableCell className="text-xs uppercase">{s.counter_type || "—"}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{s.actual_copies?.toLocaleString("it-IT") ?? "—"}</TableCell>
                          <TableCell className="text-right text-xs tabular-nums">{s.expected_copies?.toLocaleString("it-IT") ?? "—"}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{s.status}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}