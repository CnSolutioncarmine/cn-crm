import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Edit, FileText } from "lucide-react";
import { useFreeBillingRows, FreeBillingRow } from "@/hooks/useFreeBillingRows";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ContractFreeBillingRowsTabProps {
  contractId: string;
}

export function ContractFreeBillingRowsTab({ contractId }: ContractFreeBillingRowsTabProps) {
  const { freeBillingRows, isLoading, total, createFreeBillingRow, deleteFreeBillingRow, isCreating } = useFreeBillingRows(contractId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    period_from: '',
    period_to: '',
    issue_date: '',
    total_amount: 0,
    description: '',
    notes: '',
    article_code: '',
    article_description: '',
    unit_of_measure: '',
    counterpart: '',
    vat_code: '',
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const formatDate = (date: string | null) => {
    if (!date) return '-';
    return format(new Date(date), 'dd/MM/yyyy', { locale: it });
  };

  const handleSubmit = () => {
    createFreeBillingRow({
      contract_id: contractId,
      company_id: null,
      period_from: formData.period_from || null,
      period_to: formData.period_to || null,
      issue_date: formData.issue_date || null,
      total_amount: formData.total_amount,
      description: formData.description || null,
      notes: formData.notes || null,
      status: 'draft',
      article_code: formData.article_code || null,
      article_position: null,
      article_description: formData.article_description || null,
      unit_of_measure: formData.unit_of_measure || null,
      counterpart: formData.counterpart || null,
      billing_client_code: null,
      payment_code: null,
      bank_code: null,
      agency_code: null,
      our_bank: null,
      vat_code: formData.vat_code || null,
      doc_type: null,
    });
    setDialogOpen(false);
    setFormData({
      period_from: '',
      period_to: '',
      issue_date: '',
      total_amount: 0,
      description: '',
      notes: '',
      article_code: '',
      article_description: '',
      unit_of_measure: '',
      counterpart: '',
      vat_code: '',
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Righe Fatturazione Libere
        </CardTitle>
        <Button onClick={() => setDialogOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuova Riga
        </Button>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Periodo Dal</TableHead>
                <TableHead>Periodo Al</TableHead>
                <TableHead>Emissione</TableHead>
                <TableHead className="text-right">Totale Riga</TableHead>
                <TableHead>Descrizione</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead>Cod. Articolo</TableHead>
                <TableHead>Desc. Articolo</TableHead>
                <TableHead>UM</TableHead>
                <TableHead>Contropartita</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {freeBillingRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={12} className="text-center text-muted-foreground py-8">
                    Nessuna riga di fatturazione libera
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {freeBillingRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{formatDate(row.period_from)}</TableCell>
                      <TableCell>{formatDate(row.period_to)}</TableCell>
                      <TableCell>{formatDate(row.issue_date)}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(row.total_amount)}</TableCell>
                      <TableCell className="max-w-[150px] truncate">{row.description || '-'}</TableCell>
                      <TableCell className="max-w-[100px] truncate">{row.notes || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={row.status === 'draft' ? 'secondary' : 'default'}>
                          {row.status === 'draft' ? 'Bozza' : row.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono">{row.article_code || '-'}</TableCell>
                      <TableCell>{row.article_description || '-'}</TableCell>
                      <TableCell>{row.unit_of_measure || '-'}</TableCell>
                      <TableCell>{row.counterpart || '-'}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => deleteFreeBillingRow(row.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {/* Total row */}
                  <TableRow className="bg-muted/30 font-semibold">
                    <TableCell colSpan={3} className="text-right">Totale:</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(total)}</TableCell>
                    <TableCell colSpan={8}></TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Nuova Riga Fatturazione Libera</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Periodo Dal</Label>
                <Input
                  type="date"
                  value={formData.period_from}
                  onChange={(e) => setFormData({ ...formData, period_from: e.target.value })}
                />
              </div>
              <div>
                <Label>Periodo Al</Label>
                <Input
                  type="date"
                  value={formData.period_to}
                  onChange={(e) => setFormData({ ...formData, period_to: e.target.value })}
                />
              </div>
              <div>
                <Label>Data Emissione</Label>
                <Input
                  type="date"
                  value={formData.issue_date}
                  onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Totale Riga *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.total_amount}
                  onChange={(e) => setFormData({ ...formData, total_amount: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div className="col-span-2">
                <Label>Descrizione</Label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Descrizione riga"
                />
              </div>
              <div className="col-span-2">
                <Label>Note</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                />
              </div>
              <div>
                <Label>Codice Articolo</Label>
                <Input
                  value={formData.article_code}
                  onChange={(e) => setFormData({ ...formData, article_code: e.target.value })}
                />
              </div>
              <div>
                <Label>Descrizione Articolo</Label>
                <Input
                  value={formData.article_description}
                  onChange={(e) => setFormData({ ...formData, article_description: e.target.value })}
                />
              </div>
              <div>
                <Label>Unità Misura</Label>
                <Input
                  value={formData.unit_of_measure}
                  onChange={(e) => setFormData({ ...formData, unit_of_measure: e.target.value })}
                />
              </div>
              <div>
                <Label>Contropartita</Label>
                <Input
                  value={formData.counterpart}
                  onChange={(e) => setFormData({ ...formData, counterpart: e.target.value })}
                />
              </div>
              <div>
                <Label>Codice IVA</Label>
                <Input
                  value={formData.vat_code}
                  onChange={(e) => setFormData({ ...formData, vat_code: e.target.value })}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Annulla
              </Button>
              <Button onClick={handleSubmit} disabled={isCreating}>
                Aggiungi
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
