import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  ArrowLeft,
  Pencil,
  Printer,
  ArrowRight,
  Plus,
  Trash2,
  Gift,
  Percent,
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  useSalesDocument,
  useSalesDocumentLines,
  useEvadeDocument,
  DocumentType,
} from '@/hooks/useSalesDocuments';
import { SalesDocumentLineEditor } from '@/components/vendite/SalesDocumentLineEditor';
import { Skeleton } from '@/components/ui/skeleton';

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  bozza: { label: 'Bozza', variant: 'secondary' },
  confermato: { label: 'Confermato', variant: 'default' },
  parziale: { label: 'Parziale', variant: 'outline' },
  evaso: { label: 'Evaso', variant: 'default' },
  annullato: { label: 'Annullato', variant: 'destructive' },
};

const documentTypeLabels: Record<string, string> = {
  preventivo: 'Preventivo',
  ordine: 'Ordine',
  ddt: 'DDT',
  fattura: 'Fattura',
};

const nextDocumentType: Record<string, DocumentType | null> = {
  preventivo: 'ordine',
  ordine: 'ddt',
  ddt: 'fattura',
  fattura: null,
};

export default function VenditaDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);

  const { data: document, isLoading: docLoading } = useSalesDocument(id || null);
  const { data: lines = [], isLoading: linesLoading } = useSalesDocumentLines(id || null);
  const evadeDocument = useEvadeDocument();

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);

  const handleEvade = () => {
    if (!document) return;
    const nextType = nextDocumentType[document.document_type];
    if (!nextType) return;

    evadeDocument.mutate({
      sourceDocumentId: document.id,
      targetType: nextType,
    });
  };

  if (docLoading) {
    return (
      <AppLayout>
        <div className="space-y-6">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-64 w-full" />
        </div>
      </AppLayout>
    );
  }

  if (!document) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center py-12">
          <h2 className="text-xl font-semibold">Documento non trovato</h2>
          <Button variant="outline" onClick={() => navigate('/vendite')} className="mt-4">
            Torna ai documenti
          </Button>
        </div>
      </AppLayout>
    );
  }

  const status = statusConfig[document.status] || { label: document.status, variant: 'secondary' as const };
  const canEvade = nextDocumentType[document.document_type] && 
    document.status !== 'annullato' && 
    document.status !== 'evaso';

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/vendite')}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{document.document_number}</h1>
                <Badge variant={status.variant}>{status.label}</Badge>
              </div>
              <p className="text-muted-foreground">
                {documentTypeLabels[document.document_type]} del{' '}
                {format(new Date(document.document_date), 'dd MMMM yyyy', { locale: it })}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Printer className="h-4 w-4 mr-2" />
              Stampa
            </Button>
            {canEvade && (
              <Button size="sm" onClick={handleEvade}>
                <ArrowRight className="h-4 w-4 mr-2" />
                Crea {documentTypeLabels[nextDocumentType[document.document_type]!]}
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Dettagli documento */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Dettagli Documento</CardTitle>
              <Button variant="outline" size="sm" onClick={() => setIsEditing(!isEditing)}>
                <Pencil className="h-4 w-4 mr-2" />
                {isEditing ? 'Fine Modifica' : 'Modifica'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Cliente</span>
                  <p className="font-medium">{(document as any).client?.company_name || '-'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Agente</span>
                  <p className="font-medium">{(document as any).agent?.name || 'Nessuno'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Termini Pagamento</span>
                  <p className="font-medium">{document.payment_terms || '-'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Metodo Pagamento</span>
                  <p className="font-medium">{document.payment_method || '-'}</p>
                </div>
              </div>

              {document.notes && (
                <div>
                  <span className="text-muted-foreground text-sm">Note</span>
                  <p className="text-sm">{document.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Riepilogo totali */}
          <Card>
            <CardHeader>
              <CardTitle>Riepilogo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotale</span>
                <span>{formatCurrency(document.subtotal)}</span>
              </div>
              {document.discount_total > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Sconti</span>
                  <span className="text-destructive">-{formatCurrency(document.discount_total)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Imponibile</span>
                <span>{formatCurrency(document.taxable_amount)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">IVA</span>
                <span>{formatCurrency(document.vat_amount)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-semibold">
                <span>Totale</span>
                <span className="text-lg">{formatCurrency(document.total_amount)}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Righe documento */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Righe Documento</CardTitle>
            {isEditing && (
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                Aggiungi Riga
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <SalesDocumentLineEditor
              documentId={document.id}
              lines={lines}
              isLoading={linesLoading}
              isEditing={isEditing}
            />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
