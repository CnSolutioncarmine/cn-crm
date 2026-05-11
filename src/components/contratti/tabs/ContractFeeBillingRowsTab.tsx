import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FileText, Plus, Pencil, Trash2, Wand2, Building2, Info, RefreshCw, Loader2, AlertTriangle, FastForward } from "lucide-react";
import { useFeeBillingRows, FeeBillingRow } from "@/hooks/useFeeBillingRows";
import { useGenerateFeeBillingRows, useRegenerateFeeBillingRows } from "@/hooks/useCopyBillingRows";
import { Contract } from "@/hooks/useContracts";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { isProRataPeriod } from "@/utils/proRataCalculations";
import { Checkbox } from "@/components/ui/checkbox";

interface ContractFeeBillingRowsTabProps {
  contract: Contract;
}

const formatCurrency = (value: number) => {
  return `€ ${value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (date: string | null) => {
  if (!date) return '-';
  return format(new Date(date), 'dd/MM/yyyy', { locale: it });
};

const getStatusBadge = (status: string, bankBilledName?: string | null) => {
  // For financed contracts, show bank-billed status
  if (bankBilledName) {
    return (
      <Badge className="bg-blue-600 flex items-center gap-1">
        <Building2 className="h-3 w-3" />
        Fatturato da {bankBilledName}
      </Badge>
    );
  }
  
  switch (status) {
    case 'to_process':
      return <Badge className="bg-amber-500">Da elaborare</Badge>;
    case 'invoiced':
      return <Badge className="bg-emerald-500">Fatturato</Badge>;
    case 'cancelled':
      return <Badge variant="destructive">Annullato</Badge>;
    case 'draft':
      return <Badge variant="secondary">Bozza</Badge>;
    default:
      return <Badge variant="secondary">Bozza</Badge>;
  }
};

export function ContractFeeBillingRowsTab({ contract }: ContractFeeBillingRowsTabProps) {
  const { 
    feeBillingRows, 
    isLoading, 
    totals,
    createFeeBillingRow,
    updateFeeBillingRow,
    deleteFeeBillingRow,
    isCreating,
    isUpdating,
    isDeleting,
  } = useFeeBillingRows(contract.id);
  
  const generateMutation = useGenerateFeeBillingRows();
  const regenerateMutation = useRegenerateFeeBillingRows();

  // Check if this is a financed contract
  const isFinancedContract = contract.contract_type === 'noleggio_finanziato';

  // Fetch financing bank name if financed contract
  const { data: financingBankName } = useQuery({
    queryKey: ['financing-bank-name', contract.machine_id],
    queryFn: async () => {
      if (!contract.machine_id) return null;
      
      // Get machine's ownership_bank_id
      const { data: machine } = await supabase
        .from('machines')
        .select('ownership_bank_id')
        .eq('id', contract.machine_id)
        .single();
      
      if (!machine?.ownership_bank_id) return null;
      
      // Get bank name
      const { data: bank } = await (supabase
        .from('financing_banks' as any)
        .select('name')
        .eq('id', machine.ownership_bank_id)
        .single()) as { data: { name: string } | null };
      
      return bank?.name || null;
    },
    enabled: isFinancedContract && !!contract.machine_id,
  });

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showRegenerateDialog, setShowRegenerateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showAdvanceDialog, setShowAdvanceDialog] = useState(false);
  const [selectedRow, setSelectedRow] = useState<FeeBillingRow | null>(null);

  // Calculate counts for regenerate dialog
  const draftCount = feeBillingRows.filter(r => r.status === 'draft').length;
  const toProcessCount = feeBillingRows.filter(r => r.status === 'to_process').length;
  const invoicedCount = feeBillingRows.filter(r => r.status === 'invoiced').length;

  // Generate dialog state
  const [generateData, setGenerateData] = useState({
    frequency: contract.fee_billing_frequency || 'mensile',
    monthlyFee: contract.monthly_fee || 0,
    serviceAmount: contract.monthly_fee || 0,
    financialAmount: 0,
  });

  // Edit dialog state
  const [editData, setEditData] = useState<Partial<FeeBillingRow>>({});

  const filteredRows = feeBillingRows.filter(row => {
    if (statusFilter === 'all') return true;
    return row.status === statusFilter;
  });

  const [showGenerateBankDialog, setShowGenerateBankDialog] = useState(false);

  // Advance billing dialog state
  const [advanceData, setAdvanceData] = useState({
    periodFrom: '',
    periodTo: '',
    numberOfPeriods: 1,
    feeAmount: contract.monthly_fee || 0,
    serviceAmount: contract.monthly_fee || 0,
    financialAmount: 0,
    contractualFee: contract.monthly_fee || 0,
    description: 'Canone anticipato',
    status: 'to_process' as 'to_process' | 'draft',
  });

  const handleGenerate = async () => {
    try {
      await generateMutation.mutateAsync({
        contractId: contract.id,
        startDate: contract.start_date,
        endDate: contract.end_date,
        frequency: generateData.frequency,
        monthlyFee: generateData.monthlyFee,
        serviceAmount: generateData.serviceAmount,
        financialAmount: generateData.financialAmount,
      });
      setShowGenerateDialog(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleGenerateBankHistory = async () => {
    try {
      await generateMutation.mutateAsync({
        contractId: contract.id,
        startDate: contract.start_date,
        endDate: contract.end_date,
        frequency: generateData.frequency,
        monthlyFee: generateData.monthlyFee,
        serviceAmount: generateData.serviceAmount,
        financialAmount: generateData.financialAmount,
        isBankBilled: true,
      });
      setShowGenerateBankDialog(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleRegenerate = async () => {
    try {
      await regenerateMutation.mutateAsync({
        contractId: contract.id,
        startDate: contract.start_date,
        endDate: contract.end_date,
        frequency: generateData.frequency,
        monthlyFee: generateData.monthlyFee,
        serviceAmount: generateData.serviceAmount,
        financialAmount: generateData.financialAmount,
      });
      setShowRegenerateDialog(false);
    } catch (error) {
      // Error handled by mutation
    }
  };

  const handleEdit = (row: FeeBillingRow) => {
    setSelectedRow(row);
    setEditData({
      period_from: row.period_from,
      period_to: row.period_to,
      fee_amount: row.fee_amount,
      service_amount: row.service_amount,
      financial_amount: row.financial_amount,
      contractual_fee: row.contractual_fee,
      status: row.status,
      description: row.description,
    });
    setShowEditDialog(true);
  };

  const handleSaveEdit = () => {
    if (!selectedRow) return;
    updateFeeBillingRow({ id: selectedRow.id, ...editData });
    setShowEditDialog(false);
    setSelectedRow(null);
  };

  const handleDelete = (row: FeeBillingRow) => {
    setSelectedRow(row);
    setShowDeleteDialog(true);
  };

  const confirmDelete = () => {
    if (!selectedRow) return;
    deleteFeeBillingRow(selectedRow.id);
    setShowDeleteDialog(false);
    setSelectedRow(null);
  };

  const handleOpenAdvanceDialog = () => {
    // Find the last existing period to suggest the next one
    const sortedRows = [...feeBillingRows].sort((a, b) => 
      new Date(b.period_to).getTime() - new Date(a.period_to).getTime()
    );
    const lastPeriodEnd = sortedRows.length > 0 ? sortedRows[0].period_to : contract.start_date;
    const nextStart = new Date(lastPeriodEnd);
    nextStart.setDate(nextStart.getDate() + 1);
    const nextStartStr = nextStart.toISOString().split('T')[0];
    
    // Default period_to = end of next month from period_from
    const nextEnd = new Date(nextStart);
    nextEnd.setMonth(nextEnd.getMonth() + 1);
    nextEnd.setDate(0); // last day of current month
    const nextEndStr = nextEnd.toISOString().split('T')[0];

    setAdvanceData({
      periodFrom: nextStartStr,
      periodTo: nextEndStr,
      numberOfPeriods: 1,
      feeAmount: contract.monthly_fee || 0,
      serviceAmount: contract.monthly_fee || 0,
      financialAmount: 0,
      contractualFee: contract.monthly_fee || 0,
      description: 'Canone anticipato',
      status: 'to_process',
    });
    setShowAdvanceDialog(true);
  };

  const handleCreateAdvanceRows = () => {
    const startDate = new Date(advanceData.periodFrom);
    const endDate = new Date(advanceData.periodTo);
    
    // Calculate period length in months
    const periodMonths = (endDate.getFullYear() - startDate.getFullYear()) * 12 + 
                         (endDate.getMonth() - startDate.getMonth()) + 1;

    for (let i = 0; i < advanceData.numberOfPeriods; i++) {
      const pStart = new Date(startDate);
      pStart.setMonth(pStart.getMonth() + (periodMonths * i));
      
      const pEnd = new Date(endDate);
      pEnd.setMonth(pEnd.getMonth() + (periodMonths * i));
      // Adjust to last day of month
      const lastDay = new Date(pEnd.getFullYear(), pEnd.getMonth() + 1, 0).getDate();
      pEnd.setDate(Math.min(pEnd.getDate(), lastDay));

      createFeeBillingRow({
        contract_id: contract.id,
        company_id: null,
        period_from: pStart.toISOString().split('T')[0],
        period_to: pEnd.toISOString().split('T')[0],
        issue_date: null,
        fee_amount: advanceData.feeAmount,
        service_amount: advanceData.serviceAmount,
        financial_amount: advanceData.financialAmount,
        contractual_fee: advanceData.contractualFee,
        status: advanceData.status,
        description: advanceData.description,
        notes: `Fatturazione anticipata - Periodo ${i + 1}/${advanceData.numberOfPeriods}`,
        doc_type: null,
        invoice_number: null,
        invoice_series: null,
        invoice_date: null,
        counterpart_code: null,
        is_bank_billed: false,
      });
    }
    setShowAdvanceDialog(false);
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Header with actions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-4">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Righe Fatturazione Canoni
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Stato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti</SelectItem>
                <SelectItem value="to_process">Da elaborare</SelectItem>
                <SelectItem value="draft">Bozza</SelectItem>
                <SelectItem value="invoiced">Fatturato</SelectItem>
                <SelectItem value="cancelled">Annullato</SelectItem>
              </SelectContent>
            </Select>
            {isFinancedContract ? (
              <>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setGenerateData({
                      frequency: contract.fee_billing_frequency || 'mensile',
                      monthlyFee: contract.monthly_fee || 0,
                      serviceAmount: contract.monthly_fee || 0,
                      financialAmount: 0,
                    });
                    setShowGenerateBankDialog(true);
                  }}
                  disabled={generateMutation.isPending}
                >
                  {generateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Building2 className="h-4 w-4 mr-2" />
                  )}
                  Genera Storico Banca
                </Button>
              </>
            ) : (
              <>
                <Button 
                  variant="outline"
                  onClick={() => {
                    setGenerateData({
                      frequency: contract.fee_billing_frequency || 'mensile',
                      monthlyFee: contract.monthly_fee || 0,
                      serviceAmount: contract.monthly_fee || 0,
                      financialAmount: 0,
                    });
                    setShowRegenerateDialog(true);
                  }}
                  disabled={regenerateMutation.isPending}
                >
                  {regenerateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Rigenera Pro-Rata
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setGenerateData({
                      frequency: contract.fee_billing_frequency || 'mensile',
                      monthlyFee: contract.monthly_fee || 0,
                      serviceAmount: contract.monthly_fee || 0,
                      financialAmount: 0,
                    });
                    setShowGenerateDialog(true);
                  }}
                >
                  <Wand2 className="h-4 w-4 mr-2" />
                  Genera Canoni
                </Button>
                <Button onClick={handleOpenAdvanceDialog} disabled={isCreating}>
                  <FastForward className="h-4 w-4 mr-2" />
                  Fattura Anticipata
                </Button>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {/* Info banner for financed contracts */}
          {isFinancedContract && financingBankName && (
            <Alert className="mb-4 bg-blue-50 border-blue-200">
              <Building2 className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                Questo contratto è un <strong>Noleggio Finanziato</strong>. I canoni vengono fatturati direttamente dalla banca <strong>{financingBankName}</strong>.
              </AlertDescription>
            </Alert>
          )}
          
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Periodo Dal</TableHead>
                  <TableHead>Periodo Al</TableHead>
                  <TableHead>Emissione</TableHead>
                  <TableHead className="text-right">Finanziario</TableHead>
                  <TableHead className="text-right">Servizi</TableHead>
                  <TableHead className="text-right">Canone + IVA</TableHead>
                  <TableHead className="text-right">Can. Contr.</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Descrizione</TableHead>
                  <TableHead>Nr Fatt.</TableHead>
                  <TableHead>Data Fatt.</TableHead>
                  {!isFinancedContract && <TableHead className="w-[80px]"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isFinancedContract ? 12 : 13} className="text-center text-muted-foreground py-8">
                      {isFinancedContract 
                        ? "Nessun canone registrato. I canoni vengono gestiti dalla banca finanziatrice."
                        : "Nessuna riga di fatturazione canone. Usa \"Genera Canoni\" per creare automaticamente i periodi."}
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {filteredRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDate(row.period_from)}</TableCell>
                        <TableCell>{formatDate(row.period_to)}</TableCell>
                      <TableCell>{formatDate(row.issue_date)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.financial_amount)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.service_amount)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.fee_amount)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.contractual_fee)}</TableCell>
                        <TableCell>
                          {isProRataPeriod(row.notes) ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 cursor-help">
                                    Pro-rata
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p className="text-xs">{row.notes}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge(row.status, row.is_bank_billed ? (financingBankName || 'Banca') : null)}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{row.description || '-'}</TableCell>
                        <TableCell>{row.invoice_number || '-'}</TableCell>
                        <TableCell>{formatDate(row.invoice_date)}</TableCell>
                        {!isFinancedContract && (
                          <TableCell>
                            <div className="flex gap-1">
                              <Button variant="ghost" size="icon" onClick={() => handleEdit(row)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(row)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                    {/* Totals row */}
                    <TableRow className="bg-muted/30 font-semibold">
                      <TableCell colSpan={3} className="text-right">Totali:</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totals.financial)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totals.service)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totals.fee)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(totals.contractual)}</TableCell>
                      <TableCell></TableCell>
                      <TableCell colSpan={5}></TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Generate Dialog */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Genera Righe Canoni</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Frequenza Fatturazione</Label>
              <Select 
                value={generateData.frequency} 
                onValueChange={(v) => setGenerateData(prev => ({ ...prev, frequency: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensile">Mensile</SelectItem>
                  <SelectItem value="bimestrale">Bimestrale</SelectItem>
                  <SelectItem value="trimestrale">Trimestrale</SelectItem>
                  <SelectItem value="semestrale">Semestrale</SelectItem>
                  <SelectItem value="annuale">Annuale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Canone Mensile (€ + IVA)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.monthlyFee}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    monthlyFee: parseFloat(e.target.value) || 0,
                    serviceAmount: parseFloat(e.target.value) || 0,
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Servizi (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.serviceAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    serviceAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Finanziario (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.financialAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    financialAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="bg-muted/50 p-3 rounded text-sm">
              <p>Periodo contratto: {formatDate(contract.start_date)} - {formatDate(contract.end_date)}</p>
              <p className="text-muted-foreground mt-1">
                Verranno generate righe con frequenza {generateData.frequency} per l'intera durata del contratto.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerateDialog(false)}>
              Annulla
            </Button>
            <Button onClick={handleGenerate} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generazione...' : 'Genera'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Regenerate Pro-Rata Dialog */}
      <Dialog open={showRegenerateDialog} onOpenChange={setShowRegenerateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Rigenera Righe con Pro-Rata
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Alert className="bg-amber-50 border-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertDescription className="text-amber-800">
                Questa operazione eliminerà tutte le righe non fatturate e le rigenererà con il calcolo pro-rata preciso.
              </AlertDescription>
            </Alert>
            
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <p className="font-medium">Riepilogo righe:</p>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{draftCount}</Badge>
                  <span className="text-muted-foreground">Bozza</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-amber-500">{toProcessCount}</Badge>
                  <span className="text-muted-foreground">Da elaborare</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-500">{invoicedCount}</Badge>
                  <span className="text-muted-foreground">Fatturate (protette)</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Verranno eliminate <strong>{draftCount + toProcessCount}</strong> righe e rigenerate con calcolo pro-rata.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Frequenza Fatturazione</Label>
              <Select 
                value={generateData.frequency} 
                onValueChange={(v) => setGenerateData(prev => ({ ...prev, frequency: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensile">Mensile</SelectItem>
                  <SelectItem value="bimestrale">Bimestrale</SelectItem>
                  <SelectItem value="trimestrale">Trimestrale</SelectItem>
                  <SelectItem value="semestrale">Semestrale</SelectItem>
                  <SelectItem value="annuale">Annuale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Canone Mensile (€ + IVA)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.monthlyFee}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    monthlyFee: parseFloat(e.target.value) || 0,
                    serviceAmount: parseFloat(e.target.value) || 0,
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Servizi (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.serviceAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    serviceAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Finanziario (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.financialAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    financialAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="bg-muted/50 p-3 rounded text-sm">
              <p>Periodo contratto: {formatDate(contract.start_date)} - {formatDate(contract.end_date)}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRegenerateDialog(false)}>
              Annulla
            </Button>
            <Button 
              onClick={handleRegenerate} 
              disabled={regenerateMutation.isPending}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {regenerateMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Rigenerazione...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Rigenera con Pro-Rata
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifica Canone</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Periodo Dal</Label>
                <Input 
                  type="date"
                  value={editData.period_from || ''}
                  onChange={(e) => setEditData(prev => ({ ...prev, period_from: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Periodo Al</Label>
                <Input 
                  type="date"
                  value={editData.period_to || ''}
                  onChange={(e) => setEditData(prev => ({ ...prev, period_to: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Canone (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={editData.fee_amount || 0}
                  onChange={(e) => setEditData(prev => ({ 
                    ...prev, 
                    fee_amount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Canone Contrattuale (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={editData.contractual_fee || 0}
                  onChange={(e) => setEditData(prev => ({ 
                    ...prev, 
                    contractual_fee: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Servizi (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={editData.service_amount || 0}
                  onChange={(e) => setEditData(prev => ({ 
                    ...prev, 
                    service_amount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Finanziario (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={editData.financial_amount || 0}
                  onChange={(e) => setEditData(prev => ({ 
                    ...prev, 
                    financial_amount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Stato</Label>
              <Select 
                value={editData.status || 'draft'} 
                onValueChange={(v) => setEditData(prev => ({ ...prev, status: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Bozza</SelectItem>
                  <SelectItem value="invoiced">Fatturato</SelectItem>
                  <SelectItem value="cancelled">Annullato</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input 
                value={editData.description || ''}
                onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              Annulla
            </Button>
            <Button onClick={handleSaveEdit} disabled={isUpdating}>
              {isUpdating ? 'Salvataggio...' : 'Salva'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa riga?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Advance Billing Dialog */}
      <Dialog open={showAdvanceDialog} onOpenChange={setShowAdvanceDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FastForward className="h-5 w-5" />
              Fatturazione Anticipata Canoni
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                Crea manualmente righe di fatturazione per periodi futuri. Le righe verranno create con stato <strong>"Da elaborare"</strong> e saranno disponibili per la generazione fatture.
              </AlertDescription>
            </Alert>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Periodo Dal</Label>
                <Input 
                  type="date"
                  value={advanceData.periodFrom}
                  onChange={(e) => setAdvanceData(prev => ({ ...prev, periodFrom: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Periodo Al</Label>
                <Input 
                  type="date"
                  value={advanceData.periodTo}
                  onChange={(e) => setAdvanceData(prev => ({ ...prev, periodTo: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Numero di Periodi da Creare</Label>
              <Input 
                type="number"
                min={1}
                max={24}
                value={advanceData.numberOfPeriods}
                onChange={(e) => setAdvanceData(prev => ({ ...prev, numberOfPeriods: Math.max(1, Math.min(24, parseInt(e.target.value) || 1)) }))}
              />
              <p className="text-xs text-muted-foreground">
                Verranno create {advanceData.numberOfPeriods} righe consecutive a partire dal periodo indicato.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Canone (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={advanceData.feeAmount}
                  onChange={(e) => setAdvanceData(prev => ({ 
                    ...prev, 
                    feeAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Canone Contrattuale (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={advanceData.contractualFee}
                  onChange={(e) => setAdvanceData(prev => ({ 
                    ...prev, 
                    contractualFee: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Servizi (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={advanceData.serviceAmount}
                  onChange={(e) => setAdvanceData(prev => ({ 
                    ...prev, 
                    serviceAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Finanziario (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={advanceData.financialAmount}
                  onChange={(e) => setAdvanceData(prev => ({ 
                    ...prev, 
                    financialAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Input 
                value={advanceData.description}
                onChange={(e) => setAdvanceData(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Stato</Label>
              <Select 
                value={advanceData.status} 
                onValueChange={(v) => setAdvanceData(prev => ({ ...prev, status: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="to_process">Da elaborare</SelectItem>
                  <SelectItem value="draft">Bozza</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Preview */}
            <div className="bg-muted/50 p-3 rounded text-sm space-y-1">
              <p className="font-medium">Riepilogo:</p>
              <p>{advanceData.numberOfPeriods} {advanceData.numberOfPeriods === 1 ? 'riga' : 'righe'} × {formatCurrency(advanceData.feeAmount)} = <strong>{formatCurrency(advanceData.feeAmount * advanceData.numberOfPeriods)}</strong></p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdvanceDialog(false)}>
              Annulla
            </Button>
            <Button onClick={handleCreateAdvanceRows} disabled={isCreating || !advanceData.periodFrom || !advanceData.periodTo}>
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Creazione...
                </>
              ) : (
                <>
                  <FastForward className="h-4 w-4 mr-2" />
                  Crea {advanceData.numberOfPeriods} {advanceData.numberOfPeriods === 1 ? 'Riga' : 'Righe'}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generate Bank History Dialog */}
      <Dialog open={showGenerateBankDialog} onOpenChange={setShowGenerateBankDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Genera Storico Banca
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Alert className="bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800">
                Le righe generate saranno marcate come <strong>"Fatturato dalla banca"</strong> e serviranno come storico di tracciamento. Non verranno incluse nelle fatture da generare.
              </AlertDescription>
            </Alert>
            <div className="space-y-2">
              <Label>Frequenza Fatturazione</Label>
              <Select 
                value={generateData.frequency} 
                onValueChange={(v) => setGenerateData(prev => ({ ...prev, frequency: v as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mensile">Mensile</SelectItem>
                  <SelectItem value="bimestrale">Bimestrale</SelectItem>
                  <SelectItem value="trimestrale">Trimestrale</SelectItem>
                  <SelectItem value="semestrale">Semestrale</SelectItem>
                  <SelectItem value="annuale">Annuale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Canone Mensile (€ + IVA)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.monthlyFee}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    monthlyFee: parseFloat(e.target.value) || 0,
                    serviceAmount: parseFloat(e.target.value) || 0,
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Servizi (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.serviceAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    serviceAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Finanziario (€)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  value={generateData.financialAmount}
                  onChange={(e) => setGenerateData(prev => ({ 
                    ...prev, 
                    financialAmount: parseFloat(e.target.value) || 0 
                  }))}
                />
              </div>
            </div>
            <div className="bg-muted/50 p-3 rounded text-sm">
              <p>Periodo contratto: {formatDate(contract.start_date)} - {formatDate(contract.end_date)}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGenerateBankDialog(false)}>
              Annulla
            </Button>
            <Button onClick={handleGenerateBankHistory} disabled={generateMutation.isPending}>
              {generateMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generazione...
                </>
              ) : (
                <>
                  <Building2 className="h-4 w-4 mr-2" />
                  Genera Storico
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
