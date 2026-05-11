import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Receipt, Calendar, Euro, FileText, ExternalLink, AlertCircle, FileCheck, Printer, Building2, Info } from "lucide-react";
import { format, differenceInMonths, addMonths, startOfMonth, isBefore, isAfter, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Contract } from "@/hooks/useContracts";
import { useBillingSchedules } from "@/hooks/useBillingSchedules";
import { useMeterReadingsByMachine, useUnbilledReadings } from "@/hooks/useMeterReadings";
import { useCopyBillingRows } from "@/hooks/useCopyBillingRows";
import { useFeeBillingRows } from "@/hooks/useFeeBillingRows";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ContractBillingTabProps {
  contract: Contract;
}

const frequencyMonths: Record<string, number> = {
  mensile: 1,
  trimestrale: 3,
  semestrale: 6,
  annuale: 12,
  biennale: 24,
  quinquennale: 60,
};

const frequencyLabels: Record<string, string> = {
  mensile: "Mensile",
  trimestrale: "Trimestrale",
  semestrale: "Semestrale",
  annuale: "Annuale",
  biennale: "Biennale",
  quinquennale: "Quinquennale",
};

interface PendingInvoice {
  id: string;
  type: 'fee_only' | 'fee_and_copies' | 'copies_only';
  periodFrom: string;
  periodTo: string;
  feeAmount: number;
  copiesAmount: number;
  totalAmount: number;
  copyPeriodFrom?: string;
  copyPeriodTo?: string;
  feeRowId?: string;
  copyRowIds?: string[];
}

export function ContractBillingTab({ contract }: ContractBillingTabProps) {
  const navigate = useNavigate();
  const { data: billingSchedules = [], isLoading: schedulesLoading } = useBillingSchedules();
  const { data: readings = [] } = useMeterReadingsByMachine(contract.machine_id);
  const { feeBillingRows, isLoading: feeLoading } = useFeeBillingRows(contract.id);
  const { copyBillingRows, isLoading: copyLoading } = useCopyBillingRows(contract.id);
  
  const isFinancedContract = contract.contract_type === 'noleggio_finanziato';
  
  const unbilledReadings = readings.filter(r => !r.billed && (r.excess_cost || 0) > 0);

  // Calculate billing periods
  const startDate = new Date(contract.start_date);
  const endDate = new Date(contract.end_date);
  const now = new Date();
  
  const feeFrequency = frequencyMonths[contract.fee_billing_frequency] || 1;
  const totalPeriods = Math.ceil(contract.duration_months / feeFrequency);
  const periodFee = contract.monthly_fee * feeFrequency;

  // Generate billing periods
  const billingPeriods = [];
  let periodStart = startOfMonth(startDate);
  
  for (let i = 0; i < totalPeriods; i++) {
    const periodEnd = addMonths(periodStart, feeFrequency);
    const isPast = periodEnd <= now;
    const isCurrent = periodStart <= now && periodEnd > now;
    
    billingPeriods.push({
      period: i + 1,
      start: periodStart,
      end: periodEnd,
      amount: periodFee,
      status: isPast ? "fatturato" : isCurrent ? "corrente" : "futuro",
    });
    
    periodStart = periodEnd;
    if (periodStart >= endDate) break;
  }

  // Generate pending invoices based on to_process rows
  const pendingInvoices: PendingInvoice[] = [];
  
  // Get fee rows that are to_process (exclude bank-billed)
  const toProcessFeeRows = feeBillingRows.filter(r => r.status === 'to_process' && !r.is_bank_billed);
  
  // Get copy rows that are to_process (these are from previous period)
  const toProcessCopyRows = copyBillingRows.filter(r => r.status === 'to_process');
  
  // Group copy rows by period
  const copyRowsByPeriod = toProcessCopyRows.reduce((acc, row) => {
    const key = `${row.period_from}_${row.period_to}`;
    if (!acc[key]) {
      acc[key] = {
        periodFrom: row.period_from,
        periodTo: row.period_to,
        rows: [],
        totalAmount: 0
      };
    }
    acc[key].rows.push(row);
    acc[key].totalAmount += row.total_amount || 0;
    return acc;
  }, {} as Record<string, { periodFrom: string; periodTo: string; rows: typeof toProcessCopyRows; totalAmount: number }>);

  if (isFinancedContract) {
    // NOLEGGIO FINANZIATO: only excess copies invoices (no fee)
    Object.values(copyRowsByPeriod).forEach((copyPeriod, index) => {
      if (copyPeriod.totalAmount > 0) {
        pendingInvoices.push({
          id: `invoice-copies-${index}`,
          type: 'copies_only',
          periodFrom: copyPeriod.periodFrom,
          periodTo: copyPeriod.periodTo,
          feeAmount: 0,
          copiesAmount: copyPeriod.totalAmount,
          totalAmount: copyPeriod.totalAmount,
          copyPeriodFrom: copyPeriod.periodFrom,
          copyPeriodTo: copyPeriod.periodTo,
          copyRowIds: copyPeriod.rows.map(r => r.id),
        });
      }
    });
  } else {
    // NOLEGGIO DIRETTO (and others): fee + copies
    toProcessFeeRows.forEach((feeRow, index) => {
      const feePeriodFrom = parseISO(feeRow.period_from);
      
      const previousCopyPeriods = Object.values(copyRowsByPeriod).filter(cp => {
        const copyPeriodTo = parseISO(cp.periodTo);
        return isBefore(copyPeriodTo, feePeriodFrom) || copyPeriodTo.getTime() === feePeriodFrom.getTime();
      });
      
      const previousCopyPeriod = previousCopyPeriods.length > 0 
        ? previousCopyPeriods.sort((a, b) => 
            parseISO(b.periodTo).getTime() - parseISO(a.periodTo).getTime()
          )[0]
        : null;
      
      if (previousCopyPeriod && previousCopyPeriod.totalAmount > 0) {
        pendingInvoices.push({
          id: `invoice-${index}`,
          type: 'fee_and_copies',
          periodFrom: feeRow.period_from,
          periodTo: feeRow.period_to,
          feeAmount: feeRow.fee_amount,
          copiesAmount: previousCopyPeriod.totalAmount,
          totalAmount: feeRow.fee_amount + previousCopyPeriod.totalAmount,
          copyPeriodFrom: previousCopyPeriod.periodFrom,
          copyPeriodTo: previousCopyPeriod.periodTo,
          feeRowId: feeRow.id,
          copyRowIds: previousCopyPeriod.rows.map(r => r.id),
        });
      } else {
        pendingInvoices.push({
          id: `invoice-${index}`,
          type: 'fee_only',
          periodFrom: feeRow.period_from,
          periodTo: feeRow.period_to,
          feeAmount: feeRow.fee_amount,
          copiesAmount: 0,
          totalAmount: feeRow.fee_amount,
          feeRowId: feeRow.id,
        });
      }
    });
  }

  // Calculate totals (exclude bank-billed from company stats)
  const bankReceivedAmount = (contract as any).bank_received_amount || 0;
  const totalContractValue = isFinancedContract && bankReceivedAmount > 0
    ? bankReceivedAmount
    : contract.monthly_fee * contract.duration_months;
  const billedFees = feeBillingRows
    .filter(r => r.status === 'invoiced' && !r.is_bank_billed)
    .reduce((sum, r) => sum + r.fee_amount, 0);
  const billedCopies = copyBillingRows
    .filter(r => r.status === 'invoiced')
    .reduce((sum, r) => sum + r.total_amount, 0);
  const billedAmount = billedFees + billedCopies;
  
  const pendingFees = toProcessFeeRows.reduce((sum, r) => sum + r.fee_amount, 0);
  const pendingCopies = toProcessCopyRows.reduce((sum, r) => sum + r.total_amount, 0);
  const pendingAmount = pendingFees + pendingCopies;

  const unbilledExcess = unbilledReadings.reduce((sum, r) => sum + (r.excess_cost || 0), 0);

  if (schedulesLoading || feeLoading || copyLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {isFinancedContract && bankReceivedAmount > 0 ? "Importo dalla Banca" : "Valore Contratto"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              € {totalContractValue.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </div>
            {isFinancedContract && bankReceivedAmount > 0 && (
              <p className="text-xs text-muted-foreground mt-1">Ricavo effettivo (una tantum)</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Fatturato</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              € {billedAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Da Elaborare</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              € {pendingAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Extra Copie</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              € {unbilledExcess.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financed contract info banner */}
      {isFinancedContract && (
        <Alert className="bg-blue-50 border-blue-200">
          <Building2 className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-800">
            <strong>Noleggio Finanziato:</strong> Il canone viene fatturato dalla banca. Le fatture da generare includono <strong>solo le copie eccedenti</strong>.
          </AlertDescription>
        </Alert>
      )}

      {/* Pending Invoices to Generate */}
      {pendingInvoices.length > 0 && (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <FileCheck className="h-5 w-5 text-amber-600" />
              <div>
                <CardTitle className="text-lg text-amber-700">Fatture da Generare</CardTitle>
                <CardDescription>
                  {pendingInvoices.length} {pendingInvoices.length === 1 ? 'fattura' : 'fatture'} in attesa di elaborazione
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Periodo Canone</TableHead>
                  <TableHead>Periodo Copie</TableHead>
                  <TableHead className="text-right">Canone + IVA</TableHead>
                  <TableHead className="text-right">Copie</TableHead>
                  <TableHead className="text-right">Totale</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvoices.slice(0, 5).map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      {invoice.type === 'copies_only' ? (
                        <Badge variant="outline" className="bg-green-500/10 text-green-700">
                          <Printer className="h-3 w-3 mr-1" />
                          Solo Copie
                        </Badge>
                      ) : invoice.type === 'fee_only' ? (
                        <Badge variant="outline" className="bg-blue-500/10 text-blue-700">
                          <Euro className="h-3 w-3 mr-1" />
                          Solo Canone
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-purple-500/10 text-purple-700">
                          <Printer className="h-3 w-3 mr-1" />
                          Canone + Copie
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {format(parseISO(invoice.periodFrom), "dd/MM/yyyy", { locale: it })} - {format(parseISO(invoice.periodTo), "dd/MM/yyyy", { locale: it })}
                    </TableCell>
                    <TableCell>
                      {invoice.copyPeriodFrom && invoice.copyPeriodTo ? (
                        <span className="text-muted-foreground">
                          {format(parseISO(invoice.copyPeriodFrom), "dd/MM/yyyy", { locale: it })} - {format(parseISO(invoice.copyPeriodTo), "dd/MM/yyyy", { locale: it })}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      € {invoice.feeAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-right">
                      {invoice.copiesAmount > 0 ? (
                        <span className="font-medium">€ {invoice.copiesAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      € {invoice.totalAmount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm">
                        <FileText className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {pendingInvoices.length > 5 && (
              <p className="text-sm text-muted-foreground text-center mt-4">
                + altre {pendingInvoices.length - 5} fatture da generare
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Unbilled Excess Alert */}
      {unbilledReadings.length > 0 && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-primary" />
              <div className="flex-1">
                <p className="font-medium text-primary">
                  {unbilledReadings.length} letture con eccedenze da fatturare
                </p>
                <p className="text-sm text-muted-foreground">
                  Totale: € {unbilledExcess.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate("/fatturazione")}>
                Vai a Fatturazione
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Billing Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Configurazione Fatturazione</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Canone</p>
              <p className="text-lg font-bold">
                € {contract.monthly_fee.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                <span className="text-sm font-normal text-muted-foreground"> / mese</span>
              </p>
              <p className="text-sm text-muted-foreground">
                Frequenza: {frequencyLabels[contract.fee_billing_frequency] || "Mensile"}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Giorno Fatturazione</p>
              <p className="text-lg font-bold">{contract.billing_day}° del mese</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ultima Fatturazione</p>
              <p className="text-lg font-bold">
                {contract.last_billing_date 
                  ? format(new Date(contract.last_billing_date), "dd MMMM yyyy", { locale: it })
                  : "Mai"
                }
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing Periods */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Periodi di Fatturazione</CardTitle>
          <Button variant="outline" size="sm" onClick={() => navigate("/fatturazione")}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Gestione Fatture
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Periodo</TableHead>
                <TableHead>Dal</TableHead>
                <TableHead>Al</TableHead>
                <TableHead className="text-right">Importo</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {billingPeriods.slice(0, 12).map((period) => (
                <TableRow key={period.period}>
                  <TableCell className="font-medium">Periodo {period.period}</TableCell>
                  <TableCell>
                    {format(period.start, "dd/MM/yyyy", { locale: it })}
                  </TableCell>
                  <TableCell>
                    {format(period.end, "dd/MM/yyyy", { locale: it })}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    € {period.amount.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell>
                    {period.status === "fatturato" && (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600">
                        Fatturato
                      </Badge>
                    )}
                    {period.status === "corrente" && (
                      <Badge variant="outline" className="bg-blue-500/10 text-blue-600">
                        Corrente
                      </Badge>
                    )}
                    {period.status === "futuro" && (
                      <Badge variant="outline" className="text-muted-foreground">
                        Futuro
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          
          {billingPeriods.length > 12 && (
            <p className="text-sm text-muted-foreground text-center mt-4">
              + altri {billingPeriods.length - 12} periodi
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
