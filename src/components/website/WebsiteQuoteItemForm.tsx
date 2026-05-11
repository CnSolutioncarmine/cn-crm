import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  WebsiteItemCategory, 
  RecurringPeriod, 
  CATEGORY_CONFIG,
  WebsiteQuoteItem,
  CreateWebsiteQuoteItemData 
} from "@/hooks/useWebsiteQuoteItems";
import { useWebsiteServiceCatalog, WebsiteServiceCatalogItem } from "@/hooks/useWebsiteServiceCatalog";
import { Plus, Package } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteId: string;
  item?: WebsiteQuoteItem;
  onSave: (data: CreateWebsiteQuoteItemData | Partial<WebsiteQuoteItem>) => void;
  maxSortOrder?: number;
}

export function WebsiteQuoteItemForm({ 
  open, 
  onOpenChange, 
  quoteId, 
  item, 
  onSave,
  maxSortOrder = 0 
}: Props) {
  const { data: catalogItems = [] } = useWebsiteServiceCatalog();
  const isEditing = !!item;
  
  const [category, setCategory] = useState<WebsiteItemCategory>(item?.category || 'sviluppo');
  const [name, setName] = useState(item?.name || '');
  const [description, setDescription] = useState(item?.description || '');
  const [quantity, setQuantity] = useState(item?.quantity || 1);
  const [unitPrice, setUnitPrice] = useState(item?.unit_price || 0);
  const [isRecurring, setIsRecurring] = useState(item?.is_recurring || false);
  const [recurringPeriod, setRecurringPeriod] = useState<RecurringPeriod | ''>(item?.recurring_period || '');
  const [discountPercent, setDiscountPercent] = useState(item?.discount_percent || 0);
  const [notes, setNotes] = useState(item?.notes || '');

  const filteredCatalog = catalogItems.filter(c => c.category === category && c.is_active);

  const handleCatalogSelect = (catalogItem: WebsiteServiceCatalogItem) => {
    setName(catalogItem.name);
    setDescription(catalogItem.description || '');
    setUnitPrice(catalogItem.default_price);
    setIsRecurring(catalogItem.is_recurring);
    setRecurringPeriod(catalogItem.recurring_period || '');
  };

  const handleSubmit = () => {
    if (!name.trim()) return;

    const data: CreateWebsiteQuoteItemData = {
      quote_id: quoteId,
      category,
      name: name.trim(),
      description: description.trim() || undefined,
      quantity,
      unit_price: unitPrice,
      is_recurring: isRecurring,
      recurring_period: isRecurring ? (recurringPeriod as RecurringPeriod) || undefined : undefined,
      discount_percent: discountPercent,
      notes: notes.trim() || undefined,
      sort_order: item?.sort_order ?? maxSortOrder + 1,
    };

    onSave(isEditing ? { id: item.id, ...data } : data);
    onOpenChange(false);
    resetForm();
  };

  const resetForm = () => {
    setCategory('sviluppo');
    setName('');
    setDescription('');
    setQuantity(1);
    setUnitPrice(0);
    setIsRecurring(false);
    setRecurringPeriod('');
    setDiscountPercent(0);
    setNotes('');
  };

  const subtotal = quantity * unitPrice;
  const discount = subtotal * (discountPercent / 100);
  const total = subtotal - discount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEditing ? 'Modifica Voce' : 'Aggiungi Voce'}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          {/* Category */}
          <div className="grid gap-2">
            <Label>Categoria *</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as WebsiteItemCategory)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    <span className={`inline-flex items-center gap-2 px-2 py-0.5 rounded text-xs font-medium ${config.color}`}>
                      {config.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Catalog Quick Select */}
          {filteredCatalog.length > 0 && (
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Seleziona da catalogo
              </Label>
              <div className="flex flex-wrap gap-2">
                {filteredCatalog.map(catalogItem => (
                  <Button
                    key={catalogItem.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCatalogSelect(catalogItem)}
                    className="text-xs"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    {catalogItem.name}
                    <span className="ml-1 text-muted-foreground">
                      €{catalogItem.default_price.toFixed(2)}
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Name */}
          <div className="grid gap-2">
            <Label htmlFor="name">Nome servizio *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Es: Pagina aggiuntiva, Hosting annuale..."
            />
          </div>

          {/* Description */}
          <div className="grid gap-2">
            <Label htmlFor="description">Descrizione</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrizione dettagliata del servizio..."
              rows={2}
            />
          </div>

          {/* Quantity & Price */}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="quantity">Quantità</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="unitPrice">Prezzo unitario (€)</Label>
              <Input
                id="unitPrice"
                type="number"
                min="0"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>

          {/* Recurring */}
          <div className="grid gap-4 p-4 border rounded-lg bg-muted/30">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="recurring">Costo ricorrente</Label>
                <p className="text-sm text-muted-foreground">
                  Attiva per canoni mensili o annuali
                </p>
              </div>
              <Switch
                id="recurring"
                checked={isRecurring}
                onCheckedChange={setIsRecurring}
              />
            </div>
            
            {isRecurring && (
              <div className="grid gap-2">
                <Label>Periodo</Label>
                <Select 
                  value={recurringPeriod} 
                  onValueChange={(v) => setRecurringPeriod(v as RecurringPeriod)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleziona periodo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mensile">Mensile</SelectItem>
                    <SelectItem value="annuale">Annuale</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Discount */}
          <div className="grid gap-2">
            <Label htmlFor="discount">Sconto (%)</Label>
            <Input
              id="discount"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(parseFloat(e.target.value) || 0)}
            />
          </div>

          {/* Notes */}
          <div className="grid gap-2">
            <Label htmlFor="notes">Note interne</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note interne (non visibili al cliente)..."
              rows={2}
            />
          </div>

          {/* Summary */}
          <div className="p-4 border rounded-lg bg-primary/5">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Subtotale:</span>
                <span>€{subtotal.toFixed(2)}</span>
              </div>
              {discountPercent > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Sconto ({discountPercent}%):</span>
                  <span>-€{discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base pt-2 border-t">
                <span>Totale voce:</span>
                <span>
                  €{total.toFixed(2)}
                  {isRecurring && recurringPeriod && (
                    <span className="text-muted-foreground font-normal">
                      /{recurringPeriod === 'mensile' ? 'mese' : 'anno'}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={!name.trim()}>
            {isEditing ? 'Salva modifiche' : 'Aggiungi voce'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
