import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Download, CheckCircle, Edit2, Wrench } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";
import { LineType } from "@/hooks/useInvoices";

interface PreviewLineItem {
  id?: string;
  line_type: LineType;
  description: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  line_total: number;
  isProRata?: boolean;
  isEstimated?: boolean;
  machineDetails?: {
    serialNumber: string;
    brand: string;
    model: string;
    copiesProduced: number;
    startReading: number | null;
    endReading: number | null;
  }[];
  copiesSummary?: {
    totalProduced: number;
    included: number;
    excess: number;
    proRataNote?: string;
  };
}

interface ContractPreview {
  contractId: string;
  clientName: string;
  contractNumber: string;
  machineModel?: string;
  serialNumber?: string;
  lines: PreviewLineItem[];
}

interface InvoicePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contracts: ContractPreview[];
  periodStart: Date;
  periodEnd: Date;
  onConfirm: (contracts: ContractPreview[]) => Promise<void>;
}

const lineTypes: { value: LineType; label: string }[] = [
  { value: "canone", label: "Canone" },
  { value: "copie_bw", label: "Copie B/N" },
  { value: "copie_color", label: "Copie Colore" },
  { value: "intervento", label: "Intervento" },
  { value: "materiale", label: "Materiale" },
  { value: "prodotto", label: "Prodotto" },
  { value: "altro", label: "Altro" },
];

export function InvoicePreviewDialog({
  open,
  onOpenChange,
  contracts: initialContracts,
  periodStart,
  periodEnd,
  onConfirm,
}: InvoicePreviewDialogProps) {
  const [contracts, setContracts] = useState<ContractPreview[]>([]);
  const [isConfirming, setIsConfirming] = useState(false);
  const [editingLine, setEditingLine] = useState<{ contractIndex: number; lineIndex: number } | null>(null);

  useEffect(() => {
    if (open) {
      setContracts(initialContracts);
      setEditingLine(null);
    }
  }, [open, initialContracts]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(amount);

  const formatNumber = (num: number) =>
    new Intl.NumberFormat("it-IT").format(num);

  const calculateLineTotal = (line: PreviewLineItem) => {
    return line.quantity * line.unit_price * (1 - line.discount_percent / 100);
  };

  const updateLine = (contractIndex: number, lineIndex: number, field: keyof PreviewLineItem, value: any) => {
    const newContracts = [...contracts];
    const line = { ...newContracts[contractIndex].lines[lineIndex], [field]: value };
    line.line_total = calculateLineTotal(line);
    newContracts[contractIndex].lines[lineIndex] = line;
    setContracts(newContracts);
  };

  const addLine = (contractIndex: number) => {
    const newContracts = [...contracts];
    newContracts[contractIndex].lines.push({
      line_type: "altro",
      description: "",
      quantity: 1,
      unit_price: 0,
      discount_percent: 0,
      line_total: 0,
    });
    setContracts(newContracts);
    setEditingLine({ contractIndex, lineIndex: newContracts[contractIndex].lines.length - 1 });
  };

  const removeLine = (contractIndex: number, lineIndex: number) => {
    const newContracts = [...contracts];
    newContracts[contractIndex].lines.splice(lineIndex, 1);
    setContracts(newContracts);
    setEditingLine(null);
  };

  const getTotalForContract = (contract: ContractPreview) => {
    return contract.lines.reduce((sum, line) => sum + line.line_total, 0);
  };

  const getGrandTotal = () => {
    return contracts.reduce((sum, contract) => sum + getTotalForContract(contract), 0);
  };

  const handleConfirm = async () => {
    // Validate all lines have descriptions
    for (const contract of contracts) {
      for (const line of contract.lines) {
        if (!line.description.trim()) {
          toast.error("Tutte le righe devono avere una descrizione");
          return;
        }
      }
    }

    setIsConfirming(true);
    try {
      await onConfirm(contracts);
      onOpenChange(false);
    } catch (error) {
      console.error(error);
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Anteprima Fatture</DialogTitle>
          <DialogDescription>
            Verifica e personalizza le righe delle fatture prima della generazione.
            Periodo: {format(periodStart, "dd/MM/yyyy")} - {format(periodEnd, "dd/MM/yyyy")}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-6">
            {contracts.map((contract, contractIndex) => (
              <div key={contract.contractId} className="border rounded-lg p-4">
                {/* Contract header */}
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-semibold text-lg">{contract.clientName}</h3>
                    <p className="text-sm text-muted-foreground">
                      {contract.contractNumber}
                      {contract.machineModel && ` - ${contract.machineModel}`}
                      {contract.serialNumber && ` (${contract.serialNumber})`}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-lg font-bold">
                    {formatCurrency(getTotalForContract(contract))}
                  </Badge>
                </div>

                {/* Lines table */}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Tipo</TableHead>
                      <TableHead>Descrizione</TableHead>
                      <TableHead className="text-right w-[80px]">Qtà</TableHead>
                      <TableHead className="text-right w-[100px]">Prezzo</TableHead>
                      <TableHead className="text-right w-[60px]">Sc.%</TableHead>
                      <TableHead className="text-right w-[100px]">Totale</TableHead>
                      <TableHead className="w-[60px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contract.lines.map((line, lineIndex) => {
                      const isEditing = editingLine?.contractIndex === contractIndex && editingLine?.lineIndex === lineIndex;
                      const isInstallation =
                        line.line_type === "altro" &&
                        /installazione/i.test(line.description);

                      return (
                        <React.Fragment key={lineIndex}>
                          <TableRow className={isInstallation ? "bg-amber-50/60 hover:bg-amber-50" : undefined}>
                            <TableCell>
                              {isEditing ? (
                                <Select
                                  value={line.line_type}
                                  onValueChange={(value) => updateLine(contractIndex, lineIndex, "line_type", value)}
                                >
                                  <SelectTrigger className="h-8">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {lineTypes.map((type) => (
                                      <SelectItem key={type.value} value={type.value}>
                                        {type.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    {isInstallation && <Wrench className="h-3 w-3 text-amber-600" />}
                                    {isInstallation
                                      ? "Installazione"
                                      : lineTypes.find((t) => t.value === line.line_type)?.label}
                                  </span>
                                  {isInstallation && (
                                    <Badge className="text-[10px] px-1.5 py-0 w-fit bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100">
                                      Una tantum
                                    </Badge>
                                  )}
                                  {line.isProRata && (
                                    <Badge className="text-[10px] px-1.5 py-0 w-fit bg-orange-100 text-orange-700 border-orange-200 hover:bg-orange-100">
                                      Pro-rata
                                    </Badge>
                                  )}
                                  {line.isEstimated && (
                                    <Badge className="text-[10px] px-1.5 py-0 w-fit bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-100">
                                      Presunta
                                    </Badge>
                                  )}
                                </div>
                              )}
                            </TableCell>
                            <TableCell>
                              {isEditing ? (
                                <Input
                                  value={line.description}
                                  onChange={(e) => updateLine(contractIndex, lineIndex, "description", e.target.value)}
                                  className="h-8"
                                  placeholder="Descrizione riga"
                                />
                              ) : (
                                <span className="text-sm">{line.description}</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {isEditing ? (
                                <Input
                                  type="number"
                                  value={line.quantity}
                                  onChange={(e) => updateLine(contractIndex, lineIndex, "quantity", parseFloat(e.target.value) || 0)}
                                  className="h-8 w-20 text-right"
                                />
                              ) : (
                                line.quantity.toLocaleString("it-IT")
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {isEditing ? (
                                <Input
                                  type="number"
                                  step="0.01"
                                  value={line.unit_price}
                                  onChange={(e) => updateLine(contractIndex, lineIndex, "unit_price", parseFloat(e.target.value) || 0)}
                                  className="h-8 w-24 text-right"
                                />
                              ) : (
                                formatCurrency(line.unit_price)
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              {isEditing ? (
                                <Input
                                  type="number"
                                  step="1"
                                  value={line.discount_percent}
                                  onChange={(e) => updateLine(contractIndex, lineIndex, "discount_percent", parseFloat(e.target.value) || 0)}
                                  className="h-8 w-16 text-right"
                                />
                              ) : (
                                line.discount_percent > 0 ? `${line.discount_percent}%` : "-"
                              )}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatCurrency(line.line_total)}
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => setEditingLine(isEditing ? null : { contractIndex, lineIndex })}
                                >
                                  <Edit2 className="h-3 w-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => removeLine(contractIndex, lineIndex)}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>

                          {/* Machine details sub-rows */}
                          {line.machineDetails && line.machineDetails.length > 0 && (
                            <>
                              {line.machineDetails.map((md, mdIdx) => (
                                <TableRow key={`md-${lineIndex}-${mdIdx}`} className="bg-muted/30">
                                  <TableCell></TableCell>
                                  <TableCell colSpan={4} className="py-1">
                                    <span className="text-xs text-muted-foreground pl-4">
                                      {md.brand && md.model ? `${md.brand} ${md.model} - ` : ""}
                                      Matr. {md.serialNumber}:{" "}
                                      {md.startReading != null && md.endReading != null
                                        ? `Inizio ${formatNumber(md.startReading)} → Fine ${formatNumber(md.endReading)} = ${formatNumber(md.copiesProduced)} copie`
                                        : md.copiesProduced > 0
                                          ? `${formatNumber(md.copiesProduced)} copie`
                                          : "Nessuna lettura nel periodo"}
                                    </span>
                                  </TableCell>
                                  <TableCell></TableCell>
                                  <TableCell></TableCell>
                                </TableRow>
                              ))}
                              {line.copiesSummary && (
                                <TableRow className="bg-muted/30 border-b-2">
                                  <TableCell></TableCell>
                                  <TableCell colSpan={4} className="py-1">
                                    <div className="pl-4 space-y-0.5">
                                      <span className="text-xs font-medium">
                                        Totale prodotte: {formatNumber(line.copiesSummary.totalProduced)} | 
                                        Incluse: {formatNumber(line.copiesSummary.included)} | 
                                        Eccedenti: {formatNumber(line.copiesSummary.excess)}
                                      </span>
                                      {line.copiesSummary.proRataNote && (
                                        <p className="text-[10px] text-muted-foreground italic">
                                          {line.copiesSummary.proRataNote}
                                        </p>
                                      )}
                                    </div>
                                  </TableCell>
                                  <TableCell></TableCell>
                                  <TableCell></TableCell>
                                </TableRow>
                              )}
                            </>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>

                {/* Add line button */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => addLine(contractIndex)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Aggiungi riga
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>

        <Separator />

        {/* Grand total */}
        <div className="flex justify-between items-center px-4 py-2 bg-muted/50 rounded-lg">
          <div>
            <p className="font-medium">{contracts.length} fatture da generare</p>
            <p className="text-sm text-muted-foreground">
              {contracts.reduce((sum, c) => sum + c.lines.length, 0)} righe totali
            </p>
            {(() => {
              const installTotal = contracts.reduce(
                (sum, c) =>
                  sum +
                  c.lines
                    .filter(
                      (l) =>
                        l.line_type === "altro" && /installazione/i.test(l.description)
                    )
                    .reduce((s, l) => s + l.line_total, 0),
                0
              );
              return installTotal > 0 ? (
                <p className="text-xs text-amber-700 mt-1 flex items-center gap-1">
                  <Wrench className="h-3 w-3" />
                  di cui installazione una tantum: <span className="font-semibold">{formatCurrency(installTotal)}</span>
                </p>
              ) : null;
            })()}
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">Totale imponibile</p>
            <p className="text-2xl font-bold">{formatCurrency(getGrandTotal())}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleConfirm} disabled={isConfirming}>
            {isConfirming ? (
              "Generazione..."
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Conferma e Genera
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
