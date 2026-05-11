import { useState, useEffect } from "react";
import { X, Save, Plus, Printer as PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { toast } from "sonner";
import { useClients } from "@/hooks/useClients";
import { useRentalQuoteItems } from "@/hooks/useRentalQuoteItems";
import { type RentalQuote } from "@/hooks/useRentalQuotes";
import ProductItemForm from "./ProductItemForm";
import QuoteItemsList from "./QuoteItemsList";
import QuoteCopieConguaglioSection from "./QuoteCopieConguaglioSection";

interface QuoteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: any) => void;
  editQuote?: RentalQuote | null;
}

const QuoteFormDialog = ({ open, onOpenChange, onSubmit, editQuote }: QuoteFormDialogProps) => {
  const { data: clients = [] } = useClients();
  const { data: existingItems = [] } = useRentalQuoteItems(editQuote?.id);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    client_id: "",
    clientName: "",
    clientEmail: "",
    clientPhone: "",
    clientAddress: "",
    duration: 36,
    assistanceIncluded: true,
    assistanceType: "full" as "full" | "partial",
    tonerIncluded: true,
    sla: "48h" as "48h" | "24h" | "8h",
    installation: true,
    oldMachinePickup: false,
    earlyTerminationPenalty: 0,
    notes: "",
    validDays: 30,
    // New copie/conguaglio fields
    contatore_unico: true,
    included_copies_bw: 0,
    included_copies_color: 0,
    copy_cost_bw: 0.008,
    copy_cost_color: 0.06,
    eccedenza_bw: 0,
    eccedenza_colore: 0,
    eccedenza_scansioni: 0,
    conguaglio_copie_bw: "mensile",
    conguaglio_copie_colore: "mensile",
    conguaglio_eccedenze: "mensile",
    soglia_bw: 0,
    soglia_colore: 0,
    omaggi: "",
  });

  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (editQuote && open) {
      setFormData({
        client_id: editQuote.client_id || "",
        clientName: editQuote.client_name,
        clientEmail: editQuote.client_email || "",
        clientPhone: editQuote.client_phone || "",
        clientAddress: editQuote.client_address || "",
        duration: editQuote.duration_months,
        assistanceIncluded: editQuote.assistance_included ?? true,
        assistanceType: editQuote.assistance_type || "full",
        tonerIncluded: editQuote.toner_included ?? true,
        sla: editQuote.sla || "48h",
        installation: editQuote.installation_included ?? true,
        oldMachinePickup: editQuote.old_machine_pickup ?? false,
        earlyTerminationPenalty: editQuote.early_termination_penalty || 0,
        notes: editQuote.notes || "",
        validDays: editQuote.valid_days || 30,
        contatore_unico: editQuote.contatore_unico ?? true,
        included_copies_bw: editQuote.included_copies_bw || 0,
        included_copies_color: editQuote.included_copies_color || 0,
        copy_cost_bw: Number(editQuote.copy_cost_bw) || 0.008,
        copy_cost_color: Number(editQuote.copy_cost_color) || 0.06,
        eccedenza_bw: Number(editQuote.eccedenza_bw) || 0,
        eccedenza_colore: Number(editQuote.eccedenza_colore) || 0,
        eccedenza_scansioni: Number(editQuote.eccedenza_scansioni) || 0,
        conguaglio_copie_bw: editQuote.conguaglio_copie_bw || "mensile",
        conguaglio_copie_colore: editQuote.conguaglio_copie_colore || "mensile",
        conguaglio_eccedenze: editQuote.conguaglio_eccedenze || "mensile",
        soglia_bw: editQuote.soglia_bw || 0,
        soglia_colore: editQuote.soglia_colore || 0,
        omaggi: editQuote.omaggi || "",
      });
    }
  }, [editQuote, open]);

  useEffect(() => {
    if (existingItems.length > 0 && editQuote) {
      setItems(existingItems.map(item => ({ ...item, id: item.id })));
    }
  }, [existingItems, editQuote]);

  const handleClientSelect = (clientId: string) => {
    const client = clients.find(c => c.id === clientId);
    if (client) {
      setFormData(prev => ({
        ...prev,
        client_id: clientId,
        clientName: client.company_name,
        clientEmail: client.admin_contact_email || "",
        clientPhone: client.admin_contact_phone || "",
        clientAddress: client.installation_address || client.legal_address || "",
      }));
    }
  };

  const handleAddItem = (itemData: any) => {
    if (editingItem) {
      setItems(prev => prev.map(item => 
        item.id === editingItem.id ? { ...itemData, id: editingItem.id } : item
      ));
      setEditingItem(null);
    } else {
      setItems(prev => [...prev, { ...itemData, id: `temp-${Date.now()}` }]);
    }
    setShowAddProduct(false);
  };

  const handleDeleteItem = (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const handleEditItem = (item: any) => {
    setEditingItem(item);
    setShowAddProduct(true);
  };

  const handleCopieChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Calculate totals
  const rentalItems = items.filter(i => (i.tipo || "noleggio") === "noleggio");
  const saleItems = items.filter(i => i.tipo === "vendita");
  const totalMonthlyFee = rentalItems.reduce((acc, item) => acc + (Number(item.monthly_fee) * (item.quantity || 1)), 0);
  const totalSaleValue = saleItems.reduce((acc, item) => acc + (Number(item.final_price || item.list_price || 0) * (item.quantity || 1)), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.clientName) {
      toast.error("Inserisci il nome del cliente");
      return;
    }
    if (items.length === 0) {
      toast.error("Aggiungi almeno un prodotto");
      return;
    }

    const firstPrinter = items.find(i => i.product_category === "stampante") || items[0];
    
    const quoteData = {
      ...formData,
      brand: firstPrinter.brand || "Vari",
      model: items.length === 1 ? firstPrinter.model : `${items.length} prodotti`,
      machineType: firstPrinter.machine_type || "colore",
      condition: firstPrinter.machine_condition || "nuovo",
      machineValue: firstPrinter.machine_value || 0,
      monthlyFee: totalMonthlyFee,
      copyBW: formData.copy_cost_bw,
      copyColor: formData.copy_cost_color,
      includedCopiesBW: formData.included_copies_bw,
      includedCopiesColor: formData.included_copies_color,
      sogliaAssolutaMono: firstPrinter.soglia_assoluta_mono || null,
      sogliaAssolutaColore: firstPrinter.soglia_assoluta_colore || null,
      periodicitaCopie: firstPrinter.periodicita_copie || "mensile",
      periodicitaCanone: firstPrinter.periodicita_canone || "mensile",
      items,
    };

    try {
      onSubmit?.({ ...quoteData, id: editQuote?.id });
      toast.success(editQuote ? "Preventivo aggiornato con successo" : "Preventivo salvato con successo");
      onOpenChange(false);
      if (!editQuote) {
        resetForm();
      }
    } catch (error) {
      toast.error("Errore nel salvataggio del preventivo");
    }
  };

  const resetForm = () => {
    setFormData({
      client_id: "",
      clientName: "",
      clientEmail: "",
      clientPhone: "",
      clientAddress: "",
      duration: 36,
      assistanceIncluded: true,
      assistanceType: "full",
      tonerIncluded: true,
      sla: "48h",
      installation: true,
      oldMachinePickup: false,
      earlyTerminationPenalty: 0,
      notes: "",
      validDays: 30,
      contatore_unico: true,
      included_copies_bw: 0,
      included_copies_color: 0,
      copy_cost_bw: 0.008,
      copy_cost_color: 0.06,
      eccedenza_bw: 0,
      eccedenza_colore: 0,
      eccedenza_scansioni: 0,
      conguaglio_copie_bw: "mensile",
      conguaglio_copie_colore: "mensile",
      conguaglio_eccedenze: "mensile",
      soglia_bw: 0,
      soglia_colore: 0,
      omaggi: "",
    });
    setItems([]);
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setShowAddProduct(false);
      setEditingItem(null);
      if (!editQuote) resetForm();
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto" isDirty={!!formData.client_id || items.length > 0}>
        <DialogHeader>
          <DialogTitle className="font-heading text-xl flex items-center gap-2">
            <PrinterIcon className="w-5 h-5 text-primary" />
            {editQuote ? "Modifica Preventivo Noleggio" : "Nuovo Preventivo Noleggio"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-2">
          <Accordion type="multiple" defaultValue={["cliente", "beni", "copie", "condizioni"]} className="space-y-2">
            {/* === SEZIONE CLIENTE === */}
            <AccordionItem value="cliente" className="border rounded-lg px-4">
              <AccordionTrigger className="font-heading font-semibold text-foreground">
                Dati Cliente
              </AccordionTrigger>
              <AccordionContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 pb-4">
                  <div className="space-y-2">
                    <Label>Seleziona Cliente</Label>
                    <Select value={formData.client_id} onValueChange={handleClientSelect}>
                      <SelectTrigger>
                        <SelectValue placeholder="Da anagrafica..." />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.company_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clientName">Ragione Sociale *</Label>
                    <Input
                      id="clientName"
                      value={formData.clientName}
                      onChange={(e) => setFormData(prev => ({ ...prev, clientName: e.target.value }))}
                      placeholder="Nome azienda"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clientEmail">Email</Label>
                    <Input
                      id="clientEmail"
                      type="email"
                      value={formData.clientEmail}
                      onChange={(e) => setFormData(prev => ({ ...prev, clientEmail: e.target.value }))}
                      placeholder="email@azienda.it"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clientPhone">Telefono</Label>
                    <Input
                      id="clientPhone"
                      value={formData.clientPhone}
                      onChange={(e) => setFormData(prev => ({ ...prev, clientPhone: e.target.value }))}
                      placeholder="+39 0XX XXXXXXX"
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* === SEZIONE BENI === */}
            <AccordionItem value="beni" className="border rounded-lg px-4">
              <AccordionTrigger className="font-heading font-semibold text-foreground">
                Beni ({items.length})
                {totalMonthlyFee > 0 && (
                  <span className="ml-auto mr-4 text-sm font-normal text-primary">
                    Canone: €{totalMonthlyFee.toFixed(2)}/mese
                    {totalSaleValue > 0 && ` | Vendita: €${totalSaleValue.toFixed(2)}`}
                  </span>
                )}
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 pt-2 pb-4">
                  {!showAddProduct && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => { setEditingItem(null); setShowAddProduct(true); }}
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Aggiungi Prodotto
                    </Button>
                  )}

                  {showAddProduct ? (
                    <ProductItemForm
                      mode="rental"
                      item={editingItem}
                      onSave={handleAddItem}
                      onCancel={() => { setShowAddProduct(false); setEditingItem(null); }}
                      onDelete={editingItem ? () => {
                        handleDeleteItem(editingItem.id);
                        setShowAddProduct(false);
                        setEditingItem(null);
                      } : undefined}
                      showRentalSaleToggle
                      contatoreUnico={formData.contatore_unico}
                    />
                  ) : (
                    <QuoteItemsList
                      items={items}
                      mode="rental"
                      onEdit={handleEditItem}
                      onDelete={handleDeleteItem}
                    />
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* === SEZIONE COPIE E CONGUAGLIO === */}
            <AccordionItem value="copie" className="border rounded-lg px-4">
              <AccordionTrigger className="font-heading font-semibold text-foreground">
                Copie e Conguaglio
              </AccordionTrigger>
              <AccordionContent>
                <div className="pt-2 pb-4">
                  <QuoteCopieConguaglioSection
                    data={{
                      contatore_unico: formData.contatore_unico,
                      included_copies_bw: formData.included_copies_bw,
                      included_copies_color: formData.included_copies_color,
                      eccedenza_bw: formData.eccedenza_bw,
                      eccedenza_colore: formData.eccedenza_colore,
                      eccedenza_scansioni: formData.eccedenza_scansioni,
                      conguaglio_copie_bw: formData.conguaglio_copie_bw,
                      conguaglio_copie_colore: formData.conguaglio_copie_colore,
                      conguaglio_eccedenze: formData.conguaglio_eccedenze,
                      soglia_bw: formData.soglia_bw,
                      soglia_colore: formData.soglia_colore,
                      copy_cost_bw: formData.copy_cost_bw,
                      copy_cost_color: formData.copy_cost_color,
                      omaggi: formData.omaggi,
                    }}
                    onChange={handleCopieChange}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* === SEZIONE CONDIZIONI CONTRATTUALI === */}
            <AccordionItem value="condizioni" className="border rounded-lg px-4">
              <AccordionTrigger className="font-heading font-semibold text-foreground">
                Condizioni Contrattuali
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4 pt-2 pb-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label>Durata Contratto</Label>
                      <Select
                        value={String(formData.duration)}
                        onValueChange={(value) => setFormData(prev => ({ ...prev, duration: parseInt(value) }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="12">12 mesi</SelectItem>
                          <SelectItem value="24">24 mesi</SelectItem>
                          <SelectItem value="36">36 mesi</SelectItem>
                          <SelectItem value="48">48 mesi</SelectItem>
                          <SelectItem value="60">60 mesi</SelectItem>
                          <SelectItem value="72">72 mesi</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>SLA (Intervento)</Label>
                      <Select
                        value={formData.sla}
                        onValueChange={(value: "48h" | "24h" | "8h") => setFormData(prev => ({ ...prev, sla: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="48h">48 ore</SelectItem>
                          <SelectItem value="24h">24 ore</SelectItem>
                          <SelectItem value="8h">8 ore (Priority)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="validDays">Validità (giorni)</Label>
                      <Input
                        id="validDays"
                        type="number"
                        value={formData.validDays}
                        onChange={(e) => setFormData(prev => ({ ...prev, validDays: parseInt(e.target.value) || 30 }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="earlyTerminationPenalty">Penale Recesso (€)</Label>
                      <Input
                        id="earlyTerminationPenalty"
                        type="number"
                        step="0.01"
                        value={formData.earlyTerminationPenalty}
                        onChange={(e) => setFormData(prev => ({ ...prev, earlyTerminationPenalty: parseFloat(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="assistanceIncluded">Assistenza</Label>
                      <Switch
                        id="assistanceIncluded"
                        checked={formData.assistanceIncluded}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, assistanceIncluded: checked }))}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="tonerIncluded">Toner Incluso</Label>
                      <Switch
                        id="tonerIncluded"
                        checked={formData.tonerIncluded}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, tonerIncluded: checked }))}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="installation">Installazione</Label>
                      <Switch
                        id="installation"
                        checked={formData.installation}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, installation: checked }))}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="oldMachinePickup">Ritiro Usato</Label>
                      <Switch
                        id="oldMachinePickup"
                        checked={formData.oldMachinePickup}
                        onCheckedChange={(checked) => setFormData(prev => ({ ...prev, oldMachinePickup: checked }))}
                      />
                    </div>
                  </div>

                  {formData.assistanceIncluded && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Tipo Assistenza</Label>
                        <Select
                          value={formData.assistanceType}
                          onValueChange={(value: "full" | "partial") => setFormData(prev => ({ ...prev, assistanceType: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="full">Full (tutto incluso)</SelectItem>
                            <SelectItem value="partial">Parziale</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          {/* Notes Section */}
          <div className="space-y-2 pt-4">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Note aggiuntive, condizioni particolari..."
              rows={3}
            />
          </div>

          {/* Riepilogo Totali */}
          {items.length > 0 && (
            <div className="p-4 bg-gradient-to-br from-primary/5 to-muted/50 rounded-xl border border-primary/10">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-primary">€{totalMonthlyFee.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Canone Mensile</p>
                </div>
                <div className="border-x border-border">
                  <p className="text-2xl font-bold text-foreground">{formData.duration}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Mesi</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-success">€{(totalMonthlyFee * formData.duration + totalSaleValue).toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Valore Totale</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              <X className="w-4 h-4 mr-2" />
              Annulla
            </Button>
            <Button type="submit" disabled={items.length === 0}>
              <Save className="w-4 h-4 mr-2" />
              Salva Preventivo
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default QuoteFormDialog;
