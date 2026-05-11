import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, Loader2, FileText, Printer, Receipt, Plus } from "lucide-react";
import { BillingQuickReadingDialog } from "@/components/billing-dashboard/BillingQuickReadingDialog";
import { useQueryClient } from "@tanstack/react-query";
import type { ContractValidationDetail } from "@/hooks/useBatchContractValidation";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const fmtEur = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

const fmtDate = (d?: string | null) =>
  d ? format(new Date(d), "dd/MM/yyyy", { locale: it }) : "—";

interface Props {
  contract: any;
  validation?: ContractValidationDetail;
  isValidating?: boolean;
}

export function ContractBillingDetail({ contract, validation, isValidating }: Props) {
  const queryClient = useQueryClient();
  const [readingTarget, setReadingTarget] = useState<{
    machineId: string;
    brand: string;
    model: string;
    serialNumber: string;
    showColor: boolean;
    defaultDate: Date;
  } | null>(null);
  const feeRows = contract.feeRows || [];
  const copyRows = contract.copyRows || [];
  const isFinanced = !!contract.isFinanced;
  const isProRataFee = feeRows.some(
    (r: any) =>
      r.notes?.toLowerCase().includes("pro-rata") ||
      r.description?.toLowerCase().includes("pro-rata"),
  );

  const bwRow = copyRows.find((r: any) => r.counter_type === "bw" || r.counter_type === "mono");
  const colorRow = copyRows.find((r: any) => r.counter_type === "color");

  return (
    <div className="bg-muted/30 border-t px-4 py-4 space-y-4">
      {/* Validation alerts */}
      {isValidating && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          Verifica letture in corso…
        </div>
      )}
      {validation && validation.messages.length > 0 && (
        <Alert variant={validation.status === "missing_readings" ? "destructive" : "default"}>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle className="capitalize text-sm">
            {validation.status === "missing_readings"
              ? "Letture mancanti"
              : validation.status === "mismatch"
                ? "Calcoli incoerenti"
                : "Avvisi"}
          </AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4 space-y-0.5 text-xs mt-1">
              {validation.messages.map((m, i) => (
                <li key={i}>{m}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Canone */}
        <section className="rounded-lg border bg-card p-3">
          <header className="flex items-center gap-2 mb-2">
            <Receipt className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Canone</h4>
            {isFinanced && (
              <Badge variant="outline" className="text-[10px]">Finanziato</Badge>
            )}
            {isProRataFee && (
              <Badge variant="outline" className="text-[10px] border-amber-300 text-amber-700">
                Pro-rata
              </Badge>
            )}
          </header>
          {isFinanced ? (
            <p className="text-xs text-muted-foreground">
              Contratto finanziato: nessun canone in fattura.
            </p>
          ) : feeRows.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nessuna riga canone nel periodo.</p>
          ) : (
            <div className="space-y-1.5">
              {feeRows.map((r: any) => (
                <div key={r.id} className="text-xs flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate">
                      {r.description || "Canone noleggio"}
                    </div>
                    <div className="text-muted-foreground">
                      {fmtDate(r.period_from)} → {fmtDate(r.period_to)}
                    </div>
                    {(r.financial_amount || r.service_amount) && (
                      <div className="text-[10px] text-muted-foreground">
                        {r.financial_amount ? `Finanziaria: ${fmtEur(r.financial_amount)}` : ""}
                        {r.financial_amount && r.service_amount ? " · " : ""}
                        {r.service_amount ? `Servizio: ${fmtEur(r.service_amount)}` : ""}
                      </div>
                    )}
                  </div>
                  <div className="font-medium tabular-nums shrink-0">
                    {fmtEur(r.fee_amount || 0)}
                  </div>
                </div>
              ))}
              <div className="border-t pt-1.5 flex justify-between text-xs font-semibold">
                <span>Totale canone</span>
                <span className="tabular-nums">{fmtEur(contract.feeAmount || 0)}</span>
              </div>
            </div>
          )}
        </section>

        {/* Copie */}
        <section className="rounded-lg border bg-card p-3">
          <header className="flex items-center gap-2 mb-2">
            <FileText className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Copie e eccedenze</h4>
          </header>
          <CopyBlock
            label="B/N"
            row={bwRow}
            included={contract.thresholdBw || 0}
            produced={contract.totalDeltaBw || 0}
            excess={contract.excessBw || 0}
            unit={contract.extra_copy_cost_bw || 0}
            cost={contract.excessCostBw || 0}
          />
          <CopyBlock
            label="Colore"
            row={colorRow}
            included={contract.thresholdColor || 0}
            produced={contract.totalDeltaColor || 0}
            excess={contract.excessColor || 0}
            unit={contract.extra_copy_cost_color || 0}
            cost={contract.excessCostColor || 0}
          />
          {isFinanced &&
            validation?.computedExcessBw !== undefined &&
            (validation.computedExcessBw > 0 || (validation.computedExcessColor ?? 0) > 0) && (
              <Alert className="mt-2">
                <AlertTriangle className="h-3 w-3" />
                <AlertDescription className="text-[11px]">
                  Eccedenze rilevate da letture: B/N {validation.computedExcessBw} ({fmtEur(validation.computedExcessCostBw ?? 0)}) ·
                  Colore {validation.computedExcessColor} ({fmtEur(validation.computedExcessCostColor ?? 0)})
                </AlertDescription>
              </Alert>
            )}
        </section>
      </div>

      {/* Macchine MIF per counter group */}
      {validation && Object.keys(validation.machinesByCounter).length > 0 && (
        <section className="rounded-lg border bg-card p-3">
          <header className="flex items-center gap-2 mb-2">
            <Printer className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Macchine MIF nel periodo</h4>
          </header>
          <div className="space-y-3">
            {Object.entries(validation.machinesByCounter).map(([key, machines]) => {
              const kind = key.split(":")[1]?.toUpperCase();
              return (
                <div key={key}>
                  <div className="text-[11px] font-medium text-muted-foreground mb-1">
                    Conteggio {kind}
                  </div>
                  <div className="rounded border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">Matricola</TableHead>
                          <TableHead className="text-xs">Modello</TableHead>
                          <TableHead className="text-right text-xs">Iniziale</TableHead>
                          <TableHead className="text-right text-xs">Finale</TableHead>
                          <TableHead className="text-right text-xs">Δ</TableHead>
                          <TableHead className="text-right text-xs">Test</TableHead>
                          <TableHead className="text-right text-xs w-32">Azioni</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {machines.map((m) => (
                          <TableRow
                            key={m.machineId}
                            className={!m.hasReadings ? "bg-destructive/10" : ""}
                          >
                            <TableCell className="text-xs font-medium">
                              {m.serialNumber}
                              {!m.hasReadings && (
                                <div className="text-[10px] text-destructive font-semibold">
                                  ❌ Nessuna lettura nel periodo
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {[m.brand, m.model].filter(Boolean).join(" ")}
                            </TableCell>
                            <TableCell className="text-right text-xs tabular-nums">
                              {m.startReading?.toLocaleString("it-IT") ?? "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs tabular-nums">
                              {m.endReading?.toLocaleString("it-IT") ?? "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs tabular-nums font-medium">
                              {m.copiesProduced.toLocaleString("it-IT")}
                            </TableCell>
                            <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                              {m.testCopies}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] px-2"
                                onClick={() => {
                                  const periodToStr =
                                    copyRows.find((r: any) => (r.counter_type === "color") === (kind === "COLOR"))?.period_to ||
                                    copyRows[0]?.period_to ||
                                    feeRows[0]?.period_to;
                                  const hasColor =
                                    Object.keys(validation!.machinesByCounter).some((k) => k.endsWith(":color")) ||
                                    (contract.thresholdColor || 0) > 0;
                                  setReadingTarget({
                                    machineId: m.machineId,
                                    brand: m.brand || "",
                                    model: m.model || "",
                                    serialNumber: m.serialNumber || "",
                                    showColor: hasColor,
                                    defaultDate: periodToStr ? new Date(periodToStr) : new Date(),
                                  });
                                }}
                              >
                                <Plus className="h-3 w-3 mr-1" />
                                Lettura
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {readingTarget && (
        <BillingQuickReadingDialog
          open={!!readingTarget}
          onOpenChange={(v) => !v && setReadingTarget(null)}
          machineId={readingTarget.machineId}
          machineInfo={{
            brand: readingTarget.brand,
            model: readingTarget.model,
            serialNumber: readingTarget.serialNumber,
          }}
          showColorCounter={readingTarget.showColor}
          defaultDate={readingTarget.defaultDate}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["pending-billing"] });
            queryClient.invalidateQueries({ queryKey: ["batch-contract-validation"] });
            queryClient.refetchQueries({ queryKey: ["pending-billing"] });
            queryClient.refetchQueries({ queryKey: ["batch-contract-validation"] });
            setReadingTarget(null);
          }}
        />
      )}
    </div>
  );
}

function CopyBlock({
  label,
  row,
  included,
  produced,
  excess,
  unit,
  cost,
}: {
  label: string;
  row: any;
  included: number;
  produced: number;
  excess: number;
  unit: number;
  cost: number;
}) {
  if (!row && produced === 0 && excess === 0 && included === 0) return null;
  const isProRata = !!(row?.notes?.toLowerCase().includes("pro-rata"));
  return (
    <div className="border-b last:border-b-0 py-1.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="font-medium flex items-center gap-1.5">
          {label}
          {row?.is_estimated && (
            <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700">
              stimata
            </Badge>
          )}
          {isProRata && (
            <Badge variant="outline" className="text-[9px] border-amber-300 text-amber-700">
              pro-rata
            </Badge>
          )}
        </div>
        <div className="font-semibold tabular-nums">{fmtEur(cost)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-1 text-[11px] text-muted-foreground">
        <div>
          Prodotte: <span className="tabular-nums text-foreground">{produced.toLocaleString("it-IT")}</span>
        </div>
        <div>
          Incluse: <span className="tabular-nums text-foreground">{included.toLocaleString("it-IT")}</span>
        </div>
        <div>
          Eccedenti: <span className="tabular-nums text-foreground">{excess.toLocaleString("it-IT")}</span>
        </div>
      </div>
      {unit > 0 && (
        <div className="text-[10px] text-muted-foreground">
          Costo unitario eccedenza: {fmtEur(unit)}
        </div>
      )}
      {row?.period_from && (
        <div className="text-[10px] text-muted-foreground">
          Periodo: {fmtDate(row.period_from)} → {fmtDate(row.period_to)}
        </div>
      )}
    </div>
  );
}