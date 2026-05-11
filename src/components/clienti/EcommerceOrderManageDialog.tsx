import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Package, Truck, MapPin, Calendar, Euro, Send, Plus, Trash2, Pencil, Save, X, Loader2, Clock, Search, Ban
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  useUpdateOrderStatus, useUpdateOrderNotes, useAddOrderNote, useOrderNotes,
  useAddOrderItem, useUpdateOrderItem, useDeleteOrderItem, useSendOrderEmail,
  useEcommerceOrder, useSearchCatalogProducts, useUpdatePaymentStatus, useCancelOrder,
} from '@/hooks/useEcommerceOrderManagement';

const ORDER_STATUSES = [
  { value: 'pending', label: 'In attesa' },
  { value: 'confirmed', label: 'Confermato' },
  { value: 'processing', label: 'In elaborazione' },
  { value: 'shipped', label: 'Spedito' },
  { value: 'delivered', label: 'Consegnato' },
  { value: 'cancelled', label: 'Annullato' },
];

const PAYMENT_STATUSES: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'In attesa', variant: 'secondary' },
  paid: { label: 'Pagato', variant: 'default' },
  failed: { label: 'Fallito', variant: 'destructive' },
  refunded: { label: 'Rimborsato', variant: 'outline' },
};

const NOTE_TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  internal: { label: 'Nota', icon: '📝' },
  status_change: { label: 'Cambio stato', icon: '🔄' },
  email_sent: { label: 'Email', icon: '📧' },
  item_change: { label: 'Prodotto', icon: '📦' },
};

interface Props {
  orderId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId?: string;
}

export function EcommerceOrderManageDialog({ orderId, open, onOpenChange, clientId }: Props) {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id || '';
  const { data: order, isLoading } = useEcommerceOrder(orderId || undefined);

  if (!orderId) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        {isLoading || !order ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Gestione Ordine {order.order_number}
              </DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="overview">Panoramica</TabsTrigger>
                <TabsTrigger value="items">Prodotti</TabsTrigger>
                <TabsTrigger value="notes">Note & Storico</TabsTrigger>
                <TabsTrigger value="email">Email</TabsTrigger>
              </TabsList>
              <ScrollArea className="max-h-[65vh] mt-4">
                <TabsContent value="overview" className="space-y-4 pr-4">
                  <OverviewTab order={order} companyId={companyId} />
                </TabsContent>
                <TabsContent value="items" className="space-y-4 pr-4">
                  <ItemsTab orderId={order.id} companyId={companyId} clientId={clientId} />
                </TabsContent>
                <TabsContent value="notes" className="space-y-4 pr-4">
                  <NotesTab orderId={order.id} companyId={companyId} orderNotes={order.notes} />
                </TabsContent>
                <TabsContent value="email" className="space-y-4 pr-4">
                  <EmailTab order={order} companyId={companyId} />
                </TabsContent>
              </ScrollArea>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// === OVERVIEW TAB ===
function OverviewTab({ order, companyId }: { order: any; companyId: string }) {
  const [status, setStatus] = useState(order.order_status);
  const [paymentStatus, setPaymentStatus] = useState(order.payment_status);
  const [trackingNumber, setTrackingNumber] = useState(order.tracking_number || '');
  const [trackingUrl, setTrackingUrl] = useState(order.tracking_url || '');
  const [autoEmail, setAutoEmail] = useState(true);
  const updateStatus = useUpdateOrderStatus(order.id);
  const updatePayment = useUpdatePaymentStatus(order.id);
  const cancelOrder = useCancelOrder(order.id);

  useEffect(() => {
    if (!updateStatus.isPending && !updatePayment.isPending) {
      setStatus(order.order_status);
      setPaymentStatus(order.payment_status);
      setTrackingNumber(order.tracking_number || '');
      setTrackingUrl(order.tracking_url || '');
    }
  }, [order.order_status, order.payment_status, order.tracking_number, order.tracking_url, order.updated_at, updateStatus.isPending, updatePayment.isPending]);

  const handleSave = () => {
    const statusChanged = status !== order.order_status;
    const paymentChanged = paymentStatus !== order.payment_status;

    if (statusChanged || trackingNumber !== (order.tracking_number || '') || trackingUrl !== (order.tracking_url || '')) {
      updateStatus.mutate({
        status,
        tracking_number: trackingNumber || undefined,
        tracking_url: trackingUrl || undefined,
        sendEmail: autoEmail && statusChanged,
      });
    }

    if (paymentChanged) {
      updatePayment.mutate(paymentStatus);
    }
  };

  const isCancelled = order.order_status === 'cancelled';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Data ordine</p>
          <p className="font-medium flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {format(new Date(order.created_at), 'dd MMMM yyyy, HH:mm', { locale: it })}
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Cliente</p>
          <p className="font-medium">{order.customer_name}</p>
          <p className="text-sm text-muted-foreground">{order.customer_email}</p>
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <p className="text-sm font-medium flex items-center gap-2">
          <MapPin className="h-4 w-4" /> Indirizzo di spedizione
        </p>
        <p className="text-muted-foreground">
          {order.shipping_address}<br />
          {order.shipping_postal_code} {order.shipping_city} ({order.shipping_province})
        </p>
      </div>

      <Separator />

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Stato ordine</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ORDER_STATUSES.map(s => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Stato pagamento</Label>
            <Select value={paymentStatus} onValueChange={setPaymentStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PAYMENT_STATUSES).map(([value, cfg]) => (
                  <SelectItem key={value} value={value}>{cfg.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Numero tracking</Label>
          <Input value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} placeholder="Es. 1Z999AA..." />
        </div>
        <div className="space-y-2">
          <Label>URL tracking</Label>
          <Input value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} placeholder="https://..." />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Switch checked={autoEmail} onCheckedChange={setAutoEmail} id="auto-email" />
            <Label htmlFor="auto-email" className="text-sm">Invia email automatica al cambio stato</Label>
          </div>
        </div>

        {status === 'shipped' && !trackingNumber && !trackingUrl && autoEmail && (
          <p className="text-xs text-amber-600">⚠️ Email spedizione non verrà inviata senza numero tracking o URL</p>
        )}

        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={updateStatus.isPending || updatePayment.isPending}>
            {(updateStatus.isPending || updatePayment.isPending) ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salva modifiche
          </Button>

          {!isCancelled && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={cancelOrder.isPending}>
                  <Ban className="h-4 w-4 mr-2" />
                  Annulla ordine
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Annullare l'ordine {order.order_number}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Questa azione imposterà lo stato dell'ordine come annullato e invierà un'email di notifica al cliente.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>No, mantieni</AlertDialogCancel>
                  <AlertDialogAction onClick={() => cancelOrder.mutate({ sendEmail: true })}>
                    Sì, annulla ordine
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Subtotale</span>
          <span>€{order.subtotal?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Spedizione</span>
          <span>€{order.shipping_cost?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">IVA</span>
          <span>€{order.vat_amount?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
        <Separator />
        <div className="flex justify-between text-lg font-bold">
          <span>Totale</span>
          <span>€{order.total?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
      </div>
    </div>
  );
}

// === ITEMS TAB ===
function ItemsTab({ orderId, companyId, clientId }: { orderId: string; companyId: string; clientId?: string }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState(0);
  const [editPrice, setEditPrice] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<Array<{
    product_id: string; sku: string; name: string; quantity: number;
    unit_price: number; unit_price_ex_vat: number; vat_rate: number;
    purchase_price: number;
  }>>([]);

  const { data: items, isLoading } = useQuery({
    queryKey: ['ecommerce-order-items', orderId],
    queryFn: async () => {
      const { data, error } = await supabase.from('ecommerce_order_items').select('*').eq('order_id', orderId).order('created_at');
      if (error) throw error;
      return data;
    },
  });

  const { data: searchResults, isLoading: isSearching } = useSearchCatalogProducts(companyId, productSearch, clientId);

  const addItem = useAddOrderItem(orderId);
  const updateItem = useUpdateOrderItem();
  const deleteItem = useDeleteOrderItem();

  const startEdit = (item: any) => {
    setEditingId(item.id);
    setEditQty(item.quantity);
    setEditPrice(item.unit_price);
  };

  const saveEdit = () => {
    if (!editingId) return;
    updateItem.mutate({ id: editingId, orderId, quantity: editQty, unit_price: editPrice });
    setEditingId(null);
  };

  const addProductToList = (product: any) => {
    if (selectedProducts.find(p => p.sku === product.sku)) return;

    const vatRate = 22;
    setSelectedProducts(prev => [...prev, {
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      quantity: 1,
      unit_price: product.client_price_incl_vat || product.recommended_sale_price || 0,
      unit_price_ex_vat: product.client_price_ex_vat || Number(product.purchase_price) * 1.30 || 0,
      vat_rate: vatRate,
      purchase_price: Number(product.purchase_price) || 0,
    }]);
    setProductSearch('');
  };

  const updateSelectedQty = (sku: string, qty: number) => {
    setSelectedProducts(prev => prev.map(p => p.sku === sku ? { ...p, quantity: Math.max(1, qty) } : p));
  };

  const removeFromSelected = (sku: string) => {
    setSelectedProducts(prev => prev.filter(p => p.sku !== sku));
  };

  const handleAddAll = async () => {
    for (const item of selectedProducts) {
      await addItem.mutateAsync(item);
    }
    setSelectedProducts([]);
    setShowAdd(false);
  };

  if (isLoading) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>;

  return (
    <div className="space-y-4">
      {items?.map(item => (
        <div key={item.id} className="flex items-center gap-3 p-3 rounded-lg border">
          {editingId === item.id ? (
            <>
              <div className="flex-1 space-y-2">
                <p className="font-medium">{item.name}</p>
                <div className="flex gap-2">
                  <div className="w-24">
                    <Label className="text-xs">Qtà</Label>
                    <Input type="number" value={editQty} onChange={e => setEditQty(Number(e.target.value))} />
                  </div>
                  <div className="w-32">
                    <Label className="text-xs">Prezzo €</Label>
                    <Input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(Number(e.target.value))} />
                  </div>
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={saveEdit}><Save className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => setEditingId(null)}><X className="h-4 w-4" /></Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1">
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">SKU: {item.sku} • Qtà: {item.quantity}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">€{item.line_total?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-muted-foreground">€{item.unit_price?.toLocaleString('it-IT', { minimumFractionDigits: 2 })} cad.</p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => startEdit(item)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" onClick={() => { if (confirm('Rimuovere questo prodotto?')) deleteItem.mutate({ id: item.id, orderId }); }}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </>
          )}
        </div>
      ))}

      {showAdd ? (
        <div className="p-4 rounded-lg border border-dashed space-y-3">
          {/* Search bar */}
          <div className="relative">
            <Label>Cerca prodotto nel catalogo</Label>
            <div className="relative mt-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                placeholder="Cerca per nome o SKU (min 2 caratteri)..."
                className="pl-9"
              />
            </div>

            {/* Search results dropdown */}
            {productSearch.length >= 2 && (
              <div className="absolute z-50 w-full mt-1 bg-popover border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {isSearching ? (
                  <div className="p-3 text-center text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> Ricerca...</div>
                ) : searchResults?.length === 0 ? (
                  <div className="p-3 text-center text-sm text-muted-foreground">Nessun prodotto trovato</div>
                ) : (
                  searchResults?.map((product: any) => {
                    const purchasePrice = Number(product.purchase_price) || 0;
                    const purchasePriceInclVat = Math.round(purchasePrice * 1.22 * 100) / 100;
                    const sellPriceInclVat = product.client_price_incl_vat || 0;
                    const margin = sellPriceInclVat > 0 && purchasePriceInclVat > 0
                      ? Math.round((sellPriceInclVat - purchasePriceInclVat) / purchasePriceInclVat * 10000) / 100
                      : 0;
                    return (
                      <button
                        key={product.id}
                        className="w-full text-left px-3 py-2 hover:bg-accent flex items-center justify-between text-sm"
                        onClick={() => addProductToList(product)}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{product.name}</p>
                          <p className="text-xs text-muted-foreground">SKU: {product.sku}{product.brand ? ` • ${product.brand}` : ''}</p>
                        </div>
                        <div className="text-right ml-2 shrink-0 space-y-0.5">
                          <p className="text-xs font-semibold text-primary">
                            Vendita: €{sellPriceInclVat.toLocaleString('it-IT', { minimumFractionDigits: 2 })} <span className="text-muted-foreground font-normal">(IVA incl.)</span>
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            Acquisto: €{purchasePriceInclVat.toLocaleString('it-IT', { minimumFractionDigits: 2 })} (IVA incl.)
                          </p>
                          <p className={`text-[10px] font-medium ${margin > 0 ? 'text-green-600' : 'text-destructive'}`}>
                            Margine: {margin.toFixed(1)}%
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Selected products list */}
          {selectedProducts.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm">Prodotti selezionati ({selectedProducts.length})</Label>
              {selectedProducts.map(p => {
                const purchasePriceInclVat = Math.round(p.purchase_price * 1.22 * 100) / 100;
                const margin = p.unit_price > 0 && purchasePriceInclVat > 0
                  ? Math.round((p.unit_price - purchasePriceInclVat) / purchasePriceInclVat * 10000) / 100
                  : 0;
                return (
                <div key={p.sku} className="flex items-center gap-2 p-2 rounded border bg-muted/30">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      SKU: {p.sku} • Vendita: €{p.unit_price.toFixed(2)} (IVA incl.) • Acquisto: €{purchasePriceInclVat.toFixed(2)} (IVA incl.)
                      <span className={`ml-1 font-medium ${margin > 0 ? 'text-green-600' : 'text-destructive'}`}>• Margine: {margin.toFixed(1)}%</span>
                    </p>
                  </div>
                  <div className="w-20">
                    <Input
                      type="number"
                      min={1}
                      value={p.quantity}
                      onChange={e => updateSelectedQty(p.sku, Number(e.target.value))}
                      className="h-8 text-sm"
                    />
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => removeFromSelected(p.sku)}>
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                );
              })}
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={handleAddAll} disabled={selectedProducts.length === 0 || addItem.isPending}>
              {addItem.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Aggiungi {selectedProducts.length > 0 ? `(${selectedProducts.length})` : ''}
            </Button>
            <Button variant="outline" onClick={() => { setShowAdd(false); setSelectedProducts([]); setProductSearch(''); }}>Annulla</Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4 mr-2" /> Aggiungi prodotto
        </Button>
      )}
    </div>
  );
}

// === NOTES TAB ===
function NotesTab({ orderId, companyId, orderNotes }: { orderId: string; companyId: string; orderNotes: string | null }) {
  const [internalNotes, setInternalNotes] = useState(orderNotes || '');
  const [newNote, setNewNote] = useState('');
  const updateNotes = useUpdateOrderNotes(orderId);
  const addNote = useAddOrderNote(orderId, companyId);
  const { data: notes, isLoading } = useOrderNotes(orderId);

  useEffect(() => {
    setInternalNotes(orderNotes || '');
  }, [orderNotes]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label>Note ordine (visibili anche al cliente)</Label>
        <Textarea value={internalNotes} onChange={e => setInternalNotes(e.target.value)} rows={3} />
        <Button size="sm" onClick={() => updateNotes.mutate(internalNotes)} disabled={updateNotes.isPending}>
          <Save className="h-3 w-3 mr-1" /> Salva note
        </Button>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>Aggiungi nota interna</Label>
        <div className="flex gap-2">
          <Input value={newNote} onChange={e => setNewNote(e.target.value)} placeholder="Scrivi una nota..." onKeyDown={e => { if (e.key === 'Enter' && newNote.trim()) { addNote.mutate(newNote.trim()); setNewNote(''); }}} />
          <Button size="sm" onClick={() => { if (newNote.trim()) { addNote.mutate(newNote.trim()); setNewNote(''); }}} disabled={!newNote.trim() || addNote.isPending}>
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>Storico attività</Label>
        {isLoading ? (
          <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>
        ) : notes?.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Nessuna attività registrata</p>
        ) : (
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {notes?.map(note => {
              const typeConfig = NOTE_TYPE_LABELS[note.note_type] || NOTE_TYPE_LABELS.internal;
              return (
                <div key={note.id} className="flex gap-3 p-3 rounded-lg bg-muted/50 text-sm">
                  <span className="text-lg">{typeConfig.icon}</span>
                  <div className="flex-1">
                    <p>{note.content}</p>
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {format(new Date(note.created_at), 'dd MMM yyyy HH:mm', { locale: it })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// === EMAIL TAB ===
function EmailTab({ order, companyId }: { order: any; companyId: string }) {
  const [subject, setSubject] = useState(`Aggiornamento ordine ${order.order_number}`);
  const [body, setBody] = useState('');
  const sendEmail = useSendOrderEmail();

  const templates = [
    {
      label: 'Conferma ordine',
      subject: `Ordine ${order.order_number} confermato`,
      body: `<p>Gentile ${order.customer_name},</p><p>Il suo ordine <strong>${order.order_number}</strong> è stato confermato e verrà elaborato al più presto.</p><p>Cordiali saluti</p>`,
    },
    {
      label: 'Ordine spedito',
      subject: `Ordine ${order.order_number} spedito`,
      body: `<p>Gentile ${order.customer_name},</p><p>Il suo ordine <strong>${order.order_number}</strong> è stato spedito.${order.tracking_number ? `</p><p>Numero tracking: <strong>${order.tracking_number}</strong>` : ''}${order.tracking_url ? `<br/><a href="${order.tracking_url}">Traccia il tuo pacco</a>` : ''}</p><p>Cordiali saluti</p>`,
    },
    {
      label: 'Ordine consegnato',
      subject: `Ordine ${order.order_number} consegnato`,
      body: `<p>Gentile ${order.customer_name},</p><p>Il suo ordine <strong>${order.order_number}</strong> risulta consegnato. Se ha domande o necessita di assistenza, non esiti a contattarci.</p><p>Cordiali saluti</p>`,
    },
  ];

  const applyTemplate = (t: typeof templates[0]) => {
    setSubject(t.subject);
    setBody(t.body);
  };

  const handleSend = () => {
    if (!subject || !body) return;
    sendEmail.mutate({
      order_id: order.id,
      subject,
      body,
      to_email: order.customer_email,
      company_id: companyId,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-sm text-muted-foreground mb-2 block">Template rapidi</Label>
        <div className="flex gap-2 flex-wrap">
          {templates.map(t => (
            <Button key={t.label} variant="outline" size="sm" onClick={() => applyTemplate(t)}>
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      <Separator />

      <div className="space-y-2">
        <Label>Destinatario</Label>
        <Input value={order.customer_email} disabled />
      </div>
      <div className="space-y-2">
        <Label>Oggetto</Label>
        <Input value={subject} onChange={e => setSubject(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Messaggio (HTML)</Label>
        <Textarea value={body} onChange={e => setBody(e.target.value)} rows={8} placeholder="Scrivi il messaggio..." />
      </div>

      <Button onClick={handleSend} disabled={sendEmail.isPending || !subject || !body}>
        {sendEmail.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
        Invia email
      </Button>
    </div>
  );
}
