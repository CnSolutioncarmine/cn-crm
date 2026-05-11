import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  ContractSemaforo,
  SemaforoCell,
  SEMAFORO_BADGE_CLASSES,
  SEMAFORO_COLOR_CLASSES,
  SEMAFORO_LABEL,
} from "@/lib/billingSemaforo";
import { Eye, Bug, RefreshCw, Wand2, ChevronDown, ChevronRight, Loader2, Calendar, AlertTriangle, Unlock, ShieldCheck, X, Hourglass, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, Fragment } from "react";
import { ContractBillingDetail } from "./ContractBillingDetail";

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

const fmtDay = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

function getContractBillingPeriod(
  contract: any,
  fallbackFrom?: Date,
  fallbackTo?: Date,
): { from: Date; to: Date } | null {
  const collect = (rows: any[]) => {
    const fs = rows.map((r) => r?.period_from).filter(Boolean).map((d: string) => new Date(d).getTime());
    const ts = rows.map((r) => r?.period_to).filter(Boolean).map((d: string) => new Date(d).getTime());
    if (!fs.length || !ts.length) return null;
    return { from: new Date(Math.min(...fs)), to: new Date(Math.max(...ts)) };
  };
  if (Array.isArray(contract?.feeRows) && contract.feeRows.length > 0) {
    const r = collect(contract.feeRows);
    if (r) return r;
  }
  if (Array.isArray(contract?.copyRows) && contract.copyRows.length > 0) {
    const r = collect(contract.copyRows);
    if (r) return r;
  }
  if (fallbackFrom && fallbackTo) return { from: fallbackFrom, to: fallbackTo };
  return null;
}

export interface PendingRow {
  contract: any;
  semaforo: ContractSemaforo;
}

interface Props {
  rows: PendingRow[];
  selected: string[];
  onToggle: (id: string) => void;
  onToggleAll: (allIds: string[]) => void;
  onPreviewSingle?: (id: string) => void;
  onDebug?: (contract: any) => void;
  onRecalc?: (contractId: string) => void;
  onEstimate?: (contractId: string) => void;
  onOverride?: (contractId: string) => void;
  onClearOverride?: (contractId: string) => void;
  busyContractId?: string | null;
  isValidating?: boolean;
  fallbackPeriodFrom?: Date;
  fallbackPeriodTo?: Date;
}

function SemaforoPill({ cell }: { cell: SemaforoCell }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium cursor-help",
              SEMAFORO_BADGE_CLASSES[cell.status],
            )}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", SEMAFORO_COLOR_CLASSES[cell.status])} />
            {cell.label}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          <p className="font-semibold mb-0.5">{SEMAFORO_LABEL[cell.status]}</p>
          <p>{cell.tooltip}</p>
          {cell.missingDetails && cell.missingDetails.length > 0 && (
            <ul className="mt-1 space-y-0.5">
              {cell.missingDetails.map((m, i) => (
                <li key={i} className="text-[11px]">
                  • <strong>{m.serial}</strong>
                  {m.brand || m.model ? ` (${[m.brand, m.model].filter(Boolean).join(" ")})` : ""}
                  {m.period ? ` — ${m.period}` : ""}
                </li>
              ))}
            </ul>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function PendingBillingTable({
  rows,
  selected,
  onToggle,
  onToggleAll,
  onPreviewSingle,
  onDebug,
  onRecalc,
  onEstimate,
  onOverride,
  onClearOverride,
  busyContractId,
  isValidating,
  fallbackPeriodFrom,
  fallbackPeriodTo,
}: Props) {
  const allReadyIds = rows.filter((r) => r.semaforo.isReady).map((r) => r.contract.id);
  const allSelected = allReadyIds.length > 0 && allReadyIds.every((id) => selected.includes(id));
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const toggleExpand = (id: string) => setExpandedId((cur) => (cur === id ? null : id));

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Nessun contratto fatturabile per i filtri selezionati.
      </div>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden md:block rounded-lg border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={() => onToggleAll(allReadyIds)}
                  aria-label="Seleziona tutti i pronti"
                />
              </TableHead>
              <TableHead>Cliente / Contratto</TableHead>
              <TableHead>Canone</TableHead>
              <TableHead>B/N</TableHead>
              <TableHead>Colore</TableHead>
              <TableHead>Eccedenze</TableHead>
              <TableHead className="text-right">Totale</TableHead>
              <TableHead className="w-44 text-right">Azioni</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ contract, semaforo }) => {
              const isSel = selected.includes(contract.id);
              const isExp = expandedId === contract.id;
              return (
                <Fragment key={contract.id}>
                <TableRow
                  className={cn(
                    isSel && "bg-primary/5",
                    isExp && "bg-muted/30",
                    semaforo.overall === "missing" && "opacity-90",
                  )}
                >
                  <TableCell onClick={(e) => { e.stopPropagation(); toggleExpand(contract.id); }} className="cursor-pointer">
                    {isExp ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isSel}
                      disabled={!semaforo.isReady}
                      onCheckedChange={() => onToggle(contract.id)}
                    />
                  </TableCell>
                  <TableCell className="cursor-pointer" onClick={() => toggleExpand(contract.id)}>
                    <div className="font-medium">{contract.client?.company_name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
                      <span>{contract.contract_number}</span>
                      {contract.machine?.model && <span>· {contract.machine.model}</span>}
                      {contract.isFinanced && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          Finanziato
                        </Badge>
                      )}
                      {contract.isFinanced && semaforo.hasInconsistent && (
                        <TooltipProvider delayDuration={150}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex items-center gap-0.5 rounded px-1 py-0 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 cursor-help">
                                <AlertTriangle className="h-3 w-3" />
                                Discordanza letture
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-xs">
                              Le copie calcolate dalle letture non coincidono con quelle in DB. Per i contratti finanziati la fatturazione delle eccedenze resta consentita.
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {semaforo.isOverridden && (
                        <TooltipProvider delayDuration={150}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="inline-flex items-center gap-1 rounded px-1.5 py-0 text-[10px] text-blue-700 bg-blue-50 border border-blue-200 cursor-help">
                                <ShieldCheck className="h-3 w-3" />
                                Forzata
                              </span>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-xs">
                              <p className="font-semibold mb-0.5">Fatturazione forzata senza letture</p>
                              <p>{semaforo.overrideReason}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {(() => {
                        const pending = (contract as any)._pendingForcedPeriods as any[] | undefined;
                        if (!pending?.length) return null;
                        return (
                          <TooltipProvider delayDuration={150}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-1 rounded px-1.5 py-0 text-[10px] text-amber-800 bg-amber-50 border border-amber-300 cursor-help animate-pulse">
                                  <Hourglass className="h-3 w-3" />
                                  Letture in arrivo ({pending.length})
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-xs text-xs">
                                <p className="font-semibold mb-1">Periodi forzati senza letture</p>
                                <p className="mb-1">Quando arriveranno le letture, le copie di questi periodi verranno automaticamente assorbite nel calcolo del periodo successivo:</p>
                                <ul className="space-y-0.5">
                                  {pending.slice(0, 5).map((p) => (
                                    <li key={p.id}>
                                      • {p.period_from} → {p.period_to} ({p.counter_type === "bw" ? "B/N" : "Colore"})
                                      {p.invoice_number ? ` · ft. ${p.invoice_number}` : ""}
                                    </li>
                                  ))}
                                  {pending.length > 5 && <li>… e altri {pending.length - 5}</li>}
                                </ul>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        );
                      })()}
                      {(() => {
                        const forced = ((contract as any)._forcedPeriods || []) as any[];
                        const recovered = forced.filter((p) => p.pending_readings_recovered);
                        if (!recovered.length) return null;
                        return (
                          <TooltipProvider delayDuration={150}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-1 rounded px-1.5 py-0 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 cursor-help">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Recuperate ({recovered.length})
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-xs text-xs">
                                <p className="font-semibold mb-0.5">Letture recuperate</p>
                                <p>{recovered.length} periodi forzati hanno ricevuto letture successive che hanno assorbito le copie.</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        );
                      })()}
                    </div>
                    {(() => {
                      const p = getContractBillingPeriod(contract, fallbackPeriodFrom, fallbackPeriodTo);
                      if (!p) return null;
                      return (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Calendar className="h-3 w-3" />
                          <span>{fmtDay(p.from)} → {fmtDay(p.to)}</span>
                        </div>
                      );
                    })()}
                  </TableCell>
                  <TableCell><SemaforoPill cell={semaforo.canone} /></TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <SemaforoPill cell={semaforo.bw} />
                      {isValidating && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <SemaforoPill cell={semaforo.color} />
                      {isValidating && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                    </div>
                  </TableCell>
                  <TableCell><SemaforoPill cell={semaforo.excess} /></TableCell>
                  <TableCell className="text-right font-semibold">
                    {semaforo.total > 0 ? formatCurrency(semaforo.total) : "—"}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-0.5">
                      {onDebug && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onDebug(contract)} title="Debug calcoli">
                          <Bug className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {onRecalc && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onRecalc(contract.id)} title="Ricalcola da letture" disabled={busyContractId === contract.id}>
                          <RefreshCw className={`h-3.5 w-3.5 ${busyContractId === contract.id ? "animate-spin" : ""}`} />
                        </Button>
                      )}
                      {onEstimate && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEstimate(contract.id)} title="Genera copie presunte" disabled={busyContractId === contract.id}>
                          <Wand2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {onOverride && !semaforo.isReady && semaforo.overall === "missing" && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          onClick={() => onOverride(contract.id)}
                          title="Fattura comunque (specifica motivazione)"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {onClearOverride && semaforo.isOverridden && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => onClearOverride(contract.id)}
                          title="Rimuovi forzatura"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {onPreviewSingle && semaforo.isReady && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onPreviewSingle(contract.id)} title="Anteprima PDF">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
                {isExp && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={9} className="p-0">
                      <ContractBillingDetail
                        contract={contract}
                        validation={(contract as any)._validationDetail}
                        isValidating={isValidating}
                      />
                    </TableCell>
                  </TableRow>
                )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-2">
        {rows.map(({ contract, semaforo }) => {
          const isSel = selected.includes(contract.id);
          const isExp = expandedId === contract.id;
          return (
            <div
              key={contract.id}
              className={cn(
                "rounded-lg border p-3 space-y-2",
                isSel && "border-primary bg-primary/5",
                semaforo.overall === "missing" && "opacity-70",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <Checkbox
                    checked={isSel}
                    disabled={!semaforo.isReady}
                    className="mt-0.5"
                    onCheckedChange={() => onToggle(contract.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div className="min-w-0 cursor-pointer" onClick={() => toggleExpand(contract.id)}>
                    <div className="font-medium truncate">{contract.client?.company_name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {contract.contract_number}
                      {contract.machine?.model && ` · ${contract.machine.model}`}
                    </div>
                    {(() => {
                      const p = getContractBillingPeriod(contract, fallbackPeriodFrom, fallbackPeriodTo);
                      if (!p) return null;
                      return (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Calendar className="h-3 w-3" />
                          <span>{fmtDay(p.from)} → {fmtDay(p.to)}</span>
                        </div>
                      );
                    })()}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-semibold text-sm">
                    {semaforo.total > 0 ? formatCurrency(semaforo.total) : "—"}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleExpand(contract.id)}
                    className="text-[10px] text-primary mt-0.5"
                  >
                    {isExp ? "Nascondi" : "Dettagli"}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <SemaforoPill cell={semaforo.canone} />
                <SemaforoPill cell={semaforo.bw} />
                <SemaforoPill cell={semaforo.color} />
                <SemaforoPill cell={semaforo.excess} />
              </div>
              {isExp && (
                <div className="-mx-3 -mb-3">
                  <ContractBillingDetail
                    contract={contract}
                    validation={(contract as any)._validationDetail}
                    isValidating={isValidating}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}