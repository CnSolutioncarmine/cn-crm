import { useState, useMemo } from "react";
import { useErpDocuments, getDocTypeLabel, type ErpDocumentType } from "@/hooks/useErpDocuments";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useErpDocumentDetail } from "@/hooks/useErpDocuments";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  FileText, Search, Receipt, Truck, CreditCard, Eye, Package,
  Loader2, TrendingUp, TrendingDown, Download, Calendar, ArrowUpRight,
  Hash, AlertCircle, ChevronRight
} from "lucide-react";

const TAB_FILTERS: { label: string; shortLabel: string; value: string; types: ErpDocumentType[]; icon: React.ReactNode }[] = [
  { label: "Tutti", shortLabel: "Tutti", value: "tutti", types: [], icon: <FileText className="w-4 h-4" /> },
  { label: "Fatture Attive", shortLabel: "Fatt. Attive", value: "fatt_attive", types: ["fattura_attiva"], icon: <Receipt className="w-4 h-4" /> },
  { label: "Fatture Passive", shortLabel: "Fatt. Passive", value: "fatt_passive", types: ["fattura_passiva"], icon: <Receipt className="w-4 h-4" /> },
  { label: "DDT Vendita", shortLabel: "DDT Vend.", value: "ddt_vendita", types: ["ddt_vendita"], icon: <Truck className="w-4 h-4" /> },
  { label: "DDT Carico", shortLabel: "DDT Carico", value: "ddt_carico", types: ["ddt_carico"], icon: <Package className="w-4 h-4" /> },
  { label: "DDT Noleggio/Visione", shortLabel: "DDT Nol.", value: "ddt_noleggio", types: ["ddt_noleggio", "ddt_visione"], icon: <Truck className="w-4 h-4" /> },
  { label: "Note Credito", shortLabel: "NC", value: "nc", types: ["nota_credito", "nota_credito_cliente"], icon: <CreditCard className="w-4 h-4" /> },
];

function formatCurrency(val: number | null | undefined) {
  if (!val) return "€ 0,00";
  return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(val);
}

function formatDate(d: string | null | undefined) {
  if (!d) return "-";
  try { return format(new Date(d), "dd/MM/yyyy", { locale: it }); } catch { return d; }
}

function formatDateShort(d: string | null | undefined) {
  if (!d) return "-";
  try { return format(new Date(d), "dd MMM yy", { locale: it }); } catch { return d; }
}

function DocStatusBadge({ status }: { status: string }) {
  const config: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
    fatturato: { variant: "default", label: "Fatturato" },
    da_fatturare: { variant: "secondary", label: "Da fatturare" },
    pagato: { variant: "default", label: "Pagato" },
    parziale: { variant: "outline", label: "Parziale" },
  };
  const c = config[status] || { variant: "outline", label: status };
  return <Badge variant={c.variant} className="text-[10px] font-medium">{c.label}</Badge>;
}

function getYearOptions() {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: currentYear - 2014 }, (_, i) => currentYear - i);
}

export default function DocumentiERP() {
  const [activeTab, setActiveTab] = useState("tutti");
  const [search, setSearch] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>("tutti");
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);

  const activeFilter = TAB_FILTERS.find(t => t.value === activeTab);
  const docTypes = activeFilter?.types.length ? activeFilter.types : undefined;
  const { data: documents, isLoading } = useErpDocuments(docTypes);

  const filtered = useMemo(() => {
    return (documents || []).filter(doc => {
      if (selectedYear !== "tutti") {
        const docYear = doc.document_date ? new Date(doc.document_date).getFullYear().toString() : "";
        if (docYear !== selectedYear) return false;
      }
      if (!search) return true;
      const s = search.toLowerCase();
      return (
        doc.document_number?.toLowerCase().includes(s) ||
        (doc as any).client?.company_name?.toLowerCase().includes(s) ||
        doc.causale_description?.toLowerCase().includes(s) ||
        doc.notes?.toLowerCase().includes(s)
      );
    });
  }, [documents, search, selectedYear]);

  const stats = useMemo(() => {
    const totaleVendite = filtered.filter(d => d.document_type === 'fattura_attiva').reduce((sum, d) => sum + (d.total_amount || 0), 0);
    const totaleAcquisti = filtered.filter(d => d.document_type === 'fattura_passiva').reduce((sum, d) => sum + (d.total_amount || 0), 0);
    const totaleDDT = filtered.filter(d => ['ddt_vendita', 'ddt_noleggio', 'ddt_visione'].includes(d.document_type)).reduce((sum, d) => sum + (d.total_amount || 0), 0);
    const ddtDaFatturare = filtered.filter(d => ['ddt_vendita', 'ddt_noleggio', 'ddt_visione'].includes(d.document_type) && d.erp_flfatt !== 'S').length;
    const countFattAttive = filtered.filter(d => d.document_type === 'fattura_attiva').length;
    const countFattPassive = filtered.filter(d => d.document_type === 'fattura_passiva').length;
    return { totaleVendite, totaleAcquisti, totaleDDT, ddtDaFatturare, countFattAttive, countFattPassive };
  }, [filtered]);

  const exportCSV = () => {
    if (!filtered.length) return;
    const headers = ["Numero", "Data", "Tipo", "Cliente", "Causale", "Imponibile", "IVA", "Totale", "Stato"];
    const rows = filtered.map(doc => [
      doc.document_number, doc.document_date || "", getDocTypeLabel(doc.document_type),
      (doc as any).client?.company_name || "", doc.causale_description || "",
      doc.taxable_amount?.toString() || "0", doc.vat_amount?.toString() || "0",
      doc.total_amount?.toString() || "0", doc.status,
    ]);
    const csvContent = [headers, ...rows].map(r => r.map(c => `"${(c || "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `documenti_erp_${selectedYear !== "tutti" ? selectedYear : "tutti"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statCards = [
    {
      label: "Vendite",
      value: formatCurrency(stats.totaleVendite),
      count: stats.countFattAttive,
      icon: TrendingUp,
      className: "from-emerald-500/10 to-emerald-500/5 border-emerald-500/20",
      iconColor: "text-emerald-600",
    },
    {
      label: "Acquisti",
      value: formatCurrency(stats.totaleAcquisti),
      count: stats.countFattPassive,
      icon: TrendingDown,
      className: "from-destructive/10 to-destructive/5 border-destructive/20",
      iconColor: "text-destructive",
    },
    {
      label: "Totale DDT",
      value: formatCurrency(stats.totaleDDT),
      icon: Truck,
      className: "from-blue-500/10 to-blue-500/5 border-blue-500/20",
      iconColor: "text-blue-600",
    },
    {
      label: "DDT da Fatturare",
      value: stats.ddtDaFatturare.toString(),
      icon: AlertCircle,
      className: stats.ddtDaFatturare > 0 
        ? "from-amber-500/10 to-amber-500/5 border-amber-500/20" 
        : "from-muted/50 to-muted/30 border-border",
      iconColor: stats.ddtDaFatturare > 0 ? "text-amber-600" : "text-muted-foreground",
    },
  ];

  return (
    <div className="space-y-5 pb-24">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <Card key={s.label} className={`bg-gradient-to-br ${s.className} border shadow-sm hover:shadow-md transition-shadow`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{s.label}</p>
                  <p className="text-lg sm:text-xl font-bold tracking-tight">{s.value}</p>
                  {s.count !== undefined && (
                    <p className="text-[11px] text-muted-foreground">{s.count} documenti</p>
                  )}
                </div>
                <div className={`p-2 rounded-lg bg-background/60 ${s.iconColor}`}>
                  <s.icon className="w-4 h-4" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <div className="sticky top-0 z-20 bg-background/95 backdrop-blur-sm pb-3 -mx-1 px-1 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <div className="relative flex-1 w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per numero, cliente, causale..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9 bg-background"
            />
          </div>
          <div className="flex gap-2 items-center">
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[130px] h-9 bg-background">
                <Calendar className="w-3.5 h-3.5 mr-1.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tutti">Tutti gli anni</SelectItem>
                {getYearOptions().map(y => (
                  <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={exportCSV} className="h-9 gap-1.5" disabled={!filtered.length}>
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <ScrollArea className="w-full">
            <TabsList className="h-auto p-1 bg-muted/50 w-max">
              {TAB_FILTERS.map(t => (
                <TabsTrigger key={t.value} value={t.value} className="gap-1.5 text-xs data-[state=active]:shadow-sm px-3 py-1.5">
                  {t.icon}
                  <span className="hidden md:inline">{t.label}</span>
                  <span className="md:hidden">{t.shortLabel}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </ScrollArea>
        </Tabs>
      </div>

      {/* Table Card */}
      <Card className="shadow-sm">
        <CardContent className="p-0">
          {/* Results header */}
          <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/20 sticky top-0 z-10">
            <div className="flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-sm font-medium">{filtered.length} documenti</span>
              {search && <Badge variant="secondary" className="text-[10px]">filtrati</Badge>}
            </div>
            <span className="text-sm font-semibold">
              {formatCurrency(filtered.reduce((sum, d) => sum + (d.total_amount || 0), 0))}
            </span>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Caricamento documenti...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-2">
              <FileText className="h-10 w-10 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Nessun documento trovato</p>
              {search && <p className="text-xs text-muted-foreground">Prova a modificare i filtri di ricerca</p>}
            </div>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted/50 shadow-[0_1px_0_0] shadow-border">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="font-semibold text-xs">Documento</TableHead>
                    <TableHead className="font-semibold text-xs hidden sm:table-cell">Tipo</TableHead>
                    <TableHead className="font-semibold text-xs">Cliente</TableHead>
                    <TableHead className="font-semibold text-xs hidden lg:table-cell">Causale</TableHead>
                    <TableHead className="font-semibold text-xs text-right">Totale</TableHead>
                    <TableHead className="font-semibold text-xs hidden sm:table-cell text-center">Stato</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((doc) => (
                    <TableRow
                      key={doc.id}
                      className="cursor-pointer group transition-colors hover:bg-accent/40"
                      onClick={() => setSelectedDocId(doc.id)}
                    >
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-mono text-sm font-semibold">{doc.document_number}</p>
                          <p className="text-[11px] text-muted-foreground">{formatDateShort(doc.document_date)}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant="outline" className="text-[10px] font-normal">{getDocTypeLabel(doc.document_type)}</Badge>
                      </TableCell>
                      <TableCell className="max-w-[140px] sm:max-w-[220px]">
                        <p className="text-sm truncate">{(doc as any).client?.company_name || "—"}</p>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground max-w-[180px]">
                        <p className="text-xs truncate">{doc.causale_description}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="font-semibold text-sm tabular-nums">{formatCurrency(doc.total_amount)}</p>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-center">
                        <DocStatusBadge status={doc.status} />
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-foreground transition-colors" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ErpDocumentDetailDialog documentId={selectedDocId} onClose={() => setSelectedDocId(null)} />
    </div>
  );
}

function ErpDocumentDetailDialog({ documentId, onClose }: { documentId: string | null; onClose: () => void }) {
  const { data: doc, isLoading } = useErpDocumentDetail(documentId || undefined);

  return (
    <Dialog open={!!documentId} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto p-0">
        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : doc ? (
          <>
            {/* Header */}
            <div className="bg-gradient-to-r from-primary/5 to-accent/30 px-6 py-5 border-b">
              <DialogHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <DialogTitle className="text-xl font-bold tracking-tight flex items-center gap-2">
                      {doc.document_number}
                    </DialogTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">{getDocTypeLabel(doc.document_type)}</Badge>
                      <DocStatusBadge status={doc.status} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl font-bold tracking-tight">{formatCurrency(doc.total_amount)}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(doc.document_date)}</p>
                  </div>
                </div>
              </DialogHeader>
            </div>

            <div className="px-6 py-5 space-y-5">
              {/* Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: "Cliente", value: doc.client?.company_name || "—" },
                  { label: "Causale", value: doc.causale_description || "—" },
                  { label: "Riferimento", value: doc.erp_riferimento || "—" },
                  { label: "Scadenza Pag.", value: formatDate(doc.payment_date) },
                  ...(doc.paid_amount > 0 ? [{ label: "Pagato", value: formatCurrency(doc.paid_amount) }] : []),
                ].map((item, i) => (
                  <div key={i} className="space-y-0.5">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{item.label}</p>
                    <p className="text-sm font-medium">{item.value}</p>
                  </div>
                ))}
              </div>

              <Separator />

              {/* Lines */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Righe documento</h3>
                  <Badge variant="secondary" className="text-[10px]">{doc.lines?.length || 0} righe</Badge>
                </div>
                {doc.lines && doc.lines.length > 0 ? (
                  <div className="border rounded-lg overflow-hidden">
                    <ScrollArea className="max-h-[280px]">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableHead className="text-xs font-semibold w-10">#</TableHead>
                            <TableHead className="text-xs font-semibold">Codice</TableHead>
                            <TableHead className="text-xs font-semibold">Descrizione</TableHead>
                            <TableHead className="text-xs font-semibold text-right">Qta</TableHead>
                            <TableHead className="text-xs font-semibold text-right">Prezzo</TableHead>
                            <TableHead className="text-xs font-semibold text-right">Totale</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {doc.lines.map((line: any, i: number) => (
                            <TableRow key={line.id} className={i % 2 === 0 ? "" : "bg-muted/10"}>
                              <TableCell className="text-[11px] text-muted-foreground">{line.erp_riga}</TableCell>
                              <TableCell className="font-mono text-xs">{line.product_code}</TableCell>
                              <TableCell className="text-sm max-w-[200px] truncate">{line.description}</TableCell>
                              <TableCell className="text-right text-sm tabular-nums">{line.quantity} <span className="text-muted-foreground text-[10px]">{line.unit_of_measure}</span></TableCell>
                              <TableCell className="text-right text-sm tabular-nums">{formatCurrency(line.unit_price)}</TableCell>
                              <TableCell className="text-right font-semibold text-sm tabular-nums">{formatCurrency(line.line_total)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground text-sm border rounded-lg bg-muted/10">
                    Nessuna riga presente
                  </div>
                )}
              </div>

              {/* Totals */}
              <div className="flex justify-end">
                <div className="bg-muted/30 rounded-lg p-4 w-72 space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Imponibile</span>
                    <span className="tabular-nums">{formatCurrency(doc.taxable_amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IVA</span>
                    <span className="tabular-nums">{formatCurrency(doc.vat_amount)}</span>
                  </div>
                  <Separator className="my-1.5" />
                  <div className="flex justify-between font-bold text-base">
                    <span>Totale</span>
                    <span className="tabular-nums">{formatCurrency(doc.total_amount)}</span>
                  </div>
                  {doc.paid_amount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Pagato</span>
                      <span className="tabular-nums">{formatCurrency(doc.paid_amount)}</span>
                    </div>
                  )}
                </div>
              </div>

              {doc.notes && (
                <div className="bg-muted/20 rounded-lg p-3 border border-border/50">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">Note</p>
                  <p className="text-sm">{doc.notes}</p>
                </div>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
