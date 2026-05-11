import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Eye, Edit, Truck, Receipt, Trash2, AlertTriangle } from "lucide-react";
import { PurchaseDocument, useDeletePurchaseDocument, useEvadePurchaseDocument } from "@/hooks/usePurchaseDocuments";
import { toast } from "sonner";

interface PurchaseDocumentsListProps {
  documents: PurchaseDocument[];
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  bozza: { label: "Bozza", variant: "outline" },
  confermato: { label: "Confermato", variant: "default" },
  parziale: { label: "Parziale", variant: "secondary" },
  evaso: { label: "Evaso", variant: "secondary" },
  annullato: { label: "Annullato", variant: "destructive" },
};

const typeConfig: Record<string, { label: string; color: string }> = {
  ordine: { label: "Ordine", color: "bg-blue-100 text-blue-800" },
  ddt_carico: { label: "DDT Carico", color: "bg-green-100 text-green-800" },
  fattura: { label: "Fattura", color: "bg-purple-100 text-purple-800" },
};

export function PurchaseDocumentsList({ documents }: PurchaseDocumentsListProps) {
  const navigate = useNavigate();
  const deleteMutation = useDeletePurchaseDocument();
  const evadeMutation = useEvadePurchaseDocument();

  const handleView = (id: string) => {
    navigate(`/acquisti/${id}`);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Eliminare questo documento?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleEvade = async (doc: PurchaseDocument, targetType: 'ddt_carico' | 'fattura') => {
    evadeMutation.mutate({
      sourceDocumentId: doc.id,
      targetType,
    }, {
      onSuccess: (newDoc) => {
        toast.success(`Documento creato: ${newDoc.document_number}`);
        navigate(`/acquisti/${newDoc.id}`);
      },
    });
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        Nessun documento trovato
      </div>
    );
  }

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tipo</TableHead>
            <TableHead>Numero</TableHead>
            <TableHead>Data</TableHead>
            <TableHead>Fornitore</TableHead>
            <TableHead>Rif. Fornitore</TableHead>
            <TableHead>Stato</TableHead>
            <TableHead className="text-right">Totale</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => {
            const typeConf = typeConfig[doc.document_type] || typeConfig.ordine;
            const statusConf = statusConfig[doc.status] || statusConfig.bozza;
            const hasPriceVariance = false; // TODO: calcolare dalle righe

            return (
              <TableRow
                key={doc.id}
                className="cursor-pointer hover:bg-muted/50"
                onClick={() => handleView(doc.id)}
              >
                <TableCell>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${typeConf.color}`}>
                    {typeConf.label}
                  </span>
                </TableCell>
                <TableCell className="font-medium">{doc.document_number}</TableCell>
                <TableCell>
                  {format(new Date(doc.document_date), "dd/MM/yyyy", { locale: it })}
                </TableCell>
                <TableCell>{doc.supplier?.name || "-"}</TableCell>
                <TableCell>
                  {doc.supplier_document_number ? (
                    <span className="text-sm">
                      {doc.supplier_document_number}
                      {doc.supplier_document_date && (
                        <span className="text-muted-foreground ml-1">
                          ({format(new Date(doc.supplier_document_date), "dd/MM", { locale: it })})
                        </span>
                      )}
                    </span>
                  ) : "-"}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusConf.variant}>{statusConf.label}</Badge>
                      {hasPriceVariance && (
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                      )}
                  </div>
                </TableCell>
                <TableCell className="text-right font-medium">
                  € {doc.total_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleView(doc.id)}>
                        <Eye className="w-4 h-4 mr-2" />
                        Visualizza
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleView(doc.id)}>
                        <Edit className="w-4 h-4 mr-2" />
                        Modifica
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {doc.document_type === 'ordine' && doc.status !== 'evaso' && (
                        <DropdownMenuItem onClick={() => handleEvade(doc, 'ddt_carico')}>
                          <Truck className="w-4 h-4 mr-2" />
                          Crea DDT Carico
                        </DropdownMenuItem>
                      )}
                      {(doc.document_type === 'ordine' || doc.document_type === 'ddt_carico') && doc.status !== 'evaso' && (
                        <DropdownMenuItem onClick={() => handleEvade(doc, 'fattura')}>
                          <Receipt className="w-4 h-4 mr-2" />
                          Crea Fattura
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => handleDelete(doc.id)}
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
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
  );
}
