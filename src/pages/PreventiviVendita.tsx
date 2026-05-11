import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useClients } from "@/hooks/useClients";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Plus, 
  Search, 
  FileText, 
  Send, 
  CheckCircle, 
  XCircle,
  Clock,
  Euro,
  MoreHorizontal,
  Trash2,
  Eye,
  Loader2,
  Edit,
  Phone,
  Mail,
  Download,
  Printer
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { 
  useSalesQuotes, 
  useCreateSalesQuote,
  useUpdateSalesQuote, 
  useUpdateSalesQuoteStatus,
  useDeleteSalesQuote,
  type SalesQuote,
  type QuoteStatus 
} from "@/hooks/useSalesQuotes";
import { 
  useCreateSalesQuoteItem,
  useUpdateSalesQuoteItem,
  useDeleteSalesQuoteItem 
} from "@/hooks/useSalesQuoteItems";
import { supabase } from "@/integrations/supabase/client";
import { generatePreventivoPdf, type PreventivoData, type PreventivoLine } from "@/lib/preventivoPdfGenerator";
import { useCompanyContext } from "@/contexts/CompanyContext";
import SalesQuoteFormDialog from "@/components/preventivi/SalesQuoteFormDialog";
import QuoteItemsList from "@/components/preventivi/QuoteItemsList";

const statusConfig: Record<QuoteStatus, { label: string; icon: React.ElementType; className: string }> = {
  bozza: { label: "Bozza", icon: Clock, className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
  inviato: { label: "Inviato", icon: Send, className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  accettato: { label: "Accettato", icon: CheckCircle, className: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  rifiutato: { label: "Rifiutato", icon: XCircle, className: "bg-red-500/10 text-red-500 border-red-500/20" },
};

const brands = ["Konica Minolta", "Xerox", "Ricoh", "Canon", "HP", "Kyocera", "Brother", "Epson", "Sharp", "Toshiba"];

export default function PreventiviVendita() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<SalesQuote | null>(null);
  const [detailQuote, setDetailQuote] = useState<SalesQuote | null>(null);
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { currentCompany } = useCompanyContext();

  const { data: quotes = [], isLoading } = useSalesQuotes();
  const { data: clients = [] } = useClients();
  const createQuote = useCreateSalesQuote();
  const updateQuote = useUpdateSalesQuote();
  const updateStatus = useUpdateSalesQuoteStatus();
  const deleteQuote = useDeleteSalesQuote();
  const createItem = useCreateSalesQuoteItem();
  const updateItem = useUpdateSalesQuoteItem();
  const deleteItemMutation = useDeleteSalesQuoteItem();

  const [formData, setFormData] = useState({
    client_id: "",
    client_name: "",
    client_email: "",
    client_phone: "",
    client_address: "",
    brand: "",
    model: "",
    machine_type: "colore" as const,
    machine_condition: "nuovo" as const,
    list_price: 0,
    discount_percentage: 0,
    final_price: 0,
    installation_included: true,
    training_included: false,
    warranty_months: 12,
    old_machine_pickup: false,
    old_machine_brand: "",
    old_machine_model: "",
    old_machine_value: 0,
    notes: "",
    valid_days: 30,
  });

  const filteredQuotes = quotes.filter((quote) => {
    const matchesSearch = 
      quote.quote_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      quote.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      quote.model.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || quote.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const stats = {
    totali: quotes.length,
    bozze: quotes.filter(p => p.status === "bozza").length,
    inviati: quotes.filter(p => p.status === "inviato").length,
    valoreTotale: quotes.filter(p => p.status === "accettato").reduce((acc, p) => acc + Number(p.final_price), 0),
  };

  const handleClientSelect = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    if (client) {
      setFormData(prev => ({
        ...prev,
        client_id: clientId,
        client_name: client.company_name,
        client_email: client.admin_contact_email || "",
        client_phone: client.admin_contact_phone || "",
        client_address: client.installation_address || client.legal_address || "",
      }));
    }
  };

  const calculateFinalPrice = () => {
    const discount = formData.list_price * (formData.discount_percentage / 100);
    const tradeIn = formData.old_machine_pickup ? formData.old_machine_value : 0;
    return formData.list_price - discount - tradeIn;
  };

  const handleSaveQuote = async (data: any) => {
    const quotePayload = {
      client_id: data.client_id || null,
      client_name: data.client_name,
      client_email: data.client_email || null,
      client_phone: data.client_phone || null,
      client_address: data.client_address || null,
      brand: data.brand,
      model: data.model,
      machine_type: data.machine_type || "colore",
      machine_condition: data.machine_condition || "nuovo",
      list_price: data.list_price,
      discount_percentage: data.discount_percentage || 0,
      discount_amount: data.discount_amount || 0,
      final_price: data.final_price,
      installation_included: data.installation_included ?? true,
      training_included: data.training_included ?? false,
      warranty_months: data.warranty_months || 12,
      old_machine_pickup: data.old_machine_pickup ?? false,
      old_machine_brand: data.old_machine_brand || null,
      old_machine_model: data.old_machine_model || null,
      old_machine_value: data.old_machine_value || 0,
      notes: data.notes || null,
      valid_days: data.valid_days || 30,
    };

    try {
      if (data.id) {
        // Aggiornamento preventivo esistente
        await updateQuote.mutateAsync({ id: data.id, ...quotePayload });
        
        // Gestisci gli items
        if (data.items && data.items.length > 0) {
          for (const item of data.items) {
            if (item.id?.startsWith('temp-')) {
              // Nuovo item
              await createItem.mutateAsync({ ...item, quote_id: data.id, id: undefined });
            } else {
              // Item esistente - aggiorna
              await updateItem.mutateAsync({ ...item, quote_id: data.id });
            }
          }
        }
        setEditingQuote(null);
      } else {
        // Creazione nuovo preventivo
        const newQuote = await createQuote.mutateAsync(quotePayload);
        
        // Salva gli items
        if (data.items && data.items.length > 0) {
          for (const item of data.items) {
            await createItem.mutateAsync({ ...item, quote_id: newQuote.id, id: undefined });
          }
        }
      }
      setFormOpen(false);
    } catch (error) {
      console.error("Errore salvataggio preventivo:", error);
      toast.error("Errore nel salvataggio del preventivo");
    }
  };

  const handleEditQuote = (quote: SalesQuote) => {
    setEditingQuote(quote);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalPrice = calculateFinalPrice();
    createQuote.mutate({
      ...formData,
      final_price: finalPrice,
      discount_amount: formData.list_price * (formData.discount_percentage / 100),
    });
    setFormOpen(false);
    setFormData({
      client_id: "",
      client_name: "",
      client_email: "",
      client_phone: "",
      client_address: "",
      brand: "",
      model: "",
      machine_type: "colore",
      machine_condition: "nuovo",
      list_price: 0,
      discount_percentage: 0,
      final_price: 0,
      installation_included: true,
      training_included: false,
      warranty_months: 12,
      old_machine_pickup: false,
      old_machine_brand: "",
      old_machine_model: "",
      old_machine_value: 0,
      notes: "",
      valid_days: 30,
    });
  };

  const handleStatusChange = (quote: SalesQuote, newStatus: QuoteStatus) => {
    updateStatus.mutate({ id: quote.id, status: newStatus });
  };

  const handleDelete = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo preventivo?")) {
      deleteQuote.mutate(id);
    }
  };

  const handleGeneratePDF = async (quote: SalesQuote) => {
    try {
      // Fetch quote items
      const { data: quoteItems } = await supabase
        .from("sales_quote_items")
        .select("*")
        .eq("quote_id", quote.id);

      // Fetch machine models for images/specs
      const { data: machineModels } = await supabase
        .from("machine_models")
        .select("id, brand, model, full_name, image_url, quote_description, quote_specs_summary");

      const { data: products } = await supabase
        .from("products")
        .select("brand, model, name, image_url, description");

      const normalize = (s?: string | null) => (s || "").trim().toLowerCase();

      const lines: PreventivoLine[] = (quoteItems || []).map(item => {
        const matchingModel = machineModels?.find((mm) => {
          const itemModel = normalize(item.model);
          const mmModel = normalize(mm.model);
          const mmFullName = normalize(mm.full_name);
          const modelMatch = mmModel === itemModel || mmFullName === itemModel || 
            itemModel.includes(mmModel) || mmModel.includes(itemModel) ||
            normalize(`${mm.brand} ${mm.model}`) === itemModel;
          const brandOk = !normalize(item.brand) || normalize(mm.brand) === normalize(item.brand) || itemModel.startsWith(normalize(mm.brand));
          return brandOk && modelMatch;
        });

        const matchingProduct = products?.find((p) => {
          const brandOk = !normalize(item.brand) || normalize(p.brand) === normalize(item.brand);
          return brandOk && (normalize(p.model) === normalize(item.model) || normalize(p.name) === normalize(item.model));
        });

        return {
          description: [item.brand, item.model].filter(Boolean).join(' ') || 'Prodotto',
          importo_rata: Number(item.final_price) || Number(item.list_price) || 0,
          quantita: item.quantity || 1,
          totale: (Number(item.final_price) || Number(item.list_price) || 0) * (item.quantity || 1),
          model_id: matchingModel?.id || undefined,
          image_url: matchingModel?.image_url || matchingProduct?.image_url || undefined,
          model_description: matchingModel?.quote_description || matchingProduct?.description || item.description || undefined,
          quote_specs_summary: matchingModel?.quote_specs_summary || undefined,
          sconto: Number(item.discount_percentage) || 0,
          list_price: Number(item.list_price) || 0,
          product_category: item.product_category || undefined,
        };
      });

      // If no items, build a single line from the quote itself
      if (lines.length === 0) {
        lines.push({
          description: `${quote.brand} ${quote.model}`,
          importo_rata: Number(quote.final_price) || 0,
          quantita: 1,
          totale: Number(quote.final_price) || 0,
          sconto: Number(quote.discount_percentage) || 0,
        });
      }

      // Load per-line services
      try {
        const { data: quoteServices } = await supabase
          .from("sales_quote_services")
          .select("service_id, included, line_index")
          .eq("quote_id", quote.id);
        if (quoteServices && quoteServices.length > 0) {
          const serviceIds = [...new Set(quoteServices.map(s => s.service_id))];
          const { data: serviceDefs } = await supabase
            .from("quote_included_services")
            .select("id, name, icon_type")
            .in("id", serviceIds);
          if (serviceDefs) {
            for (let idx = 0; idx < lines.length; idx++) {
              const lineQs = quoteServices.filter(qs => qs.line_index === idx);
              if (lineQs.length > 0) {
                lines[idx].services = lineQs.map(qs => {
                  const def = serviceDefs.find(d => d.id === qs.service_id);
                  return { name: def?.name || '', icon_type: def?.icon_type || 'wrench', included: qs.included };
                }).filter(s => s.name);
              }
            }
          }
        }
      } catch { /* ignore */ }

      // Agent info
      let agentName: string | undefined;
      let agentEmail: string | undefined;
      let agentPhone: string | undefined;

      const agentIdToUse = (quote as any).agent_id || null;
      let resolvedAgentId = agentIdToUse;

      if (!resolvedAgentId && quote.client_id) {
        const { data: clientData } = await supabase
          .from("clients")
          .select("agent_id")
          .eq("id", quote.client_id)
          .maybeSingle();
        if (clientData?.agent_id) resolvedAgentId = clientData.agent_id;
      }

      if (resolvedAgentId) {
        const { data: agentData } = await supabase
          .from("employees")
          .select("first_name, last_name, work_email, personal_email, mobile, phone")
          .eq("id", resolvedAgentId)
          .maybeSingle();
        if (agentData) {
          agentName = `${agentData.first_name} ${agentData.last_name}`;
          agentEmail = agentData.work_email || agentData.personal_email || undefined;
          agentPhone = agentData.mobile || agentData.phone || undefined;
        }
      }

      const data: PreventivoData = {
        mode: 'vendita',
        ragione_sociale: quote.client_name,
        email: quote.client_email || undefined,
        telefono: quote.client_phone || undefined,
        sede_legale: quote.client_address || undefined,
        lines,
        installation_included: quote.installation_included ?? true,
        old_machine_pickup: quote.old_machine_pickup ?? false,
        valid_days: quote.valid_days || 30,
        notes: quote.notes || undefined,
        agent_name: agentName,
        agent_email: agentEmail,
        agent_phone: agentPhone,
        quote_number: quote.quote_number,
        status: quote.status,
        created_at: quote.created_at,
        company_logo_url: currentCompany?.logo_url,
      };

      await generatePreventivoPdf(data);
      toast.success("PDF generato con successo");
    } catch (error) {
      console.error("Errore generazione PDF:", error);
      toast.error("Errore nella generazione del PDF");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <SalesQuoteFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setEditingQuote(null);
          }
          setFormOpen(open);
        }}
        onSubmit={handleSaveQuote}
        editQuote={editingQuote}
      />
      <div className="space-y-4 md:space-y-6">
      {/* Header - Hidden on mobile, FAB used instead */}
      <div className="hidden md:flex items-center justify-between">
        <h1 className="text-2xl font-heading font-bold">Preventivi Vendita</h1>
        <Button className="gap-2" onClick={() => navigate("/preventivi/vendita/nuovo")}>
          <Plus className="h-4 w-4" />
          Nuovo Preventivo
        </Button>
      </div>

      {/* Mobile FAB */}
      {isMobile && (
        <Button
          onClick={() => navigate("/preventivi/vendita/nuovo")}
          className="fixed bottom-20 right-4 z-50 h-14 w-14 rounded-full shadow-lg"
          size="icon"
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Totale
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold">{stats.totali}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Bozze
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-muted-foreground">{stats.bozze}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              In Attesa
            </CardTitle>
            <Send className="h-4 w-4 text-info" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-xl md:text-2xl font-bold text-info">{stats.inviati}</div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2 p-3 md:p-6 md:pb-2">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Accettati
            </CardTitle>
            <Euro className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent className="p-3 pt-0 md:p-6 md:pt-0">
            <div className="text-lg md:text-2xl font-bold text-success">€{stats.valoreTotale.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca preventivo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Stato" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti gli stati</SelectItem>
            <SelectItem value="bozza">Bozza</SelectItem>
            <SelectItem value="inviato">Inviato</SelectItem>
            <SelectItem value="accettato">Accettato</SelectItem>
            <SelectItem value="rifiutato">Rifiutato</SelectItem>
          </SelectContent>
        </Select>
        <Button className="gap-2 hidden md:flex" onClick={() => navigate("/preventivi/vendita/nuovo")}>
          <Plus className="h-4 w-4" />
          Nuovo
        </Button>
      </div>

      {/* Mobile Cards View */}
      {isCompact ? (
        <div className="space-y-3 pb-24">
          {filteredQuotes.length === 0 ? (
            <Card className="p-8 text-center">
              <FileText className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
              <p className="text-muted-foreground">Nessun preventivo trovato</p>
            </Card>
          ) : (
            filteredQuotes.map((quote) => {
              const status = statusConfig[quote.status];
              return (
                <Card 
                  key={quote.id} 
                  className="overflow-hidden active:scale-[0.98] transition-transform"
                  onClick={() => setDetailQuote(quote)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-mono text-sm font-semibold">{quote.quote_number}</p>
                          <Badge variant="outline" className={status.className + " text-[10px] px-1.5 py-0"}>
                            {status.label}
                          </Badge>
                        </div>
                        <p className="font-medium truncate">{quote.client_name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {quote.brand} {quote.model}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-success">€{Number(quote.final_price).toLocaleString()}</p>
                        <p className="text-[10px] text-muted-foreground">+ IVA</p>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex items-center gap-2 pt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
                      {quote.client_phone && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 h-9"
                          onClick={() => window.open(`tel:${quote.client_phone}`)}
                        >
                          <Phone className="w-3.5 h-3.5 mr-1.5" />
                          Chiama
                        </Button>
                      )}
                      {quote.client_email && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 h-9"
                          onClick={() => window.open(`mailto:${quote.client_email}`)}
                        >
                          <Mail className="w-3.5 h-3.5 mr-1.5" />
                          Email
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" className="h-9 w-9 p-0">
                            <MoreHorizontal className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleGeneratePDF(quote)}>
                            <Download className="mr-2 h-4 w-4" />
                            Scarica PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditQuote(quote)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Modifica
                          </DropdownMenuItem>
                          {quote.status === "bozza" && (
                            <DropdownMenuItem onClick={() => handleStatusChange(quote, "inviato")}>
                              <Send className="mr-2 h-4 w-4 text-info" />
                              Invia
                            </DropdownMenuItem>
                          )}
                          {quote.status === "inviato" && (
                            <>
                              <DropdownMenuItem onClick={() => handleStatusChange(quote, "accettato")}>
                                <CheckCircle className="mr-2 h-4 w-4 text-success" />
                                Accetta
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleStatusChange(quote, "rifiutato")}>
                                <XCircle className="mr-2 h-4 w-4 text-destructive" />
                                Rifiuta
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleDelete(quote.id)} className="text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      ) : (
        /* Desktop Table */
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° Preventivo</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Macchina</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Prezzo Finale</TableHead>
                  <TableHead>Valido Fino</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="text-right">Azioni</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQuotes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nessun preventivo trovato
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredQuotes.map((quote) => {
                    const status = statusConfig[quote.status];
                    return (
                      <TableRow 
                        key={quote.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setDetailQuote(quote)}
                      >
                        <TableCell className="font-mono font-medium">{quote.quote_number}</TableCell>
                        <TableCell className="font-medium">{quote.client_name}</TableCell>
                        <TableCell>{quote.brand} {quote.model}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={quote.machine_condition === "nuovo" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}>
                            {quote.machine_condition === "nuovo" ? "Nuovo" : "Ricondizionato"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">€ {Number(quote.final_price).toLocaleString()} + IVA</TableCell>
                        <TableCell>
                          {quote.valid_until ? new Date(quote.valid_until).toLocaleDateString("it-IT") : "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={status.className}>
                            <status.icon className="h-3 w-3 mr-1" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setDetailQuote(quote)}>
                                <Eye className="mr-2 h-4 w-4" />
                                Visualizza
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleEditQuote(quote)}>
                                <Edit className="mr-2 h-4 w-4" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleGeneratePDF(quote)}>
                                <Printer className="mr-2 h-4 w-4" />
                                Genera PDF
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {quote.status === "bozza" && (
                                <DropdownMenuItem onClick={() => handleStatusChange(quote, "inviato")}>
                                  <Send className="mr-2 h-4 w-4 text-blue-500" />
                                  Invia al cliente
                                </DropdownMenuItem>
                              )}
                              {quote.status === "inviato" && (
                                <>
                                  <DropdownMenuItem onClick={() => handleStatusChange(quote, "accettato")}>
                                    <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                                    Segna come accettato
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(quote, "rifiutato")}>
                                    <XCircle className="mr-2 h-4 w-4 text-red-500" />
                                    Segna come rifiutato
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleDelete(quote.id)} className="text-destructive">
                                <Trash2 className="mr-2 h-4 w-4" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Create Form Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuovo Preventivo Vendita</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Cliente */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">Dati Cliente</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Seleziona da anagrafica</Label>
                  <Select value={formData.client_id} onValueChange={handleClientSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona cliente esistente" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map(client => (
                        <SelectItem key={client.id} value={client.id}>{client.company_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Ragione Sociale *</Label>
                  <Input 
                    value={formData.client_name} 
                    onChange={(e) => setFormData(prev => ({ ...prev, client_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input 
                    type="email"
                    value={formData.client_email} 
                    onChange={(e) => setFormData(prev => ({ ...prev, client_email: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Telefono</Label>
                  <Input 
                    value={formData.client_phone} 
                    onChange={(e) => setFormData(prev => ({ ...prev, client_phone: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            {/* Macchina */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">Dati Macchina</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Marca *</Label>
                  <Select value={formData.brand} onValueChange={(v) => setFormData(prev => ({ ...prev, brand: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleziona" />
                    </SelectTrigger>
                    <SelectContent>
                      {brands.map(b => <SelectItem key={b} value={b}>{b}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Modello *</Label>
                  <Input 
                    value={formData.model} 
                    onChange={(e) => setFormData(prev => ({ ...prev, model: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tipologia</Label>
                  <Select value={formData.machine_type} onValueChange={(v: any) => setFormData(prev => ({ ...prev, machine_type: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mono">Monocromatica</SelectItem>
                      <SelectItem value="colore">Colore</SelectItem>
                      <SelectItem value="mfp">Multifunzione</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Condizione</Label>
                  <Select value={formData.machine_condition} onValueChange={(v: any) => setFormData(prev => ({ ...prev, machine_condition: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="nuovo">Nuovo</SelectItem>
                      <SelectItem value="ricondizionato">Ricondizionato</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Prezzi */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">Prezzi</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Prezzo di Listino (€) *</Label>
                  <Input 
                    type="number"
                    step="0.01"
                    value={formData.list_price} 
                    onChange={(e) => setFormData(prev => ({ ...prev, list_price: parseFloat(e.target.value) || 0 }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sconto (%)</Label>
                  <Input 
                    type="number"
                    min="0"
                    max="100"
                    value={formData.discount_percentage} 
                    onChange={(e) => setFormData(prev => ({ ...prev, discount_percentage: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Prezzo Finale</Label>
                  <div className="h-10 px-3 py-2 bg-muted rounded-md flex items-center font-semibold">
                    € {calculateFinalPrice().toLocaleString()} + IVA
                  </div>
                </div>
              </div>
            </div>

            {/* Opzioni */}
            <div className="space-y-4">
              <h3 className="font-semibold border-b pb-2">Opzioni</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center justify-between">
                  <Label>Installazione inclusa</Label>
                  <Switch 
                    checked={formData.installation_included} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, installation_included: v }))}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Formazione inclusa</Label>
                  <Switch 
                    checked={formData.training_included} 
                    onCheckedChange={(v) => setFormData(prev => ({ ...prev, training_included: v }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Garanzia (mesi)</Label>
                  <Select value={String(formData.warranty_months)} onValueChange={(v) => setFormData(prev => ({ ...prev, warranty_months: parseInt(v) }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="12">12 mesi</SelectItem>
                      <SelectItem value="24">24 mesi</SelectItem>
                      <SelectItem value="36">36 mesi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Validità (giorni)</Label>
                  <Input 
                    type="number"
                    value={formData.valid_days} 
                    onChange={(e) => setFormData(prev => ({ ...prev, valid_days: parseInt(e.target.value) || 30 }))}
                  />
                </div>
              </div>
            </div>

            {/* Ritiro Usato */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Switch 
                  checked={formData.old_machine_pickup} 
                  onCheckedChange={(v) => setFormData(prev => ({ ...prev, old_machine_pickup: v }))}
                />
                <Label>Ritiro macchina usata</Label>
              </div>
              {formData.old_machine_pickup && (
                <div className="grid grid-cols-3 gap-4 pl-6">
                  <div className="space-y-2">
                    <Label>Marca usato</Label>
                    <Input 
                      value={formData.old_machine_brand} 
                      onChange={(e) => setFormData(prev => ({ ...prev, old_machine_brand: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Modello usato</Label>
                    <Input 
                      value={formData.old_machine_model} 
                      onChange={(e) => setFormData(prev => ({ ...prev, old_machine_model: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Valore permuta (€)</Label>
                    <Input 
                      type="number"
                      value={formData.old_machine_value} 
                      onChange={(e) => setFormData(prev => ({ ...prev, old_machine_value: parseFloat(e.target.value) || 0 }))}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Note</Label>
              <Textarea 
                value={formData.notes} 
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                rows={3}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Annulla</Button>
              <Button type="submit" disabled={createQuote.isPending}>
                {createQuote.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Crea Preventivo
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={!!detailQuote} onOpenChange={() => setDetailQuote(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <span className="font-mono">{detailQuote?.quote_number}</span>
              {detailQuote && (
                <Badge className={statusConfig[detailQuote.status].className}>
                  {statusConfig[detailQuote.status].label}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {detailQuote && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Cliente</p>
                  <p className="font-medium">{detailQuote.client_name}</p>
                  {detailQuote.client_email && <p className="text-sm">{detailQuote.client_email}</p>}
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Macchina</p>
                  <p className="font-medium">{detailQuote.brand} {detailQuote.model}</p>
                  <p className="text-sm capitalize">{detailQuote.machine_condition}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <p className="text-lg text-muted-foreground line-through">€ {Number(detailQuote.list_price).toLocaleString()} + IVA</p>
                  <p className="text-sm text-muted-foreground">Listino</p>
                </div>
                <div className="text-center">
                  <p className="text-lg text-red-500">-{detailQuote.discount_percentage}%</p>
                  <p className="text-sm text-muted-foreground">Sconto</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">€ {Number(detailQuote.final_price).toLocaleString()} + IVA</p>
                  <p className="text-sm text-muted-foreground">Prezzo Finale</p>
                </div>
              </div>

              {detailQuote.old_machine_pickup && (
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium">Permuta inclusa:</p>
                  <p className="text-sm">{detailQuote.old_machine_brand} {detailQuote.old_machine_model} - € {Number(detailQuote.old_machine_value).toLocaleString()} + IVA</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Installazione:</span>
                  <span>{detailQuote.installation_included ? "Inclusa" : "Esclusa"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Formazione:</span>
                  <span>{detailQuote.training_included ? "Inclusa" : "Esclusa"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Garanzia:</span>
                  <span>{detailQuote.warranty_months} mesi</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Valido fino:</span>
                  <span>{detailQuote.valid_until ? new Date(detailQuote.valid_until).toLocaleDateString("it-IT") : "-"}</span>
                </div>
              </div>

              {detailQuote.notes && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Note:</p>
                  <p className="text-sm">{detailQuote.notes}</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            {detailQuote && (
              <Button variant="outline" onClick={() => handleGeneratePDF(detailQuote)}>
                <Printer className="mr-2 h-4 w-4" />
                Scarica PDF
              </Button>
            )}
            {detailQuote?.status === "bozza" && (
              <Button onClick={() => { handleStatusChange(detailQuote, "inviato"); setDetailQuote(null); }}>
                <Send className="mr-2 h-4 w-4" />
                Invia al cliente
              </Button>
            )}
            {detailQuote?.status === "inviato" && (
              <>
                <Button variant="outline" onClick={() => { handleStatusChange(detailQuote, "rifiutato"); setDetailQuote(null); }}>
                  <XCircle className="mr-2 h-4 w-4" />
                  Rifiutato
                </Button>
                <Button onClick={() => { handleStatusChange(detailQuote, "accettato"); setDetailQuote(null); }}>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Accettato
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </>
  );
}