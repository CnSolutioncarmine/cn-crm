import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { Upload, FileText, Search, Loader2, Eye } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { format } from 'date-fns';

export function SupplierInvoices() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['supplier-invoices', companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplier_invoices')
        .select('*')
        .eq('company_id', companyId!)
        .order('invoice_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const parseMutation = useMutation({
    mutationFn: async (xmlContent: string) => {
      const { data, error } = await supabase.functions.invoke('parse-supplier-invoice', {
        body: { xml_content: xmlContent, company_id: companyId, save: true },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['supplier-invoices'] });
      toast({ title: 'Fattura importata', description: 'XML FatturaPA elaborato con successo' });
    },
    onError: (err: any) => {
      toast({ title: 'Errore parsing', description: err.message, variant: 'destructive' });
    },
  });

  const onDrop = useCallback(async (files: File[]) => {
    for (const file of files) {
      const text = await file.text();
      if (file.name.endsWith('.xml') || file.name.endsWith('.p7m')) {
        parseMutation.mutate(text);
      } else {
        toast({ title: 'Formato non supportato', description: 'Caricare file XML FatturaPA', variant: 'destructive' });
      }
    }
  }, [parseMutation]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'text/xml': ['.xml'], 'application/pkcs7-mime': ['.p7m'] },
    multiple: true,
  });

  const filtered = invoices.filter((inv: any) =>
    !searchQuery ||
    inv.supplier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.invoice_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const statusLabel: Record<string, string> = {
    da_pagare: 'Da Pagare',
    pagato: 'Pagato',
    parziale: 'Parziale',
    scaduto: 'Scaduto',
  };

  const statusVariant = (s: string) => {
    switch (s) {
      case 'pagato': return 'secondary' as const;
      case 'scaduto': return 'destructive' as const;
      case 'parziale': return 'outline' as const;
      default: return 'default' as const;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Fatture Passive</h2>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca fornitore..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 w-[200px]"
            />
          </div>
        </div>
      </div>

      {/* Upload area */}
      <Card>
        <CardContent className="p-6">
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
              ${isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'}`}
          >
            <input {...getInputProps()} />
            {parseMutation.isPending ? (
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            ) : (
              <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            )}
            <p className="text-sm font-medium">
              {isDragActive ? 'Rilascia qui il file XML' : 'Trascina qui i file XML FatturaPA'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Supporta formato FatturaPA (.xml, .p7m)</p>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fornitore</TableHead>
                <TableHead>N. Fattura</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="text-right">Imponibile</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                <TableHead className="text-right">Totale</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nessuna fattura passiva</TableCell></TableRow>
              ) : filtered.map((inv: any) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.supplier_name}</TableCell>
                  <TableCell>{inv.invoice_number}</TableCell>
                  <TableCell>{format(new Date(inv.invoice_date), 'dd/MM/yyyy')}</TableCell>
                  <TableCell className="text-right">€ {Number(inv.subtotal || 0).toFixed(2)}</TableCell>
                  <TableCell className="text-right">€ {Number(inv.vat_amount || 0).toFixed(2)}</TableCell>
                  <TableCell className="text-right font-medium">€ {Number(inv.total_amount).toFixed(2)}</TableCell>
                  <TableCell><Badge variant={statusVariant(inv.payment_status)}>{statusLabel[inv.payment_status] || inv.payment_status}</Badge></TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedInvoice(inv)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selectedInvoice} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Dettaglio Fattura Passiva</DialogTitle>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Fornitore:</span> <strong>{selectedInvoice.supplier_name}</strong></div>
                <div><span className="text-muted-foreground">P.IVA:</span> {selectedInvoice.supplier_vat || 'N/A'}</div>
                <div><span className="text-muted-foreground">Numero:</span> {selectedInvoice.invoice_number}</div>
                <div><span className="text-muted-foreground">Data:</span> {format(new Date(selectedInvoice.invoice_date), 'dd/MM/yyyy')}</div>
                <div><span className="text-muted-foreground">Totale:</span> <strong>€ {Number(selectedInvoice.total_amount).toFixed(2)}</strong></div>
                <div><span className="text-muted-foreground">Stato:</span> <Badge variant={statusVariant(selectedInvoice.payment_status)}>{statusLabel[selectedInvoice.payment_status]}</Badge></div>
              </div>
              {selectedInvoice.parsed_data?.lines?.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Righe dettaglio</h4>
                  <div className="space-y-1 text-xs">
                    {selectedInvoice.parsed_data.lines.map((line: any, i: number) => (
                      <div key={i} className="flex justify-between p-2 bg-muted/50 rounded">
                        <span className="truncate flex-1">{line.description}</span>
                        <span className="ml-2 font-medium">€ {Number(line.total).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
