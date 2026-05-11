import { useState, useMemo, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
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
import {
  Plus,
  Globe,
  Loader2,
  TrendingUp,
  Clock,
  CheckCircle2,
  FileText,
  LayoutGrid,
  List,
  Euro,
  Package,
  BookOpen,
  Megaphone,
  Server,
  PieChart,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isAfter, isBefore, startOfDay } from "date-fns";
import { toast } from "sonner";
import {
  useWebsiteQuotes,
  useSendWebsiteQuote,
  useAcceptWebsiteQuote,
  useRejectWebsiteQuote,
  useDeleteWebsiteQuote,
  type WebsiteQuote,
} from "@/hooks/useWebsiteQuotes";
import { WebsiteQuoteFormDialog } from "@/components/website/WebsiteQuoteFormDialog";
import { WebsiteQuoteDetailSheet } from "@/components/website/WebsiteQuoteDetailSheet";
import { WebsiteQuoteFilters, type QuoteFilters } from "@/components/website/WebsiteQuoteFilters";
import { WebsiteQuoteCard } from "@/components/website/WebsiteQuoteCard";
import { ItemTemplatesList } from "@/components/website/ItemTemplatesList";
import { ServiceCatalogList } from "@/components/website/ServiceCatalogList";
import { quoteTypeConfig, quoteGroupConfig, getQuoteTypeGroup } from "@/lib/quoteTypeConfig";
import { generateWebsiteQuotePDF } from "@/lib/websiteQuotePdfGenerator";
import { syncQuoteTotals } from "@/hooks/useWebsiteQuoteTotalsSync";
import { cn } from "@/lib/utils";

export default function PreventiviWeb() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const syncedTotalsRef = useRef<Set<string>>(new Set());

  const { data: quotes = [], isLoading } = useWebsiteQuotes();
  const sendQuote = useSendWebsiteQuote();
  const acceptQuote = useAcceptWebsiteQuote();
  const rejectQuote = useRejectWebsiteQuote();
  const deleteQuote = useDeleteWebsiteQuote();

  const [mainTab, setMainTab] = useState<"quotes" | "templates" | "catalog">("quotes");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<WebsiteQuote | null>(null);
  const [detailQuote, setDetailQuote] = useState<WebsiteQuote | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [quoteToDelete, setQuoteToDelete] = useState<string | null>(null);

  const [filters, setFilters] = useState<QuoteFilters>({
    search: "",
    status: "all",
    websiteType: "all",
    package: "all",
    dateFrom: undefined,
    dateTo: undefined,
    sortBy: "created_at",
    sortOrder: "desc",
  });

  // Fix legacy quotes: se esistono voci ma il totale salvato è 0, ricalcola e aggiorna in background.
  useEffect(() => {
    const candidates = quotes.filter(
      (q) => Number(q.price) === 0 && !syncedTotalsRef.current.has(q.id)
    );
    if (candidates.length === 0) return;

    candidates.forEach((q) => syncedTotalsRef.current.add(q.id));

    void (async () => {
      await Promise.allSettled(candidates.map((q) => syncQuoteTotals(q.id)));
      queryClient.invalidateQueries({ queryKey: ["website-quotes"] });
    })();
  }, [quotes, queryClient]);

  // Calculate active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.status !== "all") count++;
    if (filters.websiteType !== "all") count++;
    if (filters.package !== "all") count++;
    if (filters.dateFrom) count++;
    if (filters.dateTo) count++;
    return count;
  }, [filters]);

  // Filter and sort quotes
  const filteredQuotes = useMemo(() => {
    let result = [...quotes];

    // Search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(
        (q) =>
          q.quote_number.toLowerCase().includes(searchLower) ||
          q.clients?.company_name?.toLowerCase().includes(searchLower) ||
          (q.clients as any)?.business_sign?.toLowerCase().includes(searchLower)
      );
    }

    // Status filter
    if (filters.status !== "all") {
      result = result.filter((q) => q.status === filters.status);
    }

    // Website type filter
    if (filters.websiteType !== "all") {
      result = result.filter((q) => q.website_type === filters.websiteType);
    }

    // Package filter
    if (filters.package !== "all") {
      result = result.filter((q) => q.package === filters.package);
    }

    // Date range filter
    if (filters.dateFrom) {
      result = result.filter((q) =>
        isAfter(new Date(q.created_at), startOfDay(filters.dateFrom!))
      );
    }
    if (filters.dateTo) {
      result = result.filter((q) =>
        isBefore(new Date(q.created_at), startOfDay(filters.dateTo!))
      );
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;
      switch (filters.sortBy) {
        case "price":
          comparison = Number(a.price) - Number(b.price);
          break;
        case "quote_number":
          comparison = a.quote_number.localeCompare(b.quote_number);
          break;
        default:
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      return filters.sortOrder === "desc" ? -comparison : comparison;
    });

    return result;
  }, [quotes, filters]);

  // Stats con breakdown per gruppo
  const stats = useMemo(() => {
    const total = quotes.length;
    const pending = quotes.filter((q) => q.status === "inviato").length;
    const accepted = quotes.filter((q) => q.status === "accettato" || q.status === "progetto").length;
    const totalValue = quotes.reduce((sum, q) => sum + Number(q.price), 0);
    const acceptedValue = quotes
      .filter((q) => q.status === "accettato" || q.status === "progetto")
      .reduce((sum, q) => sum + Number(q.price), 0);
    const conversionRate = total > 0 ? Math.round((accepted / total) * 100) : 0;

    // Stats per gruppo
    const byGroup = {
      web: quotes.filter((q) => getQuoteTypeGroup(q.website_type) === "web"),
      marketing: quotes.filter((q) => getQuoteTypeGroup(q.website_type) === "marketing"),
      servizi: quotes.filter((q) => getQuoteTypeGroup(q.website_type) === "servizi"),
    };

    const groupStats = {
      web: {
        count: byGroup.web.length,
        value: byGroup.web.reduce((sum, q) => sum + Number(q.price), 0),
      },
      marketing: {
        count: byGroup.marketing.length,
        value: byGroup.marketing.reduce((sum, q) => sum + Number(q.price), 0),
      },
      servizi: {
        count: byGroup.servizi.length,
        value: byGroup.servizi.reduce((sum, q) => sum + Number(q.price), 0),
      },
    };

    return { total, pending, accepted, totalValue, acceptedValue, conversionRate, groupStats };
  }, [quotes]);

  const handleView = (quote: WebsiteQuote) => {
    setDetailQuote(quote);
    setDetailOpen(true);
  };

  const handleEdit = (quote: WebsiteQuote) => {
    setDetailOpen(false);
    setEditingQuote(quote);
    setDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setQuoteToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (quoteToDelete) {
      await deleteQuote.mutateAsync(quoteToDelete);
      setDeleteConfirmOpen(false);
      setQuoteToDelete(null);
      setDetailOpen(false);
    }
  };

  const handleSend = async (id: string) => {
    await sendQuote.mutateAsync(id);
    setDetailOpen(false);
  };

  const handleAccept = async (id: string) => {
    await acceptQuote.mutateAsync(id);
    setDetailOpen(false);
  };

  const handleReject = async (id: string) => {
    await rejectQuote.mutateAsync({ id });
    setDetailOpen(false);
  };

  const handleGoToProject = () => {
    setDetailOpen(false);
    navigate("/progetti-web");
  };

  const handleDownloadPdf = async (quote: WebsiteQuote) => {
    try {
      // Fetch items for this quote
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: items } = await supabase
        .from('website_quote_items')
        .select('*')
        .eq('quote_id', quote.id)
        .order('sort_order', { ascending: true });
      
      // Type assertion since we know the data matches our interface
      const typedItems = (items || []) as import("@/hooks/useWebsiteQuoteItems").WebsiteQuoteItem[];
      await generateWebsiteQuotePDF(quote, typedItems);
      toast.success("PDF generato con successo");
    } catch (error) {
      console.error("Errore generazione PDF:", error);
      toast.error("Errore nella generazione del PDF");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <Globe className="h-6 w-6 md:h-7 md:w-7 text-primary" />
            </div>
            Preventivi Servizi Web
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Gestisci preventivi per siti web, marketing, hosting, domini e sponsorizzate
          </p>
        </div>
        {mainTab === "quotes" && (
          <Button
            size="lg"
            className="shadow-lg"
            onClick={() => {
              setEditingQuote(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-2 h-5 w-5" />
            <span className="hidden sm:inline">Nuovo Preventivo</span>
            <span className="sm:hidden">Nuovo</span>
          </Button>
        )}
      </div>

      {/* Main Tabs */}
      <Tabs value={mainTab} onValueChange={(v) => setMainTab(v as "quotes" | "templates" | "catalog")}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="quotes" className="flex-1 sm:flex-none gap-2">
            <FileText className="h-4 w-4" />
            <span className="hidden sm:inline">Preventivi</span>
            <span className="sm:hidden">Prev.</span>
          </TabsTrigger>
          <TabsTrigger value="catalog" className="flex-1 sm:flex-none gap-2">
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">Catalogo Servizi</span>
            <span className="sm:hidden">Catalogo</span>
          </TabsTrigger>
          <TabsTrigger value="templates" className="flex-1 sm:flex-none gap-2">
            <Package className="h-4 w-4" />
            <span className="hidden sm:inline">Template Voci</span>
            <span className="sm:hidden">Template</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="quotes" className="mt-6 space-y-6">
      {/* Stats Grid - Prima riga: Principali */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-primary/10 to-transparent rounded-bl-full" />
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              Totale Preventivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Valore: €{stats.totalValue.toLocaleString("it-IT")}
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-500/10 to-transparent rounded-bl-full" />
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              In Attesa
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">{stats.pending}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Preventivi inviati da confermare
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-500/10 to-transparent rounded-bl-full" />
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Accettati
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">{stats.accepted}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Valore: €{stats.acceptedValue.toLocaleString("it-IT")}
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Tasso Conversione
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">{stats.conversionRate}%</div>
            <div className="mt-2 h-2 bg-primary/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${stats.conversionRate}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats Grid - Seconda riga: Per Categoria */}
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.entries(quoteGroupConfig) as [keyof typeof quoteGroupConfig, typeof quoteGroupConfig.web][]).map(
          ([key, group]) => {
            const GroupIcon = group.icon;
            const groupStat = stats.groupStats[key];
            return (
              <Card
                key={key}
                className={cn(
                  "relative overflow-hidden border-l-4 transition-all hover:shadow-md cursor-pointer",
                  `border-l-${key === "web" ? "blue" : key === "marketing" ? "pink" : "emerald"}-500`
                )}
                style={{
                  borderLeftColor:
                    key === "web"
                      ? "rgb(59 130 246)"
                      : key === "marketing"
                      ? "rgb(236 72 153)"
                      : "rgb(16 185 129)",
                }}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    websiteType:
                      prev.websiteType === key ? "all" : key,
                  }))
                }
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={cn("p-2 rounded-lg", group.bgColor)}>
                        <GroupIcon className={cn("h-5 w-5", group.color)} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{group.label}</p>
                        <p className="text-2xl font-bold">{groupStat.count}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Valore</p>
                      <p className={cn("text-lg font-semibold", group.color)}>
                        €{groupStat.value.toLocaleString("it-IT")}
                      </p>
                    </div>
                  </div>
                  {/* Mini progress bar */}
                  {stats.total > 0 && (
                    <div className="mt-3 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn("h-full rounded-full bg-gradient-to-r", group.gradient)}
                        style={{
                          width: `${(groupStat.count / stats.total) * 100}%`,
                        }}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          }
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <WebsiteQuoteFilters
            filters={filters}
            onFiltersChange={setFilters}
            activeFiltersCount={activeFiltersCount}
          />
        </CardContent>
      </Card>

      {/* View Toggle & Results */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {filteredQuotes.length} preventiv{filteredQuotes.length === 1 ? "o" : "i"} trovat{filteredQuotes.length === 1 ? "o" : "i"}
        </p>
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "grid" | "list")}>
          <TabsList className="h-9">
            <TabsTrigger value="grid" className="gap-1.5 px-3">
              <LayoutGrid className="h-4 w-4" />
              <span className="hidden sm:inline">Griglia</span>
            </TabsTrigger>
            <TabsTrigger value="list" className="gap-1.5 px-3">
              <List className="h-4 w-4" />
              <span className="hidden sm:inline">Lista</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
        </div>
      ) : filteredQuotes.length === 0 ? (
        <Card className="py-16">
          <div className="text-center">
            <Globe className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun preventivo trovato</h3>
            <p className="text-muted-foreground mb-6">
              {activeFiltersCount > 0
                ? "Prova a modificare i filtri di ricerca"
                : "Inizia creando il tuo primo preventivo per un sito web"}
            </p>
            {activeFiltersCount === 0 && (
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Crea Preventivo
              </Button>
            )}
          </div>
        </Card>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredQuotes.map((quote) => (
            <WebsiteQuoteCard
              key={quote.id}
              quote={quote}
              onView={handleView}
              onEdit={handleEdit}
              onSend={handleSend}
              onAccept={handleAccept}
              onReject={handleReject}
              onDelete={handleDelete}
              onGoToProject={handleGoToProject}
              onDownloadPdf={handleDownloadPdf}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {filteredQuotes.map((quote) => (
                <div
                  key={quote.id}
                  className="flex items-center justify-between p-4 hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => handleView(quote)}
                >
                  <div className="flex items-center gap-4">
                    <div className="font-mono text-sm text-muted-foreground w-32">
                      {quote.quote_number}
                    </div>
                    <div>
                      <p className="font-medium">{quote.clients?.company_name || "Cliente"}</p>
                      <p className="text-sm text-muted-foreground capitalize">
                        {quote.website_type.replace("_", " ")} • {quote.package}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="font-bold">€{Number(quote.price).toLocaleString("it-IT")}</p>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        quote.status === "accettato" || quote.status === "progetto"
                          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                          : quote.status === "inviato"
                          ? "bg-amber-100 text-amber-700 border-amber-200"
                          : quote.status === "rifiutato"
                          ? "bg-red-100 text-red-700 border-red-200"
                          : ""
                      )}
                    >
                      {quote.status === "progetto" ? "In Progetto" : quote.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

        </TabsContent>

        <TabsContent value="catalog" className="mt-6">
          <ServiceCatalogList />
        </TabsContent>

        <TabsContent value="templates" className="mt-6">
          <ItemTemplatesList />
        </TabsContent>
      </Tabs>

      {/* Form Dialog */}
      <WebsiteQuoteFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        quote={editingQuote}
      />

      {/* Detail Sheet */}
      <WebsiteQuoteDetailSheet
        quote={detailQuote}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={handleEdit}
        onSend={handleSend}
        onAccept={handleAccept}
        onReject={handleReject}
        onDelete={handleDelete}
        onGoToProject={handleGoToProject}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo preventivo? L'azione non può essere annullata.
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
    </div>
  );
}
