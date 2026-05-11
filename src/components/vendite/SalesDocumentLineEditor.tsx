import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { 
  Trash2, 
  Gift, 
  Percent,
  GripVertical,
  Plus
} from 'lucide-react';
import {
  SalesDocumentLine,
  useCreateSalesDocumentLine,
  useUpdateSalesDocumentLine,
  useDeleteSalesDocumentLine,
} from '@/hooks/useSalesDocuments';
import { Skeleton } from '@/components/ui/skeleton';
import { SalesDocumentLineDialog } from './SalesDocumentLineDialog';

interface SalesDocumentLineEditorProps {
  documentId: string;
  lines: SalesDocumentLine[];
  isLoading: boolean;
  isEditing: boolean;
}

export function SalesDocumentLineEditor({
  documentId,
  lines,
  isLoading,
  isEditing,
}: SalesDocumentLineEditorProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<SalesDocumentLine | null>(null);

  const deleteLine = useDeleteSalesDocumentLine();

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount);

  const formatDiscount = (d1: number, d2: number, d3: number, d4: number) => {
    const discounts = [d1, d2, d3, d4].filter(d => d > 0);
    return discounts.length > 0 ? discounts.map(d => `${d}%`).join(' + ') : '-';
  };

  const handleDelete = (line: SalesDocumentLine) => {
    if (confirm('Eliminare questa riga?')) {
      deleteLine.mutate({ id: line.id, documentId });
    }
  };

  const handleEdit = (line: SalesDocumentLine) => {
    setEditingLine(line);
    setDialogOpen(true);
  };

  const handleAddNew = () => {
    setEditingLine(null);
    setDialogOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (lines.length === 0 && !isEditing) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nessuna riga inserita
      </div>
    );
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {isEditing && <TableHead className="w-10"></TableHead>}
              <TableHead className="w-12">#</TableHead>
              <TableHead>Descrizione</TableHead>
              <TableHead className="text-right w-20">Qtà</TableHead>
              <TableHead className="text-right w-28">Prezzo</TableHead>
              <TableHead className="text-right w-32">Sconti</TableHead>
              <TableHead className="text-right w-16">IVA</TableHead>
              <TableHead className="text-right w-28">Totale</TableHead>
              {isEditing && <TableHead className="w-20"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id}>
                {isEditing && (
                  <TableCell>
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                  </TableCell>
                )}
                <TableCell className="font-mono text-sm">{line.line_number}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {line.is_gift && (
                      <Badge variant="secondary" className="gap-1">
                        <Gift className="h-3 w-3" />
                        Omaggio
                      </Badge>
                    )}
                    <div>
                      {line.product_code && (
                        <span className="text-xs text-muted-foreground mr-2">
                          [{line.product_code}]
                        </span>
                      )}
                      {line.description}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {line.quantity} {line.unit_of_measure}
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(line.unit_price)}
                </TableCell>
                <TableCell className="text-right text-sm">
                  {formatDiscount(
                    line.discount1_percent,
                    line.discount2_percent,
                    line.discount3_percent,
                    line.discount4_percent
                  )}
                </TableCell>
                <TableCell className="text-right">{line.vat_rate}%</TableCell>
                <TableCell className="text-right font-medium">
                  {line.is_gift ? (
                    <span className="text-muted-foreground">€ 0,00</span>
                  ) : (
                    formatCurrency(line.line_total)
                  )}
                </TableCell>
                {isEditing && (
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(line)}
                      >
                        <Percent className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(line)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {isEditing && (
              <TableRow>
                <TableCell colSpan={isEditing ? 9 : 7}>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={handleAddNew}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Aggiungi riga
                  </Button>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <SalesDocumentLineDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        documentId={documentId}
        line={editingLine}
        nextLineNumber={lines.length + 1}
      />
    </>
  );
}
