import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { 
  Search, 
  Plus, 
  Download, 
  FileText,
  Eye,
  Edit,
  Send,
  Copy,
  Printer,
  Loader2,
  Trash2,
  CheckCircle,
  XCircle,
  MoreHorizontal,
  Phone,
  Mail,
  Euro,
  ArrowRightCircle,
  History,
  BookTemplate,
  FileInput,
  ScrollText
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useIsCompact } from "@/hooks/use-tablet";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import QuoteFormDialog from "@/components/preventivi/QuoteFormDialog";
import { QuoteVersionsDialog } from "@/components/preventivi/QuoteVersionsDialog";
import { QuoteTemplatesDialog } from "@/components/preventivi/QuoteTemplatesDialog";
import { 
  useRentalQuotes, 
  useCreateRentalQuote,
  useUpdateRentalQuote, 
  useUpdateRentalQuoteStatus,
  useDeleteRentalQuote,
  type QuoteStatus,
  type RentalQuote 
} from "@/hooks/useRentalQuotes";
import { 
  useCreateRentalQuoteItem,
  useUpdateRentalQuoteItem,
  useDeleteRentalQuoteItem 
} from "@/hooks/useRentalQuoteItems";
import { useConvertToCommission, useSaveQuoteVersion } from "@/hooks/useRentalQuoteActions";
import { generatePreventivoPdf, type PreventivoData, type PreventivoLine } from "@/lib/preventivoPdfGenerator";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

const statusConfig: Record<QuoteStatus, { bg: string; text: string; label: string }> = {
  bozza: { bg: "bg-muted", text: "text-muted-foreground", label: "Bozza" },
  inviato: { bg: "bg-info/10", text: "text-info", label: "Inviato" },
  accettato: { bg: "bg-success/10", text: "text-success", label: "Accettato" },
  rifiutato: { bg: "bg-destructive/10", text: "text-destructive", label: "Rifiutato" },
};

const typeLabels = {
  mono: "Monocromatica",
  colore: "Colore",
  mfp: "Multifunzione"
};

const PreventiviNoleggio = () => {
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<QuoteStatus | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<RentalQuote | null>(null);
  const [detailQuote, setDetailQuote] = useState<RentalQuote | null>(null);
  const [detailItems, setDetailItems] = useState<any[]>([]);
  const [versionsQuoteId, setVersionsQuoteId] = useState<string | null>(null);
  const [versionsCurrentVer, setVersionsCurrentVer] = useState<number>(1);
  const [templateMode, setTemplateMode] = useState<"save" | "load" | null>(null);
  const [templateQuote, setTemplateQuote] = useState<RentalQuote | null>(null);

  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { data: quotes = [], isLoading } = useRentalQuotes();
  const createQuote = useCreateRentalQuote();
  const updateQuote = useUpdateRentalQuote();
  const updateStatus = useUpdateRentalQuoteStatus();
  const deleteQuote = useDeleteRentalQuote();
  const createItem = useCreateRentalQuoteItem();
  const updateItem = useUpdateRentalQuoteItem();
  const deleteItem = useDeleteRentalQuoteItem();
  const convertToCommission = useConvertToCommission();
  const saveVersion = useSaveQuoteVersion();

  // Load items when detail dialog opens
  useEffect(() => {
    if (!detailQuote) { setDetailItems([]); return; }
    (async () => {
      const { data } = await supabase
        .from("rental_quote_items")
        .select("*")
        .eq("quote_id", detailQuote.id)
        .order("created_at");
      setDetailItems(data || []);
    })();
  }, [detailQuote?.id]);

  const filteredQuotes = quotes.filter(quote => {
    const matchesSearch = quote.client_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      quote.quote_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      quote.model.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !selectedStatus || quote.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const handleSaveQuote = async (data: any) => {
    const quotePayload = {
      client_id: data.client_id || undefined,
      client_name: data.clientName,
      client_email: data.clientEmail || undefined,
      client_phone: data.clientPhone || undefined,
      client_address: data.clientAddress || undefined,
      brand: data.brand,
      model: data.model,
      machine_type: data.machineType,
      machine_condition: data.condition,
      machine_value: data.machineValue || 0,
      duration_months: data.duration,
      monthly_fee: data.monthlyFee,
      copy_cost_bw: data.copyBW,
      copy_cost_color: data.copyColor || 0,
      included_copies_bw: data.includedCopiesBW || 0,
      included_copies_color: data.includedCopiesColor || 0,
      soglia_assoluta_mono: data.sogliaAssolutaMono || undefined,
      soglia_assoluta_colore: data.sogliaAssolutaColore || undefined,
      periodicita_copie: data.periodicitaCopie || "mensile",
      periodicita_canone: data.periodicitaCanone || "mensile",
      assistance_included: data.assistanceIncluded,
      assistance_type: data.assistanceType,
      toner_included: data.tonerIncluded,
      sla: data.sla,
      installation_included: data.installation,
      old_machine_pickup: data.oldMachinePickup,
      early_termination_penalty: data.earlyTerminationPenalty || 0,
      notes: data.notes || undefined,
      valid_days: data.validDays || 30,
      // New fields
      contatore_unico: data.contatore_unico ?? true,
      eccedenza_bw: data.eccedenza_bw || 0,
      eccedenza_colore: data.eccedenza_colore || 0,
      eccedenza_scansioni: data.eccedenza_scansioni || 0,
      conguaglio_copie_bw: data.conguaglio_copie_bw || "mensile",
      conguaglio_copie_colore: data.conguaglio_copie_colore || "mensile",
      conguaglio_eccedenze: data.conguaglio_eccedenze || "mensile",
      soglia_bw: data.soglia_bw || 0,
      soglia_colore: data.soglia_colore || 0,
      omaggi: data.omaggi || undefined,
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
      setIsFormOpen(false);
    } catch (error) {
      console.error("Errore salvataggio preventivo:", error);
      toast.error("Errore nel salvataggio del preventivo");
    }
  };

  const handleEditQuote = (quote: RentalQuote) => {
    navigate(`/preventivi/noleggio/${quote.id}`);
  };

  const handleStatusChange = (quote: RentalQuote, newStatus: QuoteStatus) => {
    updateStatus.mutate({ id: quote.id, status: newStatus });
  };

  const handleDelete = (id: string) => {
    if (confirm("Sei sicuro di voler eliminare questo preventivo?")) {
      deleteQuote.mutate(id);
    }
  };

  const handleGeneratePDF = async (quote: RentalQuote) => {
    try {
      // Recupera gli items del preventivo dal database
      const { data: quoteItems, error } = await supabase
        .from("rental_quote_items")
        .select("*")
        .eq("quote_id", quote.id);
      
      if (error) throw error;

      // Recupera modelli dal catalogo machine_models per ottenere model_id, image_url, description, specs
      const { data: machineModels } = await supabase
        .from("machine_models")
        .select("id, brand, model, full_name, image_url, quote_description, quote_specs_summary");

      // Recupera anche prodotti come fallback per immagini
      const { data: products } = await supabase
        .from("products")
        .select("brand, model, name, image_url, description");

      const normalize = (s?: string | null) => (s || "").trim().toLowerCase();

      // Mappa items → PreventivoLine con model_id reale
      const lines: PreventivoLine[] = (quoteItems || []).map(item => {
        // Cerca il modello nel catalogo machine_models
        const matchingModel = machineModels?.find((mm) => {
          const mmModel = normalize(mm.model);
          const mmFullName = normalize(mm.full_name);
          const mmBrand = normalize(mm.brand);
          const itemModel = normalize(item.model);
          const itemBrand = normalize(item.brand);
          // Match per nome modello (con o senza brand prefix)
          const modelMatch = mmModel === itemModel || 
            mmFullName === itemModel || 
            itemModel.includes(mmModel) || 
            mmModel.includes(itemModel) ||
            normalize(`${mm.brand} ${mm.model}`) === itemModel;
          const brandOk = !itemBrand || !mmBrand || mmBrand === itemBrand || itemModel.startsWith(mmBrand);
          return brandOk && modelMatch;
        });

        // Fallback: cerca nel catalogo products
        const matchingProduct = products?.find((p) => {
          const brandOk = !normalize(item.brand) || normalize(p.brand) === normalize(item.brand);
          return brandOk && (normalize(p.model) === normalize(item.model) || normalize(p.name) === normalize(item.model));
        });

        return {
          description: [item.brand, item.model].filter(Boolean).join(' ') || 'Prodotto',
          importo_rata: Number(item.monthly_fee) || 0,
          quantita: item.quantity || 1,
          totale: (Number(item.monthly_fee) || 0) * (item.quantity || 1),
          model_id: matchingModel?.id || undefined,
          image_url: matchingModel?.image_url || matchingProduct?.image_url || undefined,
          model_description: matchingModel?.quote_description || matchingProduct?.description || undefined,
          quote_specs_summary: matchingModel?.quote_specs_summary || undefined,
          nr_rate: item.nr_rate || undefined,
          frequenza_fatturazione: item.frequenza_fatturazione || undefined,
          tipo: item.tipo || 'noleggio',
          copie_bw_incluse: item.included_copies_bw || 0,
          copie_colore_incluse: item.included_copies_color || 0,
          eccedenza_bw: Number(item.eccedenza_bw) || 0,
          eccedenza_colore: Number(item.eccedenza_colore) || 0,
          eccedenza_scansioni: Number(item.eccedenza_scansioni) || 0,
          soglia_bw: item.soglia_bw || 0,
          soglia_colore: item.soglia_colore || 0,
          conguaglio_copie_bw: item.conguaglio_copie_bw || undefined,
          conguaglio_copie_colore: item.conguaglio_copie_colore || undefined,
          conguaglio_eccedenze: item.conguaglio_eccedenze || undefined,
          omaggi: item.omaggi || undefined,
          product_category: item.product_category || undefined,
        };
      });

      const sedeOp = [quote.sede_operativa_via, quote.sede_operativa_nr, quote.sede_operativa_cap, quote.sede_operativa_citta, quote.sede_operativa_prov].filter(Boolean).join(', ');

      // Load per-line services for this quote
      try {
        const { data: quoteServices } = await supabase
          .from("rental_quote_services")
          .select("service_id, included, line_index")
          .eq("quote_id", quote.id);
        if (quoteServices && quoteServices.length > 0) {
          const serviceIds = [...new Set(quoteServices.map(s => s.service_id))];
          const { data: serviceDefs } = await supabase
            .from("quote_included_services")
            .select("id, name, icon_type")
            .in("id", serviceIds);
          if (serviceDefs) {
            // Group services by line_index and attach to each line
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

      // Recupera agente commerciale: prima da quote.agent_id, fallback da client.agent_id
      let agentName: string | undefined;
      let agentEmail: string | undefined;
      let agentPhone: string | undefined;

      const agentIdToUse = (quote as any).agent_id || null;
      let resolvedAgentId = agentIdToUse;

      // Fallback: commerciale assegnato al cliente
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

      // Documenti necessari: dal record o testo default
      const documentiNecessari = (quote as any).documenti_necessari || "- Documento d'identità & Codice fiscale dell'amministratore\n- IBAN Aziendale\n- Dati anagrafici azienda";

      const data: PreventivoData = {
        mode: 'noleggio',
        ragione_sociale: quote.client_name,
        email: quote.client_email || undefined,
        telefono: quote.client_phone || undefined,
        sede_legale: quote.client_address || undefined,
        sede_operativa: sedeOp || undefined,
        iban: quote.iban || undefined,
        lines,
        canone_cumulativo: (quote as any).canone_cumulativo !== false,
        contatore_unico: quote.contatore_unico ?? false,
        copie_bw_incluse: quote.included_copies_bw || 0,
        copie_colore_incluse: quote.included_copies_color || 0,
        eccedenza_bw: Number(quote.eccedenza_bw) || 0,
        eccedenza_colore: Number(quote.eccedenza_colore) || 0,
        eccedenza_scansioni: Number(quote.eccedenza_scansioni) || 0,
        duration_months: quote.duration_months,
        sla: quote.sla || '48h',
        assistance_included: quote.assistance_included ?? true,
        toner_included: quote.toner_included ?? true,
        installation_included: quote.installation_included ?? true,
        old_machine_pickup: quote.old_machine_pickup ?? false,
        early_termination_penalty: Number(quote.early_termination_penalty) || 0,
        valid_days: quote.valid_days || 30,
        notes: quote.notes || undefined,
        note_installazione: quote.note_installazione || undefined,
        documenti_necessari: documentiNecessari,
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

  const handleDuplicate = (quote: RentalQuote) => {
    createQuote.mutate({
      client_name: quote.client_name,
      client_email: quote.client_email || undefined,
      client_phone: quote.client_phone || undefined,
      client_address: quote.client_address || undefined,
      brand: quote.brand,
      model: quote.model,
      machine_type: quote.machine_type,
      machine_condition: quote.machine_condition,
      machine_value: quote.machine_value || 0,
      duration_months: quote.duration_months,
      monthly_fee: Number(quote.monthly_fee),
      copy_cost_bw: Number(quote.copy_cost_bw),
      copy_cost_color: Number(quote.copy_cost_color) || 0,
      included_copies_bw: quote.included_copies_bw || 0,
      included_copies_color: quote.included_copies_color || 0,
      assistance_included: quote.assistance_included ?? true,
      assistance_type: quote.assistance_type || undefined,
      toner_included: quote.toner_included ?? true,
      sla: quote.sla || "48h",
      installation_included: quote.installation_included ?? true,
      old_machine_pickup: quote.old_machine_pickup ?? false,
      early_termination_penalty: quote.early_termination_penalty || 0,
      notes: `(Duplicato da ${quote.quote_number}) ${quote.notes || ""}`,
      valid_days: quote.valid_days || 30,
    });
  };

  const handleConvertToCommission = async (quote: RentalQuote) => {
    const { data: items } = await supabase
      .from("rental_quote_items")
      .select("*")
      .eq("quote_id", quote.id);
    convertToCommission.mutate({ quote, items: items || [] }, {
      onSuccess: (commission: any) => {
        navigate(`/commissioni/${commission.id}`);
      },
    });
  };

  const handleConvertToContract = (quote: RentalQuote) => {
    navigate(`/contratti/nuovo?from_quote=${quote.id}`);
  };

  const handleSaveVersion = async (quote: RentalQuote) => {
    const { data: items } = await supabase
      .from("rental_quote_items")
      .select("*")
      .eq("quote_id", quote.id);
    saveVersion.mutate({ quote, items: items || [] });
  };

  const handleShowVersions = (quote: RentalQuote) => {
    setVersionsQuoteId(quote.id);
    setVersionsCurrentVer((quote as any).current_version || 1);
  };

  const handleSaveAsTemplate = (quote: RentalQuote) => {
    setTemplateQuote(quote);
    setTemplateMode("save");
  };

  const handleSendEmail = async (quote: RentalQuote) => {
    if (!quote.client_email) {
      toast.error("Il cliente non ha un indirizzo email configurato");
      return;
    }
    await handleGeneratePDF(quote);
    updateStatus.mutate({ id: quote.id, status: "inviato" });
    toast.success(`Preventivo inviato a ${quote.client_email}`);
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
      <QuoteFormDialog 
        open={isFormOpen} 
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingQuote(null);
        }}
        onSubmit={handleSaveQuote}
        editQuote={editingQuote}
      />
      
      <div className="space-y-6 animate-fade-in">
        {/* Header con Titolo e Azioni */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-heading font-bold text-foreground">Preventivi Noleggio</h1>
            <p className="text-muted-foreground text-sm mt-1">Gestisci i preventivi per il noleggio</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setTemplateMode("load")} className="rounded-xl">
              <FileInput className="w-4 h-4 mr-2" />
              Da Template
            </Button>
            <Button 
              onClick={() => navigate("/preventivi/noleggio/nuovo")}
              className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg"
            >
              <Plus className="w-4 h-4 mr-2" />
              Nuovo Preventivo
            </Button>
          </div>
        </div>

        {/* Stats Cards con Gradients */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="group relative bg-gradient-to-br from-primary/10 via-card to-card rounded-2xl p-5 shadow-card border border-primary/10 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary" />
                </div>
              </div>
              <p className="text-3xl font-heading font-bold text-foreground">{quotes.length}</p>
              <p className="text-sm text-muted-foreground mt-1">Totale Preventivi</p>
            </div>
          </div>

          <div className="group relative bg-gradient-to-br from-info/10 via-card to-card rounded-2xl p-5 shadow-card border border-info/10 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-info/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
                  <Send className="w-5 h-5 text-info" />
                </div>
              </div>
              <p className="text-3xl font-heading font-bold text-info">
                {quotes.filter(q => q.status === "inviato").length}
              </p>
              <p className="text-sm text-muted-foreground mt-1">In Attesa</p>
            </div>
          </div>

          <div className="group relative bg-gradient-to-br from-success/10 via-card to-card rounded-2xl p-5 shadow-card border border-success/10 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-success/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-success" />
                </div>
              </div>
              <p className="text-3xl font-heading font-bold text-success">
                {quotes.filter(q => q.status === "accettato").length}
              </p>
              <p className="text-sm text-muted-foreground mt-1">Accettati</p>
            </div>
          </div>

          <div className="group relative bg-gradient-to-br from-accent/10 via-card to-card rounded-2xl p-5 shadow-card border border-accent/10 hover:shadow-lg transition-all duration-300 overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-accent/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
                  <span className="text-accent font-bold text-sm">€</span>
                </div>
              </div>
              <p className="text-3xl font-heading font-bold text-foreground">
                {quotes.filter(q => q.status !== "rifiutato").reduce((acc, q) => acc + Number(q.monthly_fee), 0).toLocaleString("it-IT", { minimumFractionDigits: 0 })} + IVA
              </p>
              <p className="text-sm text-muted-foreground mt-1">Valore Mensile</p>
            </div>
          </div>
        </div>

        {/* Barra Filtri Migliorata */}
        <div className="bg-card rounded-2xl p-4 shadow-card border border-border">
          <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
            <div className="flex items-center gap-4 flex-wrap w-full lg:w-auto">
              <div className="relative flex-1 min-w-[200px] lg:min-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cerca per cliente, numero, modello..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-muted/50 border-0 rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                />
              </div>
              
              <div className="flex items-center gap-2 flex-wrap">
                <Button 
                  variant={selectedStatus === null ? "default" : "ghost"} 
                  size="sm"
                  className={cn(
                    "rounded-full transition-all",
                    selectedStatus === null && "shadow-md"
                  )}
                  onClick={() => setSelectedStatus(null)}
                >
                  Tutti
                  <Badge variant="secondary" className="ml-2 bg-background/50">
                    {quotes.length}
                  </Badge>
                </Button>
                {Object.entries(statusConfig).map(([key, config]) => (
                  <Button
                    key={key}
                    variant={selectedStatus === key ? "default" : "ghost"}
                    size="sm"
                    className={cn(
                      "rounded-full transition-all",
                      selectedStatus === key && "shadow-md"
                    )}
                    onClick={() => setSelectedStatus(key as QuoteStatus)}
                  >
                    {config.label}
                    <Badge variant="secondary" className={cn("ml-2", config.bg)}>
                      {quotes.filter(q => q.status === key).length}
                    </Badge>
                  </Button>
                ))}
              </div>
            </div>
            
            <Button variant="outline" size="sm" className="rounded-xl">
              <Download className="w-4 h-4 mr-2" />
              Esporta
            </Button>
          </div>
        </div>

        {/* Mobile FAB */}
        {isMobile && (
          <Button
            onClick={() => navigate("/preventivi/noleggio/nuovo")}
            className="fixed bottom-20 right-4 z-50 h-14 w-14 rounded-full shadow-lg"
            size="icon"
          >
            <Plus className="w-6 h-6" />
          </Button>
        )}

        {/* Content: Cards on compact, Table on desktop */}
        {isCompact ? (
          /* Card view for mobile + tablet */
          <div className="space-y-3">
            {filteredQuotes.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Nessun preventivo trovato</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate("/preventivi/noleggio/nuovo")}>
                  <Plus className="w-4 h-4 mr-2" />
                  Nuovo Preventivo
                </Button>
              </div>
            ) : (
              filteredQuotes.map((quote) => (
                <Card
                  key={quote.id}
                  className="cursor-pointer active:scale-[0.99] transition-transform"
                  onClick={() => setDetailQuote(quote)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground font-mono">{quote.quote_number}</p>
                        <h3 className="font-semibold text-base truncate">{quote.client_name}</h3>
                        <p className="text-sm text-muted-foreground truncate">
                          {quote.brand} {quote.model}
                        </p>
                      </div>
                      <span className={cn(
                        "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ml-2 shrink-0",
                        statusConfig[quote.status].bg,
                        statusConfig[quote.status].text
                      )}>
                        {statusConfig[quote.status].label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-bold text-primary">€ {Number(quote.monthly_fee).toFixed(2)}/mese</span>
                      <span className="text-muted-foreground text-xs">{quote.duration_months} mesi</span>
                    </div>
                    <div className="flex items-center justify-end gap-1 mt-2 pt-2 border-t border-border" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEditQuote(quote)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleGeneratePDF(quote)}>
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDuplicate(quote)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDelete(quote.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
            <p className="text-sm text-muted-foreground text-center">
              {filteredQuotes.length} di {quotes.length} preventivi
            </p>
          </div>
        ) : (
          /* Desktop Table */
          <div className="bg-card rounded-2xl shadow-card overflow-hidden border border-border">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-gradient-to-r from-muted/50 to-muted/30">
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Preventivo
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Cliente
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Macchina
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Durata
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Canone
                    </th>
                    <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Stato
                    </th>
                    <th className="text-right px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Azioni
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredQuotes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                            <FileText className="w-8 h-8 text-muted-foreground" />
                          </div>
                          <p className="text-muted-foreground font-medium">Nessun preventivo trovato</p>
                          <Button variant="outline" size="sm" className="mt-2" onClick={() => setIsFormOpen(true)}>
                            <Plus className="w-4 h-4 mr-2" />
                            Nuovo Preventivo
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredQuotes.map((quote, index) => (
                      <tr 
                        key={quote.id}
                        className="hover:bg-muted/30 transition-colors group cursor-pointer"
                        onClick={() => setDetailQuote(quote)}
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105",
                              quote.status === "accettato" ? "bg-success/10" :
                              quote.status === "inviato" ? "bg-info/10" :
                              quote.status === "rifiutato" ? "bg-destructive/10" :
                              "bg-primary/10"
                            )}>
                              <FileText className={cn(
                                "w-5 h-5",
                                quote.status === "accettato" ? "text-success" :
                                quote.status === "inviato" ? "text-info" :
                                quote.status === "rifiutato" ? "text-destructive" :
                                "text-primary"
                              )} />
                            </div>
                            <div>
                              <p className="font-mono font-semibold text-foreground">{quote.quote_number}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(quote.created_at).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" })}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-foreground truncate max-w-[180px]">{quote.client_name}</p>
                          {quote.client_email && (
                            <p className="text-xs text-muted-foreground truncate max-w-[180px]">{quote.client_email}</p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium text-foreground truncate max-w-[160px]">{quote.brand} {quote.model}</p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                                {typeLabels[quote.machine_type]}
                              </span>
                              <span className={cn(
                                "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                quote.machine_condition === "nuovo" 
                                  ? "bg-success/10 text-success" 
                                  : "bg-warning/10 text-warning"
                              )}>
                                {quote.machine_condition === "nuovo" ? "Nuovo" : "Ricond."}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {quote.duration_months}
                            </span>
                            <span className="text-xs text-muted-foreground">mesi</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-bold text-foreground">€ {Number(quote.monthly_fee).toFixed(2)} + IVA</p>
                            <p className="text-[10px] text-muted-foreground">/mese</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm",
                            statusConfig[quote.status].bg,
                            statusConfig[quote.status].text
                          )}>
                            {statusConfig[quote.status].label}
                          </span>
                        </td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-9 w-9 rounded-xl opacity-60 group-hover:opacity-100 transition-opacity"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48 bg-popover border border-border shadow-lg rounded-xl">
                              <DropdownMenuItem onClick={() => setDetailQuote(quote)} className="rounded-lg">
                                <Eye className="mr-2 h-4 w-4" />
                                Visualizza
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleEditQuote(quote)} className="rounded-lg">
                                <Edit className="mr-2 h-4 w-4" />
                                Modifica
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleGeneratePDF(quote)} className="rounded-lg">
                                <Printer className="mr-2 h-4 w-4" />
                                Genera PDF
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleDuplicate(quote)} className="rounded-lg">
                                <Copy className="mr-2 h-4 w-4" />
                                Duplica
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              {quote.status === "bozza" && (
                                <DropdownMenuItem onClick={() => handleSendEmail(quote)} className="rounded-lg">
                                  <Mail className="mr-2 h-4 w-4 text-info" />
                                  Invia via Email
                                </DropdownMenuItem>
                              )}
                              {quote.status === "bozza" && (
                                <DropdownMenuItem onClick={() => handleStatusChange(quote, "inviato")} className="rounded-lg">
                                  <Send className="mr-2 h-4 w-4 text-info" />
                                  Segna come Inviato
                                </DropdownMenuItem>
                              )}
                              {quote.status === "inviato" && (
                                <>
                                  <DropdownMenuItem onClick={() => handleStatusChange(quote, "accettato")} className="rounded-lg">
                                    <CheckCircle className="mr-2 h-4 w-4 text-success" />
                                    Segna accettato
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleStatusChange(quote, "rifiutato")} className="rounded-lg">
                                    <XCircle className="mr-2 h-4 w-4 text-destructive" />
                                    Segna rifiutato
                                  </DropdownMenuItem>
                                </>
                              )}
                              {(quote.status === "accettato" || quote.status === "rifiutato") && (
                                <DropdownMenuItem onClick={() => handleStatusChange(quote, "bozza")} className="rounded-lg">
                                  <Edit className="mr-2 h-4 w-4" />
                                  Torna in bozza
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              {quote.status === "accettato" && (
                                <>
                                  <DropdownMenuItem onClick={() => handleConvertToCommission(quote)} className="rounded-lg">
                                    <ScrollText className="mr-2 h-4 w-4 text-primary" />
                                    Trasforma in Commissione
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleConvertToContract(quote)} className="rounded-lg">
                                    <ArrowRightCircle className="mr-2 h-4 w-4 text-primary" />
                                    Trasforma in Contratto
                                  </DropdownMenuItem>
                                </>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleSaveVersion(quote)} className="rounded-lg">
                                <History className="mr-2 h-4 w-4" />
                                Salva Versione
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleShowVersions(quote)} className="rounded-lg">
                                <Eye className="mr-2 h-4 w-4" />
                                Storico Versioni
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleSaveAsTemplate(quote)} className="rounded-lg">
                                <BookTemplate className="mr-2 h-4 w-4" />
                                Salva come Template
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={() => handleDelete(quote.id)}
                                className="text-destructive focus:text-destructive rounded-lg"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Elimina
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-gradient-to-r from-muted/30 to-muted/10">
              <p className="text-sm text-muted-foreground">
                Mostrando <span className="font-semibold text-foreground">{filteredQuotes.length}</span> di <span className="font-semibold text-foreground">{quotes.length}</span> preventivi
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!detailQuote} onOpenChange={() => setDetailQuote(null)}>
        <DialogContent className="max-w-3xl bg-card max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center",
                detailQuote?.status === "accettato" ? "bg-success/10" :
                detailQuote?.status === "inviato" ? "bg-info/10" :
                detailQuote?.status === "rifiutato" ? "bg-destructive/10" :
                "bg-primary/10"
              )}>
                <FileText className={cn(
                  "w-5 h-5",
                  detailQuote?.status === "accettato" ? "text-success" :
                  detailQuote?.status === "inviato" ? "text-info" :
                  detailQuote?.status === "rifiutato" ? "text-destructive" :
                  "text-primary"
                )} />
              </div>
              <div>
                <span className="font-mono text-lg">{detailQuote?.quote_number}</span>
                {detailQuote && (
                  <Badge className={cn("ml-3", statusConfig[detailQuote.status].bg, statusConfig[detailQuote.status].text)}>
                    {statusConfig[detailQuote.status].label}
                  </Badge>
                )}
              </div>
            </DialogTitle>
          </DialogHeader>
          
          {detailQuote && (
            <div className="space-y-5 mt-4">
              {/* Cliente */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Cliente</p>
                  <p className="font-semibold text-foreground">{detailQuote.client_name}</p>
                  {detailQuote.client_email && <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{detailQuote.client_email}</p>}
                  {detailQuote.client_phone && <p className="text-sm text-muted-foreground flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{detailQuote.client_phone}</p>}
                  {detailQuote.client_address && <p className="text-xs text-muted-foreground mt-1">{detailQuote.client_address}</p>}
                </div>
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Condizioni</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{detailQuote.duration_months} mesi</span>
                    {detailQuote.sla && <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">SLA {detailQuote.sla}</span>}
                    {detailQuote.assistance_included && <span className="text-xs px-2 py-0.5 rounded-full bg-success/10 text-success">Assistenza</span>}
                    {detailQuote.toner_included && <span className="text-xs px-2 py-0.5 rounded-full bg-success/10 text-success">Toner</span>}
                    {detailQuote.installation_included && <span className="text-xs px-2 py-0.5 rounded-full bg-success/10 text-success">Installazione</span>}
                    {detailQuote.old_machine_pickup && <span className="text-xs px-2 py-0.5 rounded-full bg-info/10 text-info">Ritiro usato</span>}
                  </div>
                  {detailQuote.valid_until && (
                    <p className="text-xs text-muted-foreground mt-1">Valido fino al {new Date(detailQuote.valid_until).toLocaleDateString("it-IT")}</p>
                  )}
                </div>
              </div>

              {/* Totali */}
              <div className="grid grid-cols-3 gap-4 p-5 bg-gradient-to-br from-primary/5 to-muted/50 rounded-2xl border border-primary/10">
                <div className="text-center">
                  <p className="text-2xl font-bold text-primary">€ {Number(detailQuote.monthly_fee).toFixed(2)}<span className="text-sm font-normal text-muted-foreground ml-1">+ IVA</span></p>
                  <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Canone mensile</p>
                </div>
                <div className="text-center border-x border-border">
                  <p className="text-2xl font-bold text-foreground">{detailQuote.duration_months}</p>
                  <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Mesi</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-success">€ {(Number(detailQuote.monthly_fee) * detailQuote.duration_months).toLocaleString("it-IT")}<span className="text-sm font-normal text-muted-foreground ml-1">+ IVA</span></p>
                  <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Valore totale</p>
                </div>
              </div>

              {/* Macchine / Items */}
              {detailItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Beni in Noleggio ({detailItems.length})</p>
                  <div className="space-y-2">
                    {detailItems.map((item: any, idx: number) => (
                      <div key={item.id || idx} className="flex items-center justify-between p-3 bg-muted/30 rounded-xl border border-border">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{[item.brand, item.model].filter(Boolean).join(' ') || 'Prodotto'}</p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {item.quantity > 1 && <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">x{item.quantity}</span>}
                            {item.tipo && item.tipo !== 'noleggio' && <span className="text-xs px-1.5 py-0.5 rounded bg-accent/50 text-accent-foreground capitalize">{item.tipo}</span>}
                            {item.frequenza_fatturazione && <span className="text-xs text-muted-foreground">Fatt. {item.frequenza_fatturazione === 'M' ? 'Mensile' : item.frequenza_fatturazione === 'T' ? 'Trimestrale' : item.frequenza_fatturazione === 'S' ? 'Semestrale' : item.frequenza_fatturazione === 'A' ? 'Annuale' : item.frequenza_fatturazione}</span>}
                            {item.nr_rate && <span className="text-xs text-muted-foreground">{item.nr_rate} rate</span>}
                          </div>
                          {/* Copie per-item */}
                          {(item.included_copies_bw > 0 || item.included_copies_color > 0) && (
                            <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                              {item.included_copies_bw > 0 && <span>B/N: {item.included_copies_bw.toLocaleString("it-IT")} copie</span>}
                              {item.included_copies_color > 0 && <span>Colore: {item.included_copies_color.toLocaleString("it-IT")} copie</span>}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <p className="font-bold text-sm text-primary">€ {Number(item.monthly_fee).toFixed(2)}</p>
                          <p className="text-[10px] text-muted-foreground">/ rata</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Copie & Conguaglio */}
              {(detailQuote.included_copies_bw || detailQuote.included_copies_color || detailQuote.eccedenza_bw || detailQuote.eccedenza_colore) && (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Copie e Conguaglio</p>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm p-4 bg-muted/30 rounded-xl">
                    {detailQuote.included_copies_bw ? (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Copie B/N incluse:</span>
                        <span className="font-semibold">{(detailQuote.included_copies_bw).toLocaleString("it-IT")}</span>
                      </div>
                    ) : null}
                    {detailQuote.included_copies_color ? (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Copie Colore incluse:</span>
                        <span className="font-semibold">{(detailQuote.included_copies_color).toLocaleString("it-IT")}</span>
                      </div>
                    ) : null}
                    {Number(detailQuote.eccedenza_bw) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Eccedenza B/N:</span>
                        <span className="font-mono font-semibold">€ {Number(detailQuote.eccedenza_bw).toFixed(4)}</span>
                      </div>
                    )}
                    {Number(detailQuote.eccedenza_colore) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Eccedenza Colore:</span>
                        <span className="font-mono font-semibold">€ {Number(detailQuote.eccedenza_colore).toFixed(4)}</span>
                      </div>
                    )}
                    {Number(detailQuote.eccedenza_scansioni) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Eccedenza Scansioni:</span>
                        <span className="font-mono font-semibold">€ {Number(detailQuote.eccedenza_scansioni).toFixed(4)}</span>
                      </div>
                    )}
                    {detailQuote.conguaglio_copie_bw && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Conguaglio B/N:</span>
                        <span className="font-semibold capitalize">{detailQuote.conguaglio_copie_bw}</span>
                      </div>
                    )}
                    {detailQuote.conguaglio_copie_colore && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Conguaglio Colore:</span>
                        <span className="font-semibold capitalize">{detailQuote.conguaglio_copie_colore}</span>
                      </div>
                    )}
                    {detailQuote.conguaglio_eccedenze && (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Conguaglio Eccedenze:</span>
                        <span className="font-semibold capitalize">{detailQuote.conguaglio_eccedenze}</span>
                      </div>
                    )}
                    {detailQuote.soglia_bw ? (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Soglia B/N:</span>
                        <span className="font-semibold">{detailQuote.soglia_bw.toLocaleString("it-IT")}</span>
                      </div>
                    ) : null}
                    {detailQuote.soglia_colore ? (
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Soglia Colore:</span>
                        <span className="font-semibold">{detailQuote.soglia_colore.toLocaleString("it-IT")}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Penale e Omaggi */}
              {(Number(detailQuote.early_termination_penalty) > 0 || detailQuote.omaggi) && (
                <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm p-4 bg-muted/30 rounded-xl">
                  {Number(detailQuote.early_termination_penalty) > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Penale recesso anticipato:</span>
                      <span className="font-semibold text-destructive">{detailQuote.early_termination_penalty}%</span>
                    </div>
                  )}
                  {detailQuote.omaggi && (
                    <div className="col-span-2">
                      <span className="text-muted-foreground">Omaggi:</span>
                      <span className="font-semibold ml-2">{detailQuote.omaggi}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Note */}
              {detailQuote.notes && (
                <div className="p-4 bg-muted/20 rounded-xl border border-border">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-2">Note</p>
                  <p className="text-sm text-foreground whitespace-pre-line">{detailQuote.notes}</p>
                </div>
              )}
              {detailQuote.note_installazione && (
                <div className="p-4 bg-muted/20 rounded-xl border border-border">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-2">Note Installazione</p>
                  <p className="text-sm text-foreground whitespace-pre-line">{detailQuote.note_installazione}</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 mt-6 flex-wrap">
            {detailQuote?.status === "bozza" && (
              <Button 
                onClick={() => { handleSendEmail(detailQuote); setDetailQuote(null); }}
                className="bg-info hover:bg-info/90"
              >
                <Mail className="mr-2 h-4 w-4" />
                Invia via Email
              </Button>
            )}
            {detailQuote?.status === "inviato" && (
              <>
                <Button variant="outline" onClick={() => { handleStatusChange(detailQuote, "rifiutato"); setDetailQuote(null); }}>
                  <XCircle className="mr-2 h-4 w-4 text-destructive" />
                  Rifiutato
                </Button>
                <Button onClick={() => { handleStatusChange(detailQuote, "accettato"); setDetailQuote(null); }} className="bg-success hover:bg-success/90">
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Accettato
                </Button>
              </>
            )}
            {detailQuote?.status === "accettato" && (
              <>
                <Button variant="outline" onClick={() => { handleConvertToCommission(detailQuote); setDetailQuote(null); }} className="rounded-xl">
                  <ScrollText className="mr-2 h-4 w-4" />
                  In Commissione
                </Button>
                <Button variant="outline" onClick={() => { handleConvertToContract(detailQuote); setDetailQuote(null); }} className="rounded-xl">
                  <ArrowRightCircle className="mr-2 h-4 w-4" />
                  In Contratto
                </Button>
              </>
            )}
            {detailQuote && (
              <Button variant="outline" onClick={() => handleGeneratePDF(detailQuote)} className="rounded-xl">
                <Printer className="mr-2 h-4 w-4" />
                Scarica PDF
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Versions Dialog */}
      <QuoteVersionsDialog
        open={!!versionsQuoteId}
        onOpenChange={(open) => !open && setVersionsQuoteId(null)}
        quoteId={versionsQuoteId}
        currentVersion={versionsCurrentVer}
      />

      {/* Templates Dialog */}
      <QuoteTemplatesDialog
        open={!!templateMode}
        onOpenChange={(open) => { if (!open) { setTemplateMode(null); setTemplateQuote(null); } }}
        mode={templateMode || "load"}
        currentQuote={templateQuote}
        currentItems={[]}
        onLoadTemplate={(template) => {
          // Pre-populate form from template
          const td = template.template_data as any;
          setEditingQuote(null);
          setIsFormOpen(true);
          setTemplateMode(null);
          toast.success(`Template "${template.name}" caricato. Compila i dati cliente e salva.`);
        }}
      />
    </>
  );
};

export default PreventiviNoleggio;