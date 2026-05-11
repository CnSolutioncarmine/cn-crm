import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileText,
  Plus,
  Calendar,
  Euro,
  Clock,
  CheckCircle,
  AlertCircle,
  Send,
  Download,
  Eye,
  RefreshCw,
  Receipt,
  TrendingUp,
  Activity,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useInvoices, usePendingBilling, Invoice, InvoiceStatus, useInvoiceLines, useDeleteInvoice } from "@/hooks/useInvoices";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useDueBillingSchedules } from "@/hooks/useBillingSchedules";
import { useExcessMonitoringStats } from "@/hooks/useExcessMonitoring";
import { InvoiceFormDialog } from "@/components/fatturazione/InvoiceFormDialog";
import { InvoiceDetailSheet } from "@/components/fatturazione/InvoiceDetailSheet";
import { GenerateInvoicesDialog } from "@/components/fatturazione/GenerateInvoicesDialog";
import { ExcessMonitoringTab } from "@/components/fatturazione/ExcessMonitoringTab";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { cn } from "@/lib/utils";
import { generateInvoiceWithTemplate } from "@/lib/invoiceTemplateHelper";
import { toast } from "sonner";

const statusConfig: Record<InvoiceStatus, { label: string; icon: React.ElementType; className: string }> = {
  bozza: { label: "Bozza", icon: FileText, className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300" },
  emessa: { label: "Emessa", icon: CheckCircle, className: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" },
  inviata: { label: "Inviata", icon: Send, className: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400" },
  pagata: { label: "Pagata", icon: CheckCircle, className: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" },
  annullata: { label: "Annullata", icon: AlertCircle, className: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
  scaduta: { label: "Scaduta", icon: Clock, className: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" },
};

export default function Fatturazione() {
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState("fatture");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    const f = searchParams.get("filter");
    if (f === "review") setStatusFilter("review");
  }, [searchParams]);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [deleteInvoiceTarget, setDeleteInvoiceTarget] = useState<Invoice | null>(null);

  const { currentCompany } = useCompanyContext();
  const deleteInvoice = useDeleteInvoice();
  const { data: invoices = [], isLoading: invoicesLoading } = useInvoices();
  const { data: pendingBilling = [], isLoading: pendingLoading } = usePendingBilling();
  const { data: dueBillings = [] } = useDueBillingSchedules();
  const excessStats = useExcessMonitoringStats();

  // Filter invoices
  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "review") {
      const meta = (inv as any).metadata;
      return meta && meta.requires_review === true;
    }
    return inv.status === statusFilter;
  });

  const reviewCount = invoices.filter((i) => {
    const meta = (i as any).metadata;
    return meta && meta.requires_review === true;
  }).length;

  // Calculate stats
  const stats = {
    totalInvoices: invoices.length,
    draftInvoices: invoices.filter((i) => i.status === "bozza").length,
    pendingPayment: invoices.filter((i) => ["emessa", "inviata"].includes(i.status)).length,
    totalPending: invoices
      .filter((i) => ["emessa", "inviata", "scaduta"].includes(i.status))
      .reduce((sum, i) => sum + i.total_amount, 0),
    paidThisMonth: invoices
      .filter((i) => {
        if (i.status !== "pagata" || !i.payment_date) return false;
        const paymentDate = new Date(i.payment_date);
        const now = new Date();
        return paymentDate.getMonth() === now.getMonth() && paymentDate.getFullYear() === now.getFullYear();
      })
      .reduce((sum, i) => sum + i.total_amount, 0),
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("it-IT", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const handleViewInvoice = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setDetailSheetOpen(true);
  };

  const handleEditInvoice = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setFormDialogOpen(true);
  };

  const handleNewInvoice = () => {
    setSelectedInvoice(null);
    setFormDialogOpen(true);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Fatturazione</h1>
            <p className="text-muted-foreground">
              Gestisci fatture, programmazione e analisi economica
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/fatturazione/genera")}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Genera Fatture
            </Button>
            <Button onClick={handleNewInvoice}>
              <Plus className="w-4 h-4 mr-2" />
              Nuova Fattura
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Fatture Totali</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalInvoices}</div>
              <p className="text-xs text-muted-foreground">
                {stats.draftInvoices} in bozza
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Da Incassare</CardTitle>
              <Euro className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.totalPending)}</div>
              <p className="text-xs text-muted-foreground">
                {stats.pendingPayment} fatture in attesa
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Incassato Mese</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.paidThisMonth)}</div>
              <p className="text-xs text-muted-foreground">
                {format(new Date(), "MMMM yyyy", { locale: it })}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Da Fatturare</CardTitle>
              <Receipt className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{pendingBilling.length}</div>
              <p className="text-xs text-muted-foreground">
                contratti con fatture pendenti
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Alerts for due billings */}
        {dueBillings.length > 0 && (
          <Card className="border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                Fatturazioni Scadute
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Ci sono <strong>{dueBillings.length}</strong> fatturazioni programmate scadute.{" "}
                <Button
                  variant="link"
                  className="p-0 h-auto"
                  onClick={() => navigate("/fatturazione/genera")}
                >
                  Genera ora →
                </Button>
              </p>
            </CardContent>
          </Card>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="fatture" className="gap-2">
              <FileText className="w-4 h-4" />
              Fatture
            </TabsTrigger>
            <TabsTrigger value="eccedenze" className="gap-2">
              <Activity className="w-4 h-4" />
              Eccedenze
              {excessStats.contractsWithExcess > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-xs">
                  {excessStats.contractsWithExcess}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="programmazione" className="gap-2">
              <Calendar className="w-4 h-4" />
              Programmazione
            </TabsTrigger>
          </TabsList>

          {/* Fatture Tab */}
          <TabsContent value="fatture" className="space-y-4">
            {/* Filters */}
            <div className="flex gap-4">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Stato" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutti gli stati</SelectItem>
                  <SelectItem value="review">⚠️ Da revisionare ({reviewCount})</SelectItem>
                  <SelectItem value="bozza">Bozza</SelectItem>
                  <SelectItem value="emessa">Emessa</SelectItem>
                  <SelectItem value="inviata">Inviata</SelectItem>
                  <SelectItem value="pagata">Pagata</SelectItem>
                  <SelectItem value="scaduta">Scaduta</SelectItem>
                  <SelectItem value="annullata">Annullata</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Invoices Table */}
            <Card>
              <CardContent className="p-0">
                {invoicesLoading ? (
                  <div className="p-6 space-y-4">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : filteredInvoices.length === 0 ? (
                  <div className="p-12 text-center">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium">Nessuna fattura</h3>
                    <p className="text-muted-foreground mb-4">
                      Inizia creando la tua prima fattura
                    </p>
                    <Button onClick={handleNewInvoice}>
                      <Plus className="w-4 h-4 mr-2" />
                      Nuova Fattura
                    </Button>
                  </div>
                ) : (
                  <ScrollArea className={isCompact ? "h-[400px]" : ""}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Numero</TableHead>
                          <TableHead>Data</TableHead>
                          <TableHead>Cliente</TableHead>
                          <TableHead>Tipo</TableHead>
                          <TableHead className="text-right">Importo</TableHead>
                          <TableHead>Stato</TableHead>
                          <TableHead className="text-right">Azioni</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredInvoices.map((invoice) => {
                          const status = statusConfig[invoice.status];
                          const StatusIcon = status.icon;
                          return (
                            <TableRow key={invoice.id}>
                              <TableCell className="font-medium">
                                <div className="flex items-center gap-2">
                                  {(invoice as any).erp_document?.document_number || invoice.invoice_number}
                                  {((invoice as any).metadata?.requires_review === true) && (
                                    <Badge
                                      variant="outline"
                                      className="bg-yellow-100 text-yellow-900 border-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300 text-[10px] px-1.5"
                                      title="Bozza auto-generata da copie stimate — verificare prima di emettere"
                                    >
                                      Da revisionare
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                {format(new Date(invoice.invoice_date), "dd/MM/yyyy")}
                              </TableCell>
                              <TableCell>
                                {invoice.client?.company_name || "-"}
                              </TableCell>
                              <TableCell className="capitalize">
                                {invoice.invoice_type.replace("_", " ")}
                              </TableCell>
                              <TableCell className="text-right font-medium">
                                {formatCurrency(invoice.total_amount)}
                              </TableCell>
                              <TableCell>
                                <Badge className={cn("gap-1", status.className)}>
                                  <StatusIcon className="w-3 h-3" />
                                  {status.label}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleViewInvoice(invoice)}
                                    title="Visualizza"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditInvoice(invoice)}
                                    title="Modifica"
                                  >
                                    <FileText className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={async () => {
                                      if (invoice.client) {
                                        const { supabase } = await import("@/integrations/supabase/client");
                                        const { data: lines } = await supabase
                                          .from("invoice_lines")
                                          .select("*")
                                          .eq("invoice_id", invoice.id)
                                          .order("position");
                                        await generateInvoiceWithTemplate(invoice, (lines || []) as any, invoice.client);
                                      } else {
                                        toast.error("Dati cliente mancanti");
                                      }
                                    }}
                                    title="Scarica PDF"
                                  >
                                    <Download className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setDeleteInvoiceTarget(invoice)}
                                    title="Elimina"
                                    className="text-destructive hover:text-destructive"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Eccedenze Tab */}
          <TabsContent value="eccedenze" className="space-y-4">
            <ExcessMonitoringTab />
          </TabsContent>

          {/* Programmazione Tab */}
          <TabsContent value="programmazione" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Contratti da Fatturare</CardTitle>
                <CardDescription>
                  Contratti attivi con fatturazioni pendenti o copie extra non fatturate
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pendingLoading ? (
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : pendingBilling.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-500" />
                    <p>Nessuna fatturazione pendente</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingBilling.map((contract: any) => (
                      <div
                        key={contract.id}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div>
                          <p className="font-medium">{contract.client?.company_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {contract.contract_number} - Canone: {formatCurrency(contract.monthly_fee)}/mese
                          </p>
                          {contract.totalExcessCost > 0 && (
                            <p className="text-sm text-orange-600">
                              + {formatCurrency(contract.totalExcessCost)} copie extra ({contract.unbilledReadingsCount} letture)
                            </p>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            // Pre-fill with this contract
                            setSelectedInvoice(null);
                            setFormDialogOpen(true);
                          }}
                        >
                          Genera Fattura
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialogs */}
      <InvoiceFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        invoice={selectedInvoice}
      />

      <InvoiceDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        invoice={selectedInvoice}
      />

      <GenerateInvoicesDialog
        open={generateDialogOpen}
        onOpenChange={setGenerateDialogOpen}
      />

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteInvoiceTarget} onOpenChange={(open) => !open && setDeleteInvoiceTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina Fattura</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare la fattura <strong>{deleteInvoiceTarget?.invoice_number}</strong>?
              {" "}Le righe associate verranno eliminate e la numerazione delle fatture rimanenti verrà aggiornata automaticamente.
              Questa azione non è reversibile.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteInvoiceTarget) {
                  deleteInvoice.mutate({
                    id: deleteInvoiceTarget.id,
                    companyId: deleteInvoiceTarget.company_id || currentCompany?.id || null,
                  });
                  setDeleteInvoiceTarget(null);
                }
              }}
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
