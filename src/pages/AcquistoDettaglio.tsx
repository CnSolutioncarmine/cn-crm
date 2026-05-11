import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Edit,
  Truck,
  Receipt,
  Printer,
  CheckCircle,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import {
  usePurchaseDocument,
  usePurchaseDocumentLines,
  useUpdatePurchaseDocument,
  useEvadePurchaseDocument,
} from "@/hooks/usePurchaseDocuments";
import { PurchaseDocumentLineEditor } from "@/components/acquisti/PurchaseDocumentLineEditor";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  bozza: { label: "Bozza", variant: "outline" },
  confermato: { label: "Confermato", variant: "default" },
  parziale: { label: "Parziale", variant: "secondary" },
  evaso: { label: "Evaso", variant: "secondary" },
  annullato: { label: "Annullato", variant: "destructive" },
};

const typeLabels: Record<string, string> = {
  ordine: "Ordine a Fornitore",
  ddt_carico: "DDT di Carico",
  fattura: "Fattura Fornitore",
};

export default function AcquistoDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const { data: document, isLoading } = usePurchaseDocument(id);
  const { data: lines = [] } = usePurchaseDocumentLines(id);
  const updateMutation = useUpdatePurchaseDocument();
  const evadeMutation = useEvadePurchaseDocument();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!document) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Documento non trovato</p>
        <Button variant="link" onClick={() => navigate("/acquisti")}>
          Torna agli acquisti
        </Button>
      </div>
    );
  }

  const statusConf = statusConfig[document.status] || statusConfig.bozza;

  const handleConfirm = () => {
    updateMutation.mutate({ id: document.id, status: 'confermato' });
  };

  const handleCancel = () => {
    if (confirm("Annullare questo documento?")) {
      updateMutation.mutate({ id: document.id, status: 'annullato' });
    }
  };

  const handleEvade = (targetType: 'ddt_carico' | 'fattura') => {
    evadeMutation.mutate(
      { sourceDocumentId: document.id, targetType },
      {
        onSuccess: (newDoc) => {
          toast.success(`Creato ${typeLabels[targetType]}: ${newDoc.document_number}`);
          navigate(`/acquisti/${newDoc.id}`);
        },
      }
    );
  };

  // Calcola varianze prezzo
  const linesWithVariance = lines.filter(l => l.price_variance && Math.abs(l.price_variance) > 0.01);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/acquisti")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{document.document_number}</h1>
              <Badge variant={statusConf.variant}>{statusConf.label}</Badge>
              {linesWithVariance.length > 0 && (
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {linesWithVariance.length} varianze prezzo
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">{typeLabels[document.document_type]}</p>
          </div>
        </div>

        <div className="flex gap-2">
          {document.status === 'bozza' && (
            <Button onClick={handleConfirm}>
              <CheckCircle className="w-4 h-4 mr-2" />
              Conferma
            </Button>
          )}
          {document.document_type === 'ordine' && document.status === 'confermato' && (
            <Button variant="outline" onClick={() => handleEvade('ddt_carico')}>
              <Truck className="w-4 h-4 mr-2" />
              Crea DDT Carico
            </Button>
          )}
          {(document.document_type === 'ordine' || document.document_type === 'ddt_carico') && 
           document.status === 'confermato' && (
            <Button variant="outline" onClick={() => handleEvade('fattura')}>
              <Receipt className="w-4 h-4 mr-2" />
              Crea Fattura
            </Button>
          )}
          <Button variant="outline">
            <Printer className="w-4 h-4 mr-2" />
            Stampa
          </Button>
          {document.status !== 'annullato' && document.status !== 'evaso' && (
            <Button variant="outline" onClick={handleCancel}>
              <XCircle className="w-4 h-4 mr-2" />
              Annulla
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Info principale */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dettagli Documento</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Fornitore</p>
                <p className="font-medium">{document.supplier?.name || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Data Documento</p>
                <p className="font-medium">
                  {format(new Date(document.document_date), "dd MMMM yyyy", { locale: it })}
                </p>
              </div>
              {document.supplier_document_number && (
                <div>
                  <p className="text-sm text-muted-foreground">Rif. Fornitore</p>
                  <p className="font-medium">
                    {document.supplier_document_number}
                    {document.supplier_document_date && (
                      <span className="text-muted-foreground ml-1">
                        ({format(new Date(document.supplier_document_date), "dd/MM/yyyy")})
                      </span>
                    )}
                  </p>
                </div>
              )}
              {document.expected_delivery && (
                <div>
                  <p className="text-sm text-muted-foreground">Consegna Prevista</p>
                  <p className="font-medium">
                    {format(new Date(document.expected_delivery), "dd/MM/yyyy")}
                  </p>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">Termini Pagamento</p>
                <p className="font-medium">{document.payment_terms || "-"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Metodo Pagamento</p>
                <p className="font-medium">{document.payment_method || "-"}</p>
              </div>
            </CardContent>
          </Card>

          {/* Righe documento */}
          <Card>
            <CardHeader>
              <CardTitle>Righe Documento</CardTitle>
            </CardHeader>
            <CardContent>
              <PurchaseDocumentLineEditor
                documentId={document.id}
                lines={lines}
                readonly={document.status === 'evaso' || document.status === 'annullato'}
              />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar totali */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Riepilogo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotale</span>
                <span>€ {document.subtotal.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
              </div>
              {document.discount_total > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Sconti</span>
                  <span>- € {document.discount_total.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Imponibile</span>
                <span>€ {document.taxable_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IVA</span>
                <span>€ {document.vat_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Totale</span>
                <span>€ {document.total_amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
              </div>
            </CardContent>
          </Card>

          {/* Sconti a cascata */}
          {(document.discount1_percent > 0 || document.discount2_percent > 0 || document.discount3_percent > 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Sconti a Cascata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {document.discount1_percent > 0 && (
                  <div className="flex justify-between">
                    <span>Sconto 1</span>
                    <span>{document.discount1_percent}%</span>
                  </div>
                )}
                {document.discount2_percent > 0 && (
                  <div className="flex justify-between">
                    <span>Sconto 2</span>
                    <span>{document.discount2_percent}%</span>
                  </div>
                )}
                {document.discount3_percent > 0 && (
                  <div className="flex justify-between">
                    <span>Sconto 3</span>
                    <span>{document.discount3_percent}%</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Note */}
          {document.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Note</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {document.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
