import { useState, useEffect } from "react";
import { X, Save, Plus, ShoppingCart } from "lucide-react";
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
import { toast } from "sonner";
import { useClients } from "@/hooks/useClients";
import { useSalesQuoteItems } from "@/hooks/useSalesQuoteItems";
import { type SalesQuote } from "@/hooks/useSalesQuotes";
import ProductItemForm from "./ProductItemForm";
import QuoteItemsList from "./QuoteItemsList";

interface SalesQuoteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit?: (data: any) => void;
  editQuote?: SalesQuote | null;
}

export default function SalesQuoteFormDialog({ open, onOpenChange, onSubmit, editQuote }: SalesQuoteFormDialogProps) {
  const { data: clients = [] } = useClients();
  const { data: existingItems = [] } = useSalesQuoteItems(editQuote?.id);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    client_id: "",
    client_name: "",
    client_email: "",
    client_phone: "",
    client_address: "",
    installation_included: true,
    training_included: false,
    old_machine_pickup: false,
    old_machine_brand: "",
    old_machine_model: "",
    old_machine_value: 0,
    notes: "",
    valid_days: 30,
  });

  const [items, setItems] = useState<any[]>([]);

  // Popola il form quando si modifica un preventivo esistente
  useEffect(() => {
    if (editQuote && open) {
      setFormData({
        client_id: editQuote.client_id || "",
        client_name: editQuote.client_name,
        client_email: editQuote.client_email || "",
        client_phone: editQuote.client_phone || "",
        client_address: editQuote.client_address || "",
        installation_included: editQuote.installation_included ?? true,
        training_included: editQuote.training_included ?? false,
        old_machine_pickup: editQuote.old_machine_pickup ?? false,
        old_machine_brand: editQuote.old_machine_brand || "",
        old_machine_model: editQuote.old_machine_model || "",
        old_machine_value: editQuote.old_machine_value || 0,
        notes: editQuote.notes || "",
        valid_days: editQuote.valid_days || 30,
      });
    }
  }, [editQuote, open]);

  // Popola gli items esistenti quando disponibili
  useEffect(() => {
    if (existingItems.length > 0 && editQuote) {
      setItems(existingItems.map(item => ({
        ...item,
        id: item.id,
      })));
    }
  }, [existingItems, editQuote]);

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

  const getTotalPrice = () => {
    const itemsTotal = items.reduce((acc, item) => acc + Number(item.final_price || 0), 0);
    const tradeInValue = formData.old_machine_pickup ? formData.old_machine_value : 0;
    return itemsTotal - tradeInValue;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.client_name) {
      toast.error("Inserisci il nome del cliente");
      return;
    }

    if (items.length === 0) {
      toast.error("Aggiungi almeno un prodotto");
      return;
    }

    // Prendi dati dal primo prodotto per compatibilità con la tabella esistente
    const firstItem = items.find(i => i.product_category === "stampante") || items[0];
    const totalListPrice = items.reduce((acc, i) => acc + (Number(i.list_price) * i.quantity), 0);
    const totalFinalPrice = getTotalPrice();
    
    const quoteData = {
      ...formData,
      brand: firstItem.brand || "Vari",
      model: items.length === 1 ? firstItem.model : `${items.length} prodotti`,
      machine_type: firstItem.machine_type || "colore",
      machine_condition: firstItem.machine_condition || "nuovo",
      list_price: totalListPrice,
      discount_percentage: totalListPrice > 0 ? ((totalListPrice - totalFinalPrice) / totalListPrice * 100) : 0,
      discount_amount: totalListPrice - totalFinalPrice,
      final_price: totalFinalPrice,
      warranty_months: firstItem.warranty_months || 12,
      items,
    };

    try {
      onSubmit?.({ ...quoteData, id: editQuote?.id });
      toast.success(editQuote ? "Preventivo aggiornato con successo" : "Preventivo salvato con successo");
      onOpenChange(false);
      // Reset solo se non stiamo modificando
      if (!editQuote) {
        setFormData({
          client_id: "",
          client_name: "",
          client_email: "",
          client_phone: "",
          client_address: "",
          installation_included: true,
          training_included: false,
          old_machine_pickup: false,
          old_machine_brand: "",
          old_machine_model: "",
          old_machine_value: 0,
          notes: "",
          valid_days: 30,
        });
        setItems([]);
      }
    } catch (error) {
      toast.error("Errore nel salvataggio del preventivo");
    }
  };

  // Reset quando si chiude il dialog
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setShowAddProduct(false);
      setEditingItem(null);
      if (!editQuote) {
        setFormData({
          client_id: "",
          client_name: "",
          client_email: "",
          client_phone: "",
          client_address: "",
          installation_included: true,
          training_included: false,
          old_machine_pickup: false,
          old_machine_brand: "",
          old_machine_model: "",
          old_machine_value: 0,
          notes: "",
          valid_days: 30,
        });
        setItems([]);
      }
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-primary" />
            {editQuote ? "Modifica Preventivo Vendita" : "Nuovo Preventivo Vendita"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Client Section */}
          <div className="space-y-4">
            <h3 className="font-heading font-semibold text-foreground border-b border-border pb-2">
              Dati Cliente
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                <Label htmlFor="client_name">Ragione Sociale *</Label>
                <Input
                  id="client_name"
                  value={formData.client_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, client_name: e.target.value }))}
                  placeholder="Nome azienda"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client_email">Email</Label>
                <Input
                  id="client_email"
                  type="email"
                  value={formData.client_email}
                  onChange={(e) => setFormData(prev => ({ ...prev, client_email: e.target.value }))}
                  placeholder="email@azienda.it"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client_phone">Telefono</Label>
                <Input
                  id="client_phone"
                  value={formData.client_phone}
                  onChange={(e) => setFormData(prev => ({ ...prev, client_phone: e.target.value }))}
                  placeholder="+39 0XX XXXXXXX"
                />
              </div>
            </div>
          </div>

          {/* Products Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="font-heading font-semibold text-foreground">
                Prodotti ({items.length})
              </h3>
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
            </div>

            {showAddProduct ? (
              <ProductItemForm
                mode="sale"
                item={editingItem}
                onSave={handleAddItem}
                onCancel={() => { setShowAddProduct(false); setEditingItem(null); }}
                onDelete={editingItem ? () => {
                  handleDeleteItem(editingItem.id);
                  setShowAddProduct(false);
                  setEditingItem(null);
                } : undefined}
              />
            ) : (
              <QuoteItemsList
                items={items}
                mode="sale"
                onEdit={handleEditItem}
                onDelete={handleDeleteItem}
              />
            )}
          </div>

          {/* Options Section */}
          <div className="space-y-4">
            <h3 className="font-heading font-semibold text-foreground border-b border-border pb-2">
              Opzioni
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="installation">Installazione</Label>
                <Switch
                  id="installation"
                  checked={formData.installation_included}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, installation_included: checked }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="training">Formazione</Label>
                <Switch
                  id="training"
                  checked={formData.training_included}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, training_included: checked }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="oldMachine">Ritiro Usato</Label>
                <Switch
                  id="oldMachine"
                  checked={formData.old_machine_pickup}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, old_machine_pickup: checked }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="validDays">Validità (giorni)</Label>
                <Input
                  id="validDays"
                  type="number"
                  value={formData.valid_days}
                  onChange={(e) => setFormData(prev => ({ ...prev, valid_days: parseInt(e.target.value) || 30 }))}
                />
              </div>
            </div>

            {formData.old_machine_pickup && (
              <div className="grid grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="space-y-2">
                  <Label>Marca Usato</Label>
                  <Input
                    value={formData.old_machine_brand}
                    onChange={(e) => setFormData(prev => ({ ...prev, old_machine_brand: e.target.value }))}
                    placeholder="es. HP"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Modello Usato</Label>
                  <Input
                    value={formData.old_machine_model}
                    onChange={(e) => setFormData(prev => ({ ...prev, old_machine_model: e.target.value }))}
                    placeholder="es. LaserJet Pro"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Valutazione Usato (€)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.old_machine_value}
                    onChange={(e) => setFormData(prev => ({ ...prev, old_machine_value: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Notes Section */}
          <div className="space-y-2">
            <Label htmlFor="notes">Note</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Note aggiuntive, condizioni particolari..."
              rows={3}
            />
          </div>

          {/* Total and Actions */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-lg">
              <span className="text-muted-foreground">Totale Preventivo: </span>
              <span className="font-bold text-xl">€ {getTotalPrice().toLocaleString()} + IVA</span>
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                <X className="w-4 h-4 mr-2" />
                Annulla
              </Button>
              <Button type="submit" disabled={items.length === 0}>
                <Save className="w-4 h-4 mr-2" />
                Salva Preventivo
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
