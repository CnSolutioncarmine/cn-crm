import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  MoreHorizontal, 
  Eye, 
  Pencil, 
  Trash2, 
  ArrowRight,
  Copy,
  FileText,
  Printer
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { SalesDocument, DocumentType, useDeleteSalesDocument, useEvadeDocument } from '@/hooks/useSalesDocuments';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';

interface SalesDocumentsListProps {
  documents: SalesDocument[];
  documentType: DocumentType;
  isLoading: boolean;
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  bozza: { label: 'Bozza', variant: 'secondary' },
  confermato: { label: 'Confermato', variant: 'default' },
  parziale: { label: 'Parziale', variant: 'outline' },
  evaso: { label: 'Evaso', variant: 'default' },
  annullato: { label: 'Annullato', variant: 'destructive' },
};

const nextDocumentType: Record<DocumentType, DocumentType | null> = {
  preventivo: 'ordine',
  ordine: 'ddt',
  ddt: 'fattura',
  fattura: null,
};

const nextDocumentLabel: Record<DocumentType, string> = {
  preventivo: 'Crea Ordine',
  ordine: 'Crea DDT',
  ddt: 'Crea Fattura',
  fattura: '',
};

export function SalesDocumentsList({ documents, documentType, isLoading }: SalesDocumentsListProps) {
  const navigate = useNavigate();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<SalesDocument | null>(null);

  const deleteDocument = useDeleteSalesDocument();
  const evadeDocument = useEvadeDocument();

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);

  const handleDelete = (doc: SalesDocument) => {
    setSelectedDocument(doc);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedDocument) {
      deleteDocument.mutate(selectedDocument.id);
      setDeleteDialogOpen(false);
      setSelectedDocument(null);
    }
  };

  const handleEvade = (doc: SalesDocument) => {
    const nextType = nextDocumentType[documentType];
    if (!nextType) return;

    evadeDocument.mutate({
      sourceDocumentId: doc.id,
      targetType: nextType,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <FileText className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold">Nessun documento</h3>
        <p className="text-muted-foreground">
          Non ci sono {documentType === 'preventivo' ? 'preventivi' :
            documentType === 'ordine' ? 'ordini' :
            documentType === 'ddt' ? 'DDT' : 'fatture'} da mostrare
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Numero</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead className="text-right">Imponibile</TableHead>
              <TableHead className="text-right">IVA</TableHead>
              <TableHead className="text-right">Totale</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => {
              const status = statusConfig[doc.status] || { label: doc.status, variant: 'secondary' as const };
              
              return (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{doc.document_number}</TableCell>
                  <TableCell>
                    {format(new Date(doc.document_date), 'dd/MM/yyyy', { locale: it })}
                  </TableCell>
                  <TableCell>{doc.client?.company_name || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="text-right">{formatCurrency(doc.taxable_amount)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(doc.vat_amount)}</TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatCurrency(doc.total_amount)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/vendite/${doc.id}`)}>
                          <Eye className="h-4 w-4 mr-2" />
                          Visualizza
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/vendite/${doc.id}/edit`)}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Modifica
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Copy className="h-4 w-4 mr-2" />
                          Duplica
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Printer className="h-4 w-4 mr-2" />
                          Stampa
                        </DropdownMenuItem>
                        
                        {nextDocumentType[documentType] && doc.status !== 'annullato' && doc.status !== 'evaso' && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleEvade(doc)}>
                              <ArrowRight className="h-4 w-4 mr-2" />
                              {nextDocumentLabel[documentType]}
                            </DropdownMenuItem>
                          </>
                        )}
                        
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => handleDelete(doc)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Elimina
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare il documento {selectedDocument?.document_number}?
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
    </>
  );
}
