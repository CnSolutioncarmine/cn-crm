import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  CheckCircle,
  Send,
  Download,
  MoreHorizontal,
  FileText,
  Clock,
  Ban,
  Euro,
  Link,
  Copy,
  Loader2,
  CreditCard,
  Database,
  ArrowUpRight,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Invoice, InvoiceStatus, useInvoiceLines, useUpdateInvoice } from "@/hooks/useInvoices";
import { toast } from "sonner";
import { generateInvoiceWithTemplate } from "@/lib/invoiceTemplateHelper";
import { supabase } from "@/integrations/supabase/client";

interface InvoiceDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: Invoice | null;
}

const statusConfig: Record<InvoiceStatus, { label: string; icon: React.ElementType; className: string }> = {
  bozza: { label: "Bozza", icon: FileText, className: "bg-gray-100 text-gray-800" },
  emessa: { label: "Emessa", icon: CheckCircle, className: "bg-blue-100 text-blue-800" },
  inviata: { label: "Inviata", icon: Send, className: "bg-purple-100 text-purple-800" },
  pagata: { label: "Pagata", icon: CheckCircle, className: "bg-green-100 text-green-800" },
  annullata: { label: "Annullata", icon: Ban, className: "bg-red-100 text-red-800" },
  scaduta: { label: "Scaduta", icon: Clock, className: "bg-orange-100 text-orange-800" },
};

const lineTypeLabels: Record<string, string> = {
  canone: "Canone",
  copie_bw: "Copie B/N",
  copie_color: "Copie Colore",
  intervento: "Intervento",
  materiale: "Materiale",
  prodotto: "Prodotto",
  altro: "Altro",
};

export function InvoiceDetailSheet({
  open,
  onOpenChange,
  invoice,
}: InvoiceDetailSheetProps) {
  const { data: lines = [] } = useInvoiceLines(invoice?.id || null);
  const updateInvoice = useUpdateInvoice();
  const [isCreatingPaymentLink, setIsCreatingPaymentLink] = useState(false);
  const [paymentLinkUrl, setPaymentLinkUrl] = useState<string | null>(null);
  const [isQueuingErp, setIsQueuingErp] = useState(false);

  if (!invoice) return null;

  const displayInvoiceNumber = (invoice as any).erp_document?.document_number || invoice.invoice_number;

  const handleCreatePaymentLink = async () => {
    if (!invoice.client) {
      toast.error("Dati cliente mancanti");
      return;
    }

    setIsCreatingPaymentLink(true);
    try {
      // Fetch client email
      const { data: clientData } = await supabase
        .from('clients')
        .select('email')
        .eq('id', invoice.client_id)
        .single();

      const { data, error } = await supabase.functions.invoke('create-payment-link', {
        body: {
          amount: invoice.total_amount,
          currency: 'EUR',
          description: `Fattura ${displayInvoiceNumber}`,
          clientId: invoice.client_id,
          clientEmail: clientData?.email || undefined,
          referenceType: 'invoice',
          referenceId: invoice.id,
          referenceNumber: displayInvoiceNumber,
          expiresInDays: 30
        }
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      setPaymentLinkUrl(data.paymentLinkUrl);
      toast.success("Link di pagamento creato!");
    } catch (error) {
      console.error('Error creating payment link:', error);
      toast.error("Errore nella creazione del link");
    } finally {
      setIsCreatingPaymentLink(false);
    }
  };

  const copyPaymentLink = () => {
    if (paymentLinkUrl) {
      navigator.clipboard.writeText(paymentLinkUrl);
      toast.success("Link copiato negli appunti");
    }
  };

  const handleQueueErpSync = async () => {
    setIsQueuingErp(true);
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ erp_sync_status: 'in_coda' } as any)
        .eq('id', invoice.id);
      if (error) throw error;
      toast.success("Fattura messa in coda per sincronizzazione ERP");
    } catch (error) {
      console.error(error);
      toast.error("Errore nell'accodamento");
    } finally {
      setIsQueuingErp(false);
    }
  };

  const erpSyncStatus = (invoice as any).erp_sync_status;

  const status = statusConfig[invoice.status];
  const StatusIcon = status.icon;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const handleStatusChange = async (newStatus: InvoiceStatus) => {
    try {
      const updates: Partial<Invoice> & { id: string } = {
        id: invoice.id,
        status: newStatus,
      };

      if (newStatus === "pagata") {
        updates.payment_date = new Date().toISOString().split("T")[0];
      }

      await updateInvoice.mutateAsync(updates);
      toast.success(`Fattura ${statusConfig[newStatus].label.toLowerCase()}`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl">
        <SheetHeader>
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="flex items-center gap-2 flex-wrap">
                {displayInvoiceNumber}
                <Badge className={cn("gap-1", status.className)}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </Badge>
                {erpSyncStatus === 'in_coda' && (
                  <Badge variant="outline" className="gap-1 text-amber-600 border-amber-300">
                    <Clock className="w-3 h-3" />
                    In coda ERP
                  </Badge>
                )}
                {erpSyncStatus === 'sincronizzato' && (
                  <Badge variant="outline" className="gap-1 text-green-600 border-green-300">
                    <Database className="w-3 h-3" />
                    BC
                  </Badge>
                )}
                {erpSyncStatus === 'errore' && (
                  <Badge variant="destructive" className="gap-1">
                    <Ban className="w-3 h-3" />
                    Errore ERP
                  </Badge>
                )}
              </SheetTitle>
              <SheetDescription>
                {invoice.client?.company_name}
              </SheetDescription>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreHorizontal className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {invoice.status === "bozza" && (
                  <DropdownMenuItem onClick={() => handleStatusChange("emessa")}>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Segna come Emessa
                  </DropdownMenuItem>
                )}
                {invoice.status === "emessa" && (
                  <DropdownMenuItem onClick={() => handleStatusChange("inviata")}>
                    <Send className="w-4 h-4 mr-2" />
                    Segna come Inviata
                  </DropdownMenuItem>
                )}
                {["emessa", "inviata", "scaduta"].includes(invoice.status) && (
                  <DropdownMenuItem onClick={() => handleStatusChange("pagata")}>
                    <Euro className="w-4 h-4 mr-2" />
                    Registra Pagamento
                  </DropdownMenuItem>
                )}
                {["emessa", "inviata", "scaduta"].includes(invoice.status) && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleCreatePaymentLink}
                      disabled={isCreatingPaymentLink}
                    >
                      {isCreatingPaymentLink ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <CreditCard className="w-4 h-4 mr-2" />
                      )}
                      Crea Link Pagamento
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    if (invoice.client) {
                      await generateInvoiceWithTemplate(invoice, lines, invoice.client);
                    } else {
                      toast.error("Dati cliente mancanti");
                    }
                  }}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Scarica PDF
                </DropdownMenuItem>
                {(!erpSyncStatus || erpSyncStatus === 'non_sincronizzato' || erpSyncStatus === 'errore') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleQueueErpSync}
                      disabled={isQueuingErp}
                    >
                      {isQueuingErp ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 mr-2" />
                      )}
                      Invia a Business Cube
                    </DropdownMenuItem>
                  </>
                )}
                {erpSyncStatus === 'sincronizzato' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled>
                      <Database className="w-4 h-4 mr-2" />
                      Sincronizzato con BC
                    </DropdownMenuItem>
                  </>
                )}
                {invoice.status !== "annullata" && invoice.status !== "pagata" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => handleStatusChange("annullata")}
                    >
                      <Ban className="w-4 h-4 mr-2" />
                      Annulla Fattura
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-120px)] mt-6">
          <div className="space-y-6 pr-4">
            {/* Info generali */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Data Fattura</p>
                <p className="font-medium">
                  {format(new Date(invoice.invoice_date), "dd MMMM yyyy", { locale: it })}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Scadenza</p>
                <p className="font-medium">
                  {format(new Date(invoice.due_date), "dd MMMM yyyy", { locale: it })}
                </p>
              </div>
              {invoice.period_start && invoice.period_end && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground">Periodo</p>
                    <p className="font-medium">
                      {format(new Date(invoice.period_start), "dd/MM/yyyy")} -{" "}
                      {format(new Date(invoice.period_end), "dd/MM/yyyy")}
                    </p>
                  </div>
                </>
              )}
              {invoice.contract && (
                <div>
                  <p className="text-sm text-muted-foreground">Contratto</p>
                  <p className="font-medium">{invoice.contract.contract_number}</p>
                </div>
              )}
            </div>

            <Separator />

            {/* Righe fattura */}
            <div>
              <h4 className="font-medium mb-3">Dettaglio Righe</h4>
              {lines.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nessuna riga</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrizione</TableHead>
                      <TableHead className="text-right">Qtà</TableHead>
                      <TableHead className="text-right">Prezzo</TableHead>
                      <TableHead className="text-right">Totale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>
                          <div>
                            <p>{line.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {lineTypeLabels[line.line_type] || line.line_type}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{line.quantity}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(line.unit_price)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(line.line_total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <Separator />

            {/* Totali */}
            <div className="flex justify-end">
              <div className="w-64 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Imponibile:</span>
                  <span>{formatCurrency(invoice.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">IVA ({invoice.vat_rate}%):</span>
                  <span>{formatCurrency(invoice.vat_amount)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-bold text-lg">
                  <span>Totale:</span>
                  <span>{formatCurrency(invoice.total_amount)}</span>
                </div>
              </div>
            </div>

            {/* Payment Link Created */}
            {paymentLinkUrl && (
              <>
                <Separator />
                <div className="p-4 bg-primary/10 rounded-lg">
                  <h4 className="font-medium text-primary mb-2 flex items-center gap-2">
                    <Link className="w-4 h-4" />
                    Link di Pagamento Creato
                  </h4>
                  <div className="flex items-center gap-2">
                    <input 
                      type="text" 
                      value={paymentLinkUrl} 
                      readOnly 
                      className="flex-1 text-sm bg-background border rounded px-2 py-1 truncate"
                    />
                    <Button variant="outline" size="sm" onClick={copyPaymentLink}>
                      <Copy className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <a href={paymentLinkUrl} target="_blank" rel="noopener noreferrer">
                        <Link className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Invia questo link al cliente per ricevere il pagamento
                  </p>
                </div>
              </>
            )}

            {/* Pagamento */}
            {invoice.status === "pagata" && invoice.payment_date && (
              <>
                <Separator />
                <div className="p-4 bg-accent rounded-lg">
                  <h4 className="font-medium text-accent-foreground mb-2">
                    Pagamento Registrato
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Data:</span>{" "}
                      {format(new Date(invoice.payment_date), "dd/MM/yyyy")}
                    </div>
                    {invoice.payment_method && (
                      <div>
                        <span className="text-muted-foreground">Metodo:</span>{" "}
                        {invoice.payment_method}
                      </div>
                    )}
                    {invoice.payment_reference && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Riferimento:</span>{" "}
                        {invoice.payment_reference}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Note */}
            {(invoice.notes || invoice.internal_notes) && (
              <>
                <Separator />
                <div className="space-y-4">
                  {invoice.notes && (
                    <div>
                      <h4 className="font-medium mb-1">Note</h4>
                      <p className="text-sm text-muted-foreground">{invoice.notes}</p>
                    </div>
                  )}
                  {invoice.internal_notes && (
                    <div>
                      <h4 className="font-medium mb-1">Note Interne</h4>
                      <p className="text-sm text-muted-foreground">
                        {invoice.internal_notes}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
