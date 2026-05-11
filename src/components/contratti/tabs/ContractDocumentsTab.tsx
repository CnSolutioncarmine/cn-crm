import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight, FileBox, Plus, Trash2 } from "lucide-react";
import { useContractDocuments, useContractDocumentRows, ContractDocument } from "@/hooks/useContractDocuments";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ContractDocumentsTabProps {
  contractId: string;
}

function DocumentRows({ documentId }: { documentId: string }) {
  const { rows, isLoading } = useContractDocumentRows(documentId);

  if (isLoading) {
    return <div className="p-4 text-center text-muted-foreground">Caricamento righe...</div>;
  }

  if (rows.length === 0) {
    return <div className="p-4 text-center text-muted-foreground">Nessuna riga nel documento</div>;
  }

  return (
    <div className="border rounded-lg overflow-x-auto mt-2">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/30 text-xs">
            <TableHead>Tipo Riga</TableHead>
            <TableHead>Deposito</TableHead>
            <TableHead>Flg_R</TableHead>
            <TableHead>Articolo</TableHead>
            <TableHead>prg_a</TableHead>
            <TableHead>Descrizione</TableHead>
            <TableHead>UM</TableHead>
            <TableHead className="text-right">Q.tà</TableHead>
            <TableHead className="text-right">Prezzo</TableHead>
            <TableHead className="text-right">Costo</TableHead>
            <TableHead className="text-right">Magg 1</TableHead>
            <TableHead className="text-right">Magg 2</TableHead>
            <TableHead className="text-right">Sc1</TableHead>
            <TableHead className="text-right">Sc2</TableHead>
            <TableHead className="text-right">Sc3</TableHead>
            <TableHead className="text-right">Sc4</TableHead>
            <TableHead>Cod</TableHead>
            <TableHead>CPaRita</TableHead>
            <TableHead className="text-right">Prezzo Fin.</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} className="text-sm">
              <TableCell>{row.row_type || '-'}</TableCell>
              <TableCell>{row.deposit || '-'}</TableCell>
              <TableCell>{row.flag_r || '-'}</TableCell>
              <TableCell className="font-mono">{row.article_code || '-'}</TableCell>
              <TableCell>{row.article_position || '-'}</TableCell>
              <TableCell className="max-w-[150px] truncate">{row.description || '-'}</TableCell>
              <TableCell>{row.unit_of_measure || '-'}</TableCell>
              <TableCell className="text-right font-mono">{row.quantity?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.price?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.cost?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.markup1?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.markup2?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.discount1?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.discount2?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.discount3?.toFixed(2) || '0'}</TableCell>
              <TableCell className="text-right font-mono">{row.discount4?.toFixed(2) || '0'}</TableCell>
              <TableCell>{row.code || '-'}</TableCell>
              <TableCell>{row.counterpart || '-'}</TableCell>
              <TableCell className="text-right font-mono">{row.final_price?.toFixed(2) || '0'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function ContractDocumentsTab({ contractId }: ContractDocumentsTabProps) {
  const { documents, isLoading, deleteDocument } = useContractDocuments(contractId);
  const [expandedDoc, setExpandedDoc] = useState<string | null>(null);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const formatDate = (date: string | null) => {
    if (!date) return '-';
    return format(new Date(date), 'dd/MM/yyyy', { locale: it });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center p-8">Caricamento...</div>;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <FileBox className="h-5 w-5" />
          Doc. Scarico in Contratto
        </CardTitle>
        <Button size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Documento
        </Button>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {documents.length === 0 ? (
            <div className="text-center text-muted-foreground py-8 border rounded-lg">
              Nessun documento di scarico associato al contratto
            </div>
          ) : (
            documents.map((doc) => {
              const isExpanded = expandedDoc === doc.id;

              return (
                <Collapsible
                  key={doc.id}
                  open={isExpanded}
                  onOpenChange={() => setExpandedDoc(isExpanded ? null : doc.id)}
                >
                  <div className="border rounded-lg">
                    <CollapsibleTrigger className="w-full p-4 flex items-center gap-4 hover:bg-muted/50">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <div className="flex-1 grid grid-cols-10 gap-2 text-left text-sm">
                        <div>
                          <span className="text-xs text-muted-foreground">Cod_Ti</span>
                          <p className="font-mono">{doc.doc_type_code || '-'}</p>
                        </div>
                        <div className="col-span-2">
                          <span className="text-xs text-muted-foreground">Tipo Doc</span>
                          <p>{doc.doc_type_name || '-'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Data</span>
                          <p>{formatDate(doc.doc_date)}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Serie</span>
                          <p>{doc.doc_series || '-'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">num_doc</span>
                          <p className="font-mono">{doc.doc_number || '-'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Totale Doc</span>
                          <p className="font-mono">{formatCurrency(doc.doc_total)}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Totale Riga</span>
                          <p className="font-mono">{formatCurrency(doc.row_total)}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Totale Costi</span>
                          <p className="font-mono">{formatCurrency(doc.cost_total)}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">Cod_Log</span>
                          <p className="font-mono text-xs">{doc.log_code || '-'}</p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteDocument(doc.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <div className="border-t px-4 py-4">
                        <h4 className="text-sm font-medium mb-2">Righe Documento</h4>
                        <DocumentRows documentId={doc.id} />
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
