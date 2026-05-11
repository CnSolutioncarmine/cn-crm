import { useState } from "react";
import { useClientErpDocuments, getDocTypeLabel } from "@/hooks/useErpDocuments";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { useErpDocumentDetail } from "@/hooks/useErpDocuments";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { FileText, Eye, Loader2 } from "lucide-react";

function formatCurrency(val: number | null | undefined) {
  if (!val) return "€ 0,00";
  return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(val);
}

function formatDate(d: string | null | undefined) {
  if (!d) return "-";
  try { return format(new Date(d), "dd/MM/yyyy", { locale: it }); } catch { return d; }
}

export function ClientErpDocumentsTab({ clientId }: { clientId: string }) {
  const { data: documents, isLoading } = useClientErpDocuments(clientId);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const { data: detail, isLoading: loadingDetail } = useErpDocumentDetail(selectedDocId || undefined);

  if (isLoading) return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  if (!documents?.length) return <div className="text-center py-8 text-muted-foreground">Nessun documento ERP per questo cliente</div>;

  return (
    <>
      <ScrollArea className="max-h-[50vh]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Numero</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Causale</TableHead>
              <TableHead className="text-right">Totale</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map(doc => (
              <TableRow key={doc.id} className="cursor-pointer" onClick={() => setSelectedDocId(doc.id)}>
                <TableCell className="font-mono text-sm">{doc.document_number}</TableCell>
                <TableCell className="text-sm">{formatDate(doc.document_date)}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs">{getDocTypeLabel(doc.document_type)}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground truncate max-w-[150px]">{doc.causale_description}</TableCell>
                <TableCell className="text-right font-medium text-sm">{formatCurrency(doc.total_amount)}</TableCell>
                <TableCell><Button variant="ghost" size="icon" className="h-7 w-7"><Eye className="w-4 h-4" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      <Dialog open={!!selectedDocId} onOpenChange={open => !open && setSelectedDocId(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              {loadingDetail ? "Caricamento..." : `${detail?.document_number || ""}`}
            </DialogTitle>
          </DialogHeader>
          {loadingDetail ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : detail ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">Data:</span><p className="font-medium">{formatDate(detail.document_date)}</p></div>
                <div><span className="text-muted-foreground">Tipo:</span><p className="font-medium">{getDocTypeLabel(detail.document_type)}</p></div>
                <div><span className="text-muted-foreground">Causale:</span><p className="font-medium">{detail.causale_description}</p></div>
                <div><span className="text-muted-foreground">Stato:</span><Badge variant="outline">{detail.status}</Badge></div>
              </div>
              <Separator />
              {detail.lines?.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codice</TableHead>
                      <TableHead>Descrizione</TableHead>
                      <TableHead className="text-right">Qta</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="text-right">Totale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.lines.map((line: any) => (
                      <TableRow key={line.id}>
                        <TableCell className="font-mono text-xs">{line.product_code}</TableCell>
                        <TableCell className="text-sm truncate max-w-[200px]">{line.description}</TableCell>
                        <TableCell className="text-right text-sm">{line.quantity}</TableCell>
                        <TableCell className="text-right text-sm">{formatCurrency(line.unit_price)}</TableCell>
                        <TableCell className="text-right font-medium text-sm">{formatCurrency(line.line_total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <Separator />
              <div className="flex justify-end">
                <div className="space-y-1 text-sm w-48">
                  <div className="flex justify-between"><span className="text-muted-foreground">Imponibile:</span><span>{formatCurrency(detail.taxable_amount)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">IVA:</span><span>{formatCurrency(detail.vat_amount)}</span></div>
                  <Separator />
                  <div className="flex justify-between font-bold"><span>Totale:</span><span>{formatCurrency(detail.total_amount)}</span></div>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
