import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, AlertTriangle } from "lucide-react";
import {
  PurchaseDocumentLine,
  useDeletePurchaseDocumentLine,
} from "@/hooks/usePurchaseDocuments";
import { PurchaseDocumentLineDialog } from "./PurchaseDocumentLineDialog";

interface PurchaseDocumentLineEditorProps {
  documentId: string;
  lines: PurchaseDocumentLine[];
  readonly?: boolean;
}

export function PurchaseDocumentLineEditor({
  documentId,
  lines,
  readonly = false,
}: PurchaseDocumentLineEditorProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<PurchaseDocumentLine | null>(null);
  const deleteMutation = useDeletePurchaseDocumentLine();

  const handleAdd = () => {
    setEditingLine(null);
    setIsDialogOpen(true);
  };

  const handleEdit = (line: PurchaseDocumentLine) => {
    setEditingLine(line);
    setIsDialogOpen(true);
  };

  const handleDelete = (line: PurchaseDocumentLine) => {
    if (confirm("Eliminare questa riga?")) {
      deleteMutation.mutate({ id: line.id, documentId });
    }
  };

  const getDiscountText = (line: PurchaseDocumentLine) => {
    const discounts = [
      line.discount1_percent,
      line.discount2_percent,
      line.discount3_percent,
      line.discount4_percent,
    ].filter((d) => d > 0);
    return discounts.length > 0 ? discounts.join(" + ") + "%" : "-";
  };

  return (
    <div className="space-y-4">
      {!readonly && (
        <div className="flex justify-end">
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            Aggiungi Riga
          </Button>
        </div>
      )}

      {lines.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          Nessuna riga presente. Clicca "Aggiungi Riga" per iniziare.
        </div>
      ) : (
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead>Codice</TableHead>
                <TableHead className="min-w-[200px]">Descrizione</TableHead>
                <TableHead className="text-right">Qtà</TableHead>
                <TableHead className="text-right">Prezzo</TableHead>
                <TableHead className="text-right">Listino</TableHead>
                <TableHead className="text-center">Sconti</TableHead>
                <TableHead className="text-right">IVA</TableHead>
                <TableHead className="text-right">Totale</TableHead>
                {!readonly && <TableHead className="w-[80px]"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lines.map((line) => {
                const hasVariance = line.price_variance && Math.abs(line.price_variance) > 0.01;
                const varianceColor = line.price_variance && line.price_variance > 0 
                  ? "text-red-600" 
                  : "text-green-600";

                return (
                  <TableRow key={line.id}>
                    <TableCell className="text-muted-foreground">{line.line_number}</TableCell>
                    <TableCell className="font-mono text-sm">{line.product_code || "-"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{line.description}</span>
                        {hasVariance && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            Δ {line.price_variance?.toFixed(2)}
                          </Badge>
                        )}
                      </div>
                      {line.lot_number && (
                        <span className="text-xs text-muted-foreground">
                          Lotto: {line.lot_number}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {line.quantity} {line.unit_of_measure}
                    </TableCell>
                    <TableCell className="text-right">
                      € {line.unit_price.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-right">
                      {line.list_price ? (
                        <span className={hasVariance ? varianceColor : ""}>
                          € {line.list_price.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                        </span>
                      ) : "-"}
                    </TableCell>
                    <TableCell className="text-center">{getDiscountText(line)}</TableCell>
                    <TableCell className="text-right">{line.vat_rate}%</TableCell>
                    <TableCell className="text-right font-medium">
                      € {line.line_total.toLocaleString("it-IT", { minimumFractionDigits: 2 })}
                    </TableCell>
                    {!readonly && (
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(line)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(line)}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <PurchaseDocumentLineDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        documentId={documentId}
        line={editingLine}
        nextLineNumber={lines.length + 1}
      />
    </div>
  );
}
