import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Download, FileText, Receipt, FileCheck, Loader2, FolderOpen } from 'lucide-react';

interface CustomerDocumentsSectionProps {
  clientId: string;
}

interface Document {
  id: string;
  type: 'contract' | 'invoice' | 'quote';
  title: string;
  number: string;
  date: string;
  status: string;
  pdfUrl: string | null;
}

export function CustomerDocumentsSection({ clientId }: CustomerDocumentsSectionProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDocuments();
  }, [clientId]);

  const loadDocuments = async () => {
    setLoading(true);
    const docs: Document[] = [];

    // Fetch contracts with signed PDFs
    const { data: contracts } = await supabase
      .from('contracts')
      .select('id, contract_number, start_date, status, signed_pdf_url')
      .eq('client_id', clientId)
      .not('signed_pdf_url', 'is', null)
      .order('start_date', { ascending: false });

    contracts?.forEach((c: any) => {
      docs.push({
        id: c.id,
        type: 'contract',
        title: `Contratto ${c.contract_number}`,
        number: c.contract_number,
        date: c.start_date,
        status: c.status,
        pdfUrl: c.signed_pdf_url,
      });
    });

    // Fetch invoices with PDFs
    const { data: invoices } = await supabase
      .from('invoices')
      .select('id, invoice_number, invoice_date, status, pdf_url, erp_document:erp_documents(document_number)')
      .eq('client_id', clientId)
      .not('pdf_url', 'is', null)
      .order('invoice_date', { ascending: false });

    invoices?.forEach(i => {
      docs.push({
        id: i.id,
        type: 'invoice',
        title: `Fattura ${i.erp_document?.document_number || i.invoice_number}`,
        number: i.erp_document?.document_number || i.invoice_number,
        date: i.invoice_date,
        status: i.status,
        pdfUrl: i.pdf_url,
      });
    });

    // Fetch AI quotes with PDFs
    const { data: quotes } = await supabase
      .from('ai_quotes')
      .select('id, quote_number, created_at, status, pdf_url')
      .eq('client_id', clientId)
      .not('pdf_url', 'is', null)
      .order('created_at', { ascending: false });

    quotes?.forEach(q => {
      docs.push({
        id: q.id,
        type: 'quote',
        title: `Preventivo ${q.quote_number}`,
        number: q.quote_number,
        date: q.created_at,
        status: q.status,
        pdfUrl: q.pdf_url,
      });
    });

    setDocuments(docs);
    setLoading(false);
  };

  const getTypeIcon = (type: Document['type']) => {
    switch (type) {
      case 'contract': return <FileCheck className="h-4 w-4 text-primary" />;
      case 'invoice': return <Receipt className="h-4 w-4 text-blue-500" />;
      case 'quote': return <FileText className="h-4 w-4 text-amber-500" />;
    }
  };

  const getTypeLabel = (type: Document['type']) => {
    switch (type) {
      case 'contract': return 'Contratto';
      case 'invoice': return 'Fattura';
      case 'quote': return 'Preventivo';
    }
  };

  const contractDocs = documents.filter(d => d.type === 'contract');
  const invoiceDocs = documents.filter(d => d.type === 'invoice');
  const quoteDocs = documents.filter(d => d.type === 'quote');

  const renderDocList = (docs: Document[]) => (
    <div className="space-y-1.5 max-h-[400px] overflow-y-auto">
      {docs.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-6">Nessun documento</p>
      ) : (
        docs.map(doc => (
          <div key={doc.id} className="flex items-center justify-between p-2.5 rounded-lg border hover:bg-muted/50 transition-colors gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {getTypeIcon(doc.type)}
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{doc.number}</p>
                <p className="text-[9px] text-muted-foreground">
                  {format(new Date(doc.date), 'dd MMM yyyy', { locale: it })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Badge variant="outline" className="text-[9px]">{doc.status}</Badge>
              {doc.pdfUrl && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="h-7 w-7 p-0" 
                  onClick={() => window.open(doc.pdfUrl!, '_blank')}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );

  return (
    <Card>
      <CardHeader className="p-3 sm:p-4 pb-2">
        <CardTitle className="text-sm sm:text-base flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-primary" />
          Documenti
        </CardTitle>
        <CardDescription className="text-[10px] sm:text-xs">
          Scarica contratti, fatture e preventivi
        </CardDescription>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 pt-0">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs defaultValue="all">
            <TabsList className="h-8 mb-3">
              <TabsTrigger value="all" className="text-xs h-7">
                Tutti ({documents.length})
              </TabsTrigger>
              <TabsTrigger value="contracts" className="text-xs h-7">
                Contratti ({contractDocs.length})
              </TabsTrigger>
              <TabsTrigger value="invoices" className="text-xs h-7">
                Fatture ({invoiceDocs.length})
              </TabsTrigger>
              <TabsTrigger value="quotes" className="text-xs h-7">
                Preventivi ({quoteDocs.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="all">{renderDocList(documents)}</TabsContent>
            <TabsContent value="contracts">{renderDocList(contractDocs)}</TabsContent>
            <TabsContent value="invoices">{renderDocList(invoiceDocs)}</TabsContent>
            <TabsContent value="quotes">{renderDocList(quoteDocs)}</TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}
