import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, FileText, CheckCircle, Eye, Loader2 } from "lucide-react";
import { format, addDays, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { usePendingBilling, useCreateInvoice, useCreateInvoiceLine, LineType } from "@/hooks/useInvoices";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { InvoicePreviewDialog } from "./InvoicePreviewDialog";

interface GenerateInvoicesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedContractId?: string;
}

export function GenerateInvoicesDialog({
  open,
  onOpenChange,
  preselectedContractId,
}: GenerateInvoicesDialogProps) {
  const [selectedContracts, setSelectedContracts] = useState<string[]>([]);
  const [includeCanone, setIncludeCanone] = useState(true);
  const [includeCopie, setIncludeCopie] = useState(true);
  const [invoiceDate, setInvoiceDate] = useState(new Date());
  const [periodStart, setPeriodStart] = useState(startOfMonth(subMonths(new Date(), 1)));
  const [periodEnd, setPeriodEnd] = useState(endOfMonth(subMonths(new Date(), 1)));
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedCount, setGeneratedCount] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  // Fetch pending billing with period filter
  const { data: rawPendingBilling = [] } = usePendingBilling(
    format(periodStart, "yyyy-MM-dd"),
    format(periodEnd, "yyyy-MM-dd")
  );
  const createInvoice = useCreateInvoice();
  const createInvoiceLine = useCreateInvoiceLine();

  // Filter out contracts that would produce zero-amount invoices
  const pendingBilling = useMemo(() => {
    return rawPendingBilling.filter((contract: any) => {
      const isFinanziato = contract.isFinanced;
      const installationAmount = includeCanone && contract.installationPending ? (contract.installationCost || 0) : 0;
      const total =
        (includeCanone && !isFinanziato ? contract.feeAmount || 0 : 0) +
        (includeCopie ? contract.totalExcessCost || 0 : 0) +
        installationAmount;
      return total > 0;
    });
  }, [rawPendingBilling, includeCanone, includeCopie]);

  // Pre-select contract when opened from contract detail
  // Use a stable string of IDs to avoid infinite loop on memoized array reference.
  const pendingBillingIds = useMemo(
    () => pendingBilling.map((c: any) => c.id).join(","),
    [pendingBilling]
  );
  useEffect(() => {
    if (open && preselectedContractId && pendingBillingIds) {
      const ids = pendingBillingIds.split(",");
      if (ids.includes(preselectedContractId)) {
        setSelectedContracts((prev) =>
          prev.includes(preselectedContractId) ? prev : [preselectedContractId]
        );
      }
    }
    if (!open) {
      setSelectedContracts((prev) => (prev.length === 0 ? prev : []));
    }
  }, [open, preselectedContractId, pendingBillingIds]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("it-IT").format(num);
  };

  const toggleContract = (contractId: string) => {
    setSelectedContracts((prev) =>
      prev.includes(contractId)
        ? prev.filter((id) => id !== contractId)
        : [...prev, contractId]
    );
  };

  const selectAll = () => {
    setSelectedContracts(pendingBilling.map((c: any) => c.id));
  };

  const deselectAll = () => {
    setSelectedContracts([]);
  };

  // Calculate total for selected contracts
  const selectedTotal = pendingBilling
    .filter((c: any) => selectedContracts.includes(c.id))
    .reduce((sum: number, c: any) => {
      let total = 0;
      if (includeCanone && !c.isFinanced) total += c.feeAmount || 0;
      if (includeCopie) total += c.totalExcessCost || 0;
      if (includeCanone && c.installationPending) total += c.installationCost || 0;
      return sum + total;
    }, 0);

  // Build preview data for selected contracts
  // Fetch machine details for a counter group
  const fetchMachineDetailsForGroup = async (counterGroupId: string, periodFrom: string, periodTo: string, counterType: string) => {
    try {
      // Get machines in the counter group
      const { data: groupMachines } = await supabase
        .from("counter_group_machines")
        .select(`
          contract_machine_id,
          contract_machines:contract_machine_id(
            id,
            machine:machine_id(id, serial_number, brand, model)
          )
        `)
        .eq("counter_group_id", counterGroupId);

      if (!groupMachines || groupMachines.length === 0) return [];

      const details: { serialNumber: string; brand: string; model: string; copiesProduced: number; startReading: number | null; endReading: number | null }[] = [];

      for (const gm of groupMachines) {
        const cm = gm.contract_machines as any;
        const machine = cm?.machine;
        if (!machine) continue;

        // Get meter readings for this machine in the period
        const { data: readings } = await supabase
          .from("meter_readings")
          .select("counter_bw, counter_color, reading_date")
          .eq("machine_id", machine.id)
          .gte("reading_date", periodFrom)
          .lte("reading_date", periodTo)
          .order("reading_date", { ascending: true });

        // Get previous reading before period for startReading fallback
        const { data: prevReadings } = await supabase
          .from("meter_readings")
          .select("counter_bw, counter_color")
          .eq("machine_id", machine.id)
          .lt("reading_date", periodFrom)
          .order("reading_date", { ascending: false })
          .limit(1);

        const counterField = counterType === "bw" ? "counter_bw" : "counter_color";

        let startReading: number | null = null;
        let endReading: number | null = null;
        let copiesProduced = 0;

        if (readings && readings.length >= 1) {
          const firstInPeriod = readings[0];
          const lastInPeriod = readings[readings.length - 1];
          endReading = counterType === "bw" ? lastInPeriod.counter_bw : (lastInPeriod.counter_color || 0);

          if (prevReadings && prevReadings.length > 0) {
            startReading = counterType === "bw" ? prevReadings[0].counter_bw : (prevReadings[0].counter_color || 0);
          } else {
            startReading = counterType === "bw" ? firstInPeriod.counter_bw : (firstInPeriod.counter_color || 0);
          }

          if (readings.length >= 2) {
            copiesProduced = counterType === "bw"
              ? (lastInPeriod.counter_bw - firstInPeriod.counter_bw)
              : ((lastInPeriod.counter_color || 0) - (firstInPeriod.counter_color || 0));
          } else if (prevReadings && prevReadings.length > 0) {
            copiesProduced = counterType === "bw"
              ? (firstInPeriod.counter_bw - prevReadings[0].counter_bw)
              : ((firstInPeriod.counter_color || 0) - (prevReadings[0].counter_color || 0));
          }
        }

        details.push({
          serialNumber: machine.serial_number || "N/D",
          brand: machine.brand || "",
          model: machine.model || "",
          copiesProduced: Math.max(0, copiesProduced),
          startReading,
          endReading,
        });
      }

      return details;
    } catch (err) {
      console.error("Error fetching machine details:", err);
      return [];
    }
  };

  const buildPreviewData = async () => {
    const results = await Promise.all(selectedContracts.map(async (contractId) => {
      const contract = pendingBilling.find((c: any) => c.id === contractId);
      if (!contract) return null;

      const lines: { line_type: LineType; description: string; quantity: number; unit_price: number; discount_percent: number; line_total: number; isProRata?: boolean; isEstimated?: boolean; includedCopies?: number; excessCopies?: number; machineDetails?: { serialNumber: string; brand: string; model: string; copiesProduced: number; startReading: number | null; endReading: number | null }[]; copiesSummary?: { totalProduced: number; included: number; excess: number; proRataNote?: string } }[] = [];
      const serialInfo = contract.machine?.serial_number ? ` - Matr. ${contract.machine.serial_number}` : "";

      // Canone line (skip for financed contracts)
      if (includeCanone && contract.feeAmount > 0 && !contract.isFinanced) {
        const feeRow = contract.feeRows?.[0];
        const feePeriodFrom = feeRow ? format(new Date(feeRow.period_from), "dd/MM/yyyy") : format(periodStart, "dd/MM/yyyy");
        const feePeriodTo = feeRow ? format(new Date(feeRow.period_to), "dd/MM/yyyy") : format(periodEnd, "dd/MM/yyyy");
        const isProRata = feeRow?.notes?.toLowerCase().includes("pro-rata") || feeRow?.description?.toLowerCase().includes("pro-rata") || false;
        const proRataLabel = isProRata ? " (pro-rata)" : "";
        const desc = `Canone noleggio ${contract.machine?.brand || ""} ${contract.machine?.model || ""}${serialInfo} - Periodo ${feePeriodFrom} - ${feePeriodTo}${proRataLabel}`;
        lines.push({
          line_type: "canone",
          description: desc.trim(),
          quantity: 1,
          unit_price: contract.feeAmount,
          discount_percent: 0,
          line_total: contract.feeAmount,
          isProRata,
        });
      }

      // Installation one-shot line (only first invoice that includes the canone)
      if (includeCanone && contract.installationPending && (contract.installationCost || 0) > 0) {
        const startDateStr = contract.contractStartDate ? format(new Date(contract.contractStartDate), "dd/MM/yyyy") : "";
        const desc = `Installazione e configurazione iniziale${serialInfo}${startDateStr ? ` - Avvio contratto ${startDateStr}` : ""}`;
        lines.push({
          line_type: "altro",
          description: desc.trim(),
          quantity: 1,
          unit_price: contract.installationCost,
          discount_percent: 0,
          line_total: contract.installationCost,
        });
      }

      // B/N excess copies
      if (includeCopie && (contract.excessBw > 0 || contract.copyRows?.some((r: any) => r.counter_type === "bw"))) {
        const copyRow = contract.copyRows?.find((r: any) => r.counter_type === "bw");
        const isProRata = copyRow?.notes?.toLowerCase().includes("pro-rata") || copyRow?.description?.toLowerCase().includes("pro-rata") || false;
        const isEstimated = copyRow?.is_estimated || false;
        const proRataLabel = isProRata ? " (pro-rata)" : "";

        // Fetch machine details if counter_group_id exists
        let machineDetails: { serialNumber: string; brand: string; model: string; copiesProduced: number; startReading: number | null; endReading: number | null }[] = [];
        if (copyRow?.counter_group_id) {
          machineDetails = await fetchMachineDetailsForGroup(
            copyRow.counter_group_id,
            copyRow.period_from,
            copyRow.period_to,
            "bw"
          );
        }

        const copyPeriodFrom = copyRow?.period_from ? format(new Date(copyRow.period_from), "dd/MM/yyyy") : format(periodStart, "dd/MM/yyyy");
        const copyPeriodTo = copyRow?.period_to ? format(new Date(copyRow.period_to), "dd/MM/yyyy") : format(periodEnd, "dd/MM/yyyy");
        const desc = `Copie B/N eccedenti${serialInfo} - Periodo ${copyPeriodFrom} - ${copyPeriodTo}${proRataLabel}`;
        lines.push({
          line_type: "copie_bw",
          description: desc,
          quantity: contract.excessBw,
          unit_price: contract.extra_copy_cost_bw || 0,
          discount_percent: 0,
          line_total: contract.excessCostBw,
          isProRata,
          isEstimated,
          machineDetails: machineDetails.length > 0 ? machineDetails : undefined,
          copiesSummary: {
            totalProduced: contract.totalDeltaBw || 0,
            included: contract.thresholdBw || 0,
            excess: contract.excessBw || 0,
            proRataNote: isProRata && copyRow?.notes ? copyRow.notes : undefined,
          },
          includedCopies: contract.thresholdBw || 0,
          excessCopies: contract.excessBw || 0,
        });
      }

      // Color excess copies
      if (includeCopie && (contract.excessColor > 0 || contract.copyRows?.some((r: any) => r.counter_type === "color"))) {
        const copyRow = contract.copyRows?.find((r: any) => r.counter_type === "color");
        const isProRata = copyRow?.notes?.toLowerCase().includes("pro-rata") || copyRow?.description?.toLowerCase().includes("pro-rata") || false;
        const isEstimated = copyRow?.is_estimated || false;
        const proRataLabel = isProRata ? " (pro-rata)" : "";

        let machineDetails: { serialNumber: string; brand: string; model: string; copiesProduced: number; startReading: number | null; endReading: number | null }[] = [];
        if (copyRow?.counter_group_id) {
          machineDetails = await fetchMachineDetailsForGroup(
            copyRow.counter_group_id,
            copyRow.period_from,
            copyRow.period_to,
            "color"
          );
        }

        const copyPeriodFrom = copyRow?.period_from ? format(new Date(copyRow.period_from), "dd/MM/yyyy") : format(periodStart, "dd/MM/yyyy");
        const copyPeriodTo = copyRow?.period_to ? format(new Date(copyRow.period_to), "dd/MM/yyyy") : format(periodEnd, "dd/MM/yyyy");
        const desc = `Copie Colore eccedenti${serialInfo} - Periodo ${copyPeriodFrom} - ${copyPeriodTo}${proRataLabel}`;
        lines.push({
          line_type: "copie_color",
          description: desc,
          quantity: contract.excessColor,
          unit_price: contract.extra_copy_cost_color || 0,
          discount_percent: 0,
          line_total: contract.excessCostColor,
          isProRata,
          isEstimated,
          machineDetails: machineDetails.length > 0 ? machineDetails : undefined,
          copiesSummary: {
            totalProduced: contract.totalDeltaColor || 0,
            included: contract.thresholdColor || 0,
            excess: contract.excessColor || 0,
            proRataNote: isProRata && copyRow?.notes ? copyRow.notes : undefined,
          },
          includedCopies: contract.thresholdColor || 0,
          excessCopies: contract.excessColor || 0,
        });
      }

      const lineTotal = lines.reduce((sum, l) => sum + l.line_total, 0);
      if (lines.length === 0) return null;

      const installationIncluded = lines.some((l) => l.description.toLowerCase().startsWith("installazione e configurazione"));

      return {
        contractId: contract.id,
        clientId: contract.client.id,
        clientName: contract.client.company_name,
        contractNumber: contract.contract_number,
        machineModel: contract.machine?.model,
        serialNumber: contract.machine?.serial_number,
        machineId: contract.machine?.id,
        feeRows: contract.feeRows || [],
        copyRows: contract.copyRows || [],
        lines,
        installationIncluded,
      };
    }));
    return results.filter(Boolean);
  };

  const handleOpenPreview = async () => {
    if (selectedContracts.length === 0) {
      toast.error("Seleziona almeno un contratto");
      return;
    }
    setIsLoadingPreview(true);
    try {
      const data = await buildPreviewData();
      setPreviewData(data as any[]);
      setShowPreview(true);
    } catch (err) {
      console.error(err);
      toast.error("Errore nel caricamento dell'anteprima");
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleConfirmGeneration = async (contractsData: any[]) => {
    setIsGenerating(true);
    setGeneratedCount(0);

    try {
      for (const contractData of contractsData) {
        // Create invoice
        const invoice = await createInvoice.mutateAsync({
          client_id: contractData.clientId,
          contract_id: contractData.contractId,
          invoice_date: format(invoiceDate, "yyyy-MM-dd"),
          due_date: format(addDays(invoiceDate, 30), "yyyy-MM-dd"),
          invoice_type: includeCanone && includeCopie ? "misto" : includeCanone ? "canone" : "copie_extra",
          period_start: format(periodStart, "yyyy-MM-dd"),
          period_end: format(periodEnd, "yyyy-MM-dd"),
          vat_rate: 22,
        });

        // Add lines from preview
        for (const line of contractData.lines) {
          const lineMetadata: Record<string, unknown> = {};
          if (line.machineDetails && line.machineDetails.length > 0) {
            lineMetadata.machineDetails = line.machineDetails;
          }
          if (line.copiesSummary) {
            lineMetadata.copiesSummary = line.copiesSummary;
          }

          await createInvoiceLine.mutateAsync({
            invoice_id: invoice.id,
            contract_id: contractData.contractId,
            machine_id: contractData.machineId || null,
            line_type: line.line_type,
            description: line.description,
            quantity: line.quantity,
            unit_price: line.unit_price,
            discount_percent: line.discount_percent,
            included_copies: line.includedCopies || null,
            excess_copies: line.excessCopies || null,
            metadata: Object.keys(lineMetadata).length > 0 ? lineMetadata : null,
          });
        }

        // Mark fee_billing_rows as invoiced
        const feeRowIds = (contractData.feeRows || []).map((r: any) => r.id);
        if (feeRowIds.length > 0) {
          await supabase
            .from("fee_billing_rows")
            .update({ status: "invoiced", invoice_number: invoice.invoice_number, invoice_date: format(invoiceDate, "yyyy-MM-dd"), updated_at: new Date().toISOString() })
            .in("id", feeRowIds);
        }

        // If installation line was included, mark contract installation as invoiced
        if (contractData.installationIncluded) {
          await supabase
            .from("contracts")
            .update({
              installation_invoiced_at: format(invoiceDate, "yyyy-MM-dd"),
              installation_invoice_number: invoice.invoice_number,
            } as any)
            .eq("id", contractData.contractId);
        }

        // Mark copy_billing_rows as invoiced
        const copyRowIds = (contractData.copyRows || []).map((r: any) => r.id);
        if (copyRowIds.length > 0) {
          await supabase
            .from("copy_billing_rows")
            .update({ status: "invoiced", invoice_number: invoice.invoice_number, invoice_date: format(invoiceDate, "yyyy-MM-dd"), updated_at: new Date().toISOString() })
            .in("id", copyRowIds);
        }

        setGeneratedCount((prev) => prev + 1);
      }

      toast.success(`Generate ${contractsData.length} fatture`);
      setShowPreview(false);
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error("Errore nella generazione delle fatture");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Genera Fatture</DialogTitle>
          <DialogDescription>
            Seleziona i contratti per cui generare le fatture automaticamente
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Opzioni */}
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="includeCanone"
                checked={includeCanone}
                onCheckedChange={(checked) => setIncludeCanone(!!checked)}
              />
              <Label htmlFor="includeCanone">Includi Canoni</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="includeCopie"
                checked={includeCopie}
                onCheckedChange={(checked) => setIncludeCopie(!!checked)}
              />
              <Label htmlFor="includeCopie">Includi Copie Extra</Label>
            </div>
          </div>

          {/* Date */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Data Fattura</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(invoiceDate, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={invoiceDate}
                    onSelect={(date) => date && setInvoiceDate(date)}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Periodo Da</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(periodStart, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={periodStart}
                    onSelect={(date) => date && setPeriodStart(date)}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Periodo A</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(periodEnd, "dd/MM/yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={periodEnd}
                    onSelect={(date) => date && setPeriodEnd(date)}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <Separator />

          {/* Selezione contratti */}
          <div className="flex justify-between items-center">
            <Label className="text-base">
              Contratti ({selectedContracts.length}/{pendingBilling.length})
            </Label>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={selectAll}>
                Seleziona tutti
              </Button>
              <Button variant="ghost" size="sm" onClick={deselectAll}>
                Deseleziona
              </Button>
            </div>
          </div>

          <ScrollArea className="h-[300px] border rounded-lg">
            {pendingBilling.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
                <p>Nessun contratto con fatturazioni pendenti</p>
              </div>
            ) : (
              <div className="p-2 space-y-2">
                {pendingBilling.map((contract: any) => {
                  const isSelected = selectedContracts.includes(contract.id);
                  const isFinanziato = contract.isFinanced;
                  const installationAmount = includeCanone && contract.installationPending ? (contract.installationCost || 0) : 0;
                  const total =
                    (includeCanone && !isFinanziato ? contract.feeAmount || 0 : 0) +
                    (includeCopie ? contract.totalExcessCost || 0 : 0) +
                    installationAmount;

                  return (
                    <div
                      key={contract.id}
                      className={cn(
                        "flex items-start justify-between p-3 rounded-lg border cursor-pointer transition-colors",
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted/50"
                      )}
                      onClick={() => toggleContract(contract.id)}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox checked={isSelected} className="mt-1" />
                        <div>
                          <p className="font-medium">{contract.client?.company_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {contract.contract_number} - {contract.machine?.model || "N/D"}
                            {isFinanziato && (
                              <Badge variant="secondary" className="ml-2 text-xs bg-blue-100 text-blue-700 border-blue-200">
                                Finanziato
                              </Badge>
                            )}
                          </p>
                          {contract.totalDeltaBw > 0 || contract.totalDeltaColor > 0 ? (
                            <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                              {contract.totalDeltaBw > 0 && (
                                <p>
                                  B/N: {formatNumber(contract.totalDeltaBw)} copie 
                                  {contract.excessBw > 0 && (
                                    <span className="text-orange-600 ml-1">
                                      ({formatNumber(contract.excessBw)} eccedenti)
                                    </span>
                                  )}
                                </p>
                              )}
                              {contract.totalDeltaColor > 0 && (
                                <p>
                                  Colore: {formatNumber(contract.totalDeltaColor)} copie
                                  {contract.excessColor > 0 && (
                                    <span className="text-orange-600 ml-1">
                                      ({formatNumber(contract.excessColor)} eccedenti)
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{formatCurrency(total)}</p>
                        <div className="flex gap-1 flex-wrap justify-end mt-1">
                          {includeCanone && contract.feeAmount > 0 && !isFinanziato && (
                            <Badge variant="outline" className="text-xs">
                              Canone {formatCurrency(contract.feeAmount)}
                            </Badge>
                          )}
                          {includeCanone && contract.installationPending && (contract.installationCost || 0) > 0 && (
                            <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-300">
                              + Installazione {formatCurrency(contract.installationCost)}
                            </Badge>
                          )}
                          {isFinanziato && (
                            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-600 border-blue-200">
                              Solo eccedenze
                            </Badge>
                          )}
                          {includeCopie && contract.totalExcessCost > 0 && (
                            <Badge variant="outline" className="text-xs bg-orange-50">
                              Eccedenza {formatCurrency(contract.totalExcessCost)}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          {/* Riepilogo */}
          {selectedContracts.length > 0 && (
            <div className="p-4 bg-muted/50 rounded-lg">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-medium">
                    {selectedContracts.length} fatture da generare
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Periodo: {format(periodStart, "dd/MM/yyyy")} - {format(periodEnd, "dd/MM/yyyy")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Totale stimato</p>
                  <p className="text-xl font-bold">{formatCurrency(selectedTotal)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button
            onClick={handleOpenPreview}
            disabled={isGenerating || isLoadingPreview || selectedContracts.length === 0}
          >
            {isLoadingPreview ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Caricamento...
              </>
            ) : isGenerating ? (
              <>Generazione... ({generatedCount}/{selectedContracts.length})</>
            ) : (
              <>
                <Eye className="w-4 h-4 mr-2" />
                Anteprima e Genera
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Preview Dialog */}
      <InvoicePreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        contracts={previewData as any}
        periodStart={periodStart}
        periodEnd={periodEnd}
        onConfirm={handleConfirmGeneration}
      />
    </Dialog>
  );
}
