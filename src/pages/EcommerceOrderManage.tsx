import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Package, Truck, MapPin, Calendar, Euro, Send, Plus, Trash2, Pencil, Save, X,
  Loader2, Clock, Search, Ban, ArrowLeft,
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  useUpdateOrderStatus, useUpdateOrderNotes, useAddOrderNote, useOrderNotes,
  useAddOrderItem, useUpdateOrderItem, useDeleteOrderItem, useSendOrderEmail,
  useEcommerceOrder, useSearchCatalogProducts, useUpdatePaymentStatus, useCancelOrder,
  useDebouncedValue, useApplyCoupon, useRemoveCoupon, useToggleShippingGift, useToggleFloorDelivery,
} from '@/hooks/useEcommerceOrderManagement';
import { TrendingUp } from 'lucide-react';
import { Gift, Percent, Tag } from 'lucide-react';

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

export default function EcommerceOrderManage() {
  const { clientId, orderId } = useParams<{ clientId: string; orderId: string }>();
  const navigate = useNavigate();
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id || '';
  const { data: order, isLoading } = useEcommerceOrder(orderId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center py-24">
        <p className="text-muted-foreground">Ordine non trovato.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Torna indietro
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/clienti/${clientId}`)}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Gestione Ordine {order.order_number}
          </h1>
          <p className="text-sm text-muted-foreground">
            {order.customer_name} • {order.customer_email}
          </p>
        </div>
      </div>

      {/* Tabs in cards */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Panoramica</TabsTrigger>
          <TabsTrigger value="items">Prodotti</TabsTrigger>
          <TabsTrigger value="notes">Note & Storico</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <OverviewTab order={order} companyId={companyId} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="items" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <ItemsTab orderId={order.id} companyId={companyId} clientId={clientId} order={order} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="notes" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <NotesTab orderId={order.id} companyId={companyId} orderNotes={order.notes} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="email" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <EmailTab order={order} companyId={companyId} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Metodo pagamento</p>
          <p className="font-medium">{order.payment_method || '—'}</p>
        </div>
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Totale (IVA inclusa)</p>
          <p className="text-xl font-bold">€{(order.total || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
          <p className="text-xs text-muted-foreground">Imponibile: €{(order.subtotal_ex_vat || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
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

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Numero tracking</Label>
            <Input value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)} placeholder="Es. 1Z999AA..." />
          </div>
          <div className="space-y-2">
            <Label>URL tracking</Label>
            <Input value={trackingUrl} onChange={e => setTrackingUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Switch checked={autoEmail} onCheckedChange={setAutoEmail} id="auto-email" />
          <Label htmlFor="auto-email" className="text-sm">Invia email automatica al cambio stato</Label>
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

      <OverviewTotalsBlock order={order} />
    </div>
  );
}

// === ITEMS TAB ===
function ItemsTab({ orderId, companyId, clientId, order }: { orderId: string; companyId: string; clientId?: string; order: any }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState(0);
  const [editPriceExVat, setEditPriceExVat] = useState(0);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editIsGift, setEditIsGift] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const debouncedSearch = useDebouncedValue(productSearch, 350);
  const [selectedProducts, setSelectedProducts] = useState<Array<{
    product_id: string; sku: string; name: string; quantity: number;
    unit_price: number; unit_price_ex_vat: number; vat_rate: number;
    purchase_price: number; selling_unit: string; min_qty: number; multiple_qty: number;
  }>>([]);

  const { data: items, isLoading } = useQuery({
    queryKey: ['ecommerce-order-items', orderId],
    queryFn: async () => {
      const { data, error } = await supabase.from('ecommerce_order_items').select('*').eq('order_id', orderId).order('created_at');
      if (error) throw error;
      return data;
    },
  });

  const { data: searchResults, isLoading: isSearching } = useSearchCatalogProducts(companyId, debouncedSearch, clientId);

  const addItem = useAddOrderItem(orderId);
  const updateItem = useUpdateOrderItem();
  const deleteItem = useDeleteOrderItem();
  const applyCoupon = useApplyCoupon(orderId);
  const removeCoupon = useRemoveCoupon(orderId);

  const startEdit = (item: any) => {
    setEditingId(item.id);
    setEditQty(item.quantity);
    setEditPriceExVat(item.unit_price_ex_vat || 0);
    setEditDiscount(item.discount_percent || 0);
    setEditIsGift(item.is_gift || false);
  };

  const saveEdit = () => {
    if (!editingId) return;
    const priceInclVat = Math.round(editPriceExVat * 1.22 * 100) / 100;
    updateItem.mutate({
      id: editingId, orderId, quantity: editQty,
      unit_price: priceInclVat, unit_price_ex_vat: editPriceExVat,
      discount_percent: editDiscount, is_gift: editIsGift,
    });
    setEditingId(null);
  };

  const addProductToList = (product: any) => {
    if (selectedProducts.find(p => p.sku === product.sku)) return;
    const vatRate = 22;
    const minQty = product.min_qty || 1;
    setSelectedProducts(prev => [...prev, {
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      quantity: minQty,
      unit_price: product.client_price_incl_vat || product.recommended_sale_price || 0,
      unit_price_ex_vat: product.client_price_ex_vat || Number(product.purchase_price) * 1.30 || 0,
      vat_rate: vatRate,
      purchase_price: Number(product.purchase_price) || 0,
      selling_unit: product.selling_unit || 'PZ',
      min_qty: minQty,
      multiple_qty: product.multiple_qty || 1,
    }]);
    setProductSearch('');
  };

  const updateSelectedQty = (sku: string, qty: number) => {
    setSelectedProducts(prev => prev.map(p => {
      if (p.sku !== sku) return p;
      const min = p.min_qty || 1;
      const mult = p.multiple_qty || 1;
      let validQty = Math.max(min, qty);
      if (mult > 1) validQty = Math.ceil(validQty / mult) * mult;
      return { ...p, quantity: validQty };
    }));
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
        <div key={item.id} className={`flex items-center gap-3 p-3 rounded-lg border ${item.is_gift ? 'border-green-300 bg-green-50/50 dark:bg-green-950/20' : ''}`}>
          {editingId === item.id ? (
            <>
              <div className="flex-1 space-y-2">
                <p className="font-medium">{item.name}</p>
                <div className="flex gap-2 flex-wrap">
                  <div className="w-20">
                    <Label className="text-xs">Qtà</Label>
                    <Input type="number" value={editQty} onChange={e => setEditQty(Number(e.target.value))} />
                  </div>
                  <div className="w-28">
                    <Label className="text-xs">Prezzo IVA escl. €</Label>
                    <Input type="number" step="0.01" value={editPriceExVat} onChange={e => setEditPriceExVat(Number(e.target.value))} />
                  </div>
                  <div className="w-20">
                    <Label className="text-xs">Sconto %</Label>
                    <Input type="number" min={0} max={100} step="0.5" value={editDiscount} onChange={e => setEditDiscount(Number(e.target.value))} />
                  </div>
                  <div className="flex items-end gap-1.5 pb-0.5">
                    <Switch checked={editIsGift} onCheckedChange={setEditIsGift} id={`gift-${item.id}`} />
                    <Label htmlFor={`gift-${item.id}`} className="text-xs flex items-center gap-1">
                      <Gift className="h-3 w-3" /> Omaggio
                    </Label>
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
                <div className="flex items-center gap-2">
                  <p className="font-medium">{item.name}</p>
                  {item.is_gift && <Badge variant="outline" className="text-[10px] border-green-500 text-green-700"><Gift className="h-3 w-3 mr-0.5" />Omaggio</Badge>}
                  {(item.discount_percent as number) > 0 && <Badge variant="outline" className="text-[10px] border-amber-500 text-amber-700"><Percent className="h-3 w-3 mr-0.5" />{item.discount_percent}%</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  SKU: {item.sku} • Qtà: {item.quantity}
                </p>
                {(() => {
                  const purchaseUnit = item.purchase_price || 0;
                  const purchaseTotal = purchaseUnit * item.quantity;
                  const saleTotal = item.is_gift ? 0 : (item.unit_price_ex_vat || 0) * item.quantity * (1 - ((item.discount_percent as number) || 0) / 100);
                  const margin = saleTotal - purchaseTotal;
                  const marginPct = saleTotal > 0 ? (margin / saleTotal) * 100 : 0;
                  return (
                    <p className="text-xs text-amber-600 mt-0.5">
                      Acquisto: €{purchaseUnit.toLocaleString('it-IT', { minimumFractionDigits: 2 })} cad. → Tot: €{purchaseTotal.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                      {' '}• <span className={margin >= 0 ? 'text-green-600' : 'text-destructive'}>
                        Margine: €{margin.toLocaleString('it-IT', { minimumFractionDigits: 2 })} ({marginPct.toFixed(1)}%)
                      </span>
                    </p>
                  );
                })()}
              </div>
              <div className="text-right">
                {item.is_gift ? (
                  <>
                    <p className="font-semibold text-green-600">€0,00</p>
                    <p className="text-xs text-muted-foreground line-through">€{((item.unit_price_ex_vat || 0) * item.quantity).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">€{(((item.unit_price_ex_vat || 0) * item.quantity * (1 - ((item.discount_percent as number) || 0) / 100))).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
                    <p className="text-xs text-muted-foreground">
                      €{(item.unit_price_ex_vat || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })} cad. (IVA esclusa)
                      {(item.discount_percent as number) > 0 && ` -${item.discount_percent}%`}
                    </p>
                  </>
                )}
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

            {productSearch.length >= 2 && (
              <div className="absolute z-50 w-full mt-1 bg-popover border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {isSearching ? (
                  <div className="p-3 text-center text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> Ricerca...</div>
                ) : searchResults?.length === 0 ? (
                  <div className="p-3 text-center text-sm text-muted-foreground">Nessun prodotto trovato</div>
                ) : (
                  searchResults?.map((product: any) => {
                    const purchasePrice = Number(product.purchase_price) || 0;
                    const sellPriceExVat = product.client_price_ex_vat || 0;
                    const margin = sellPriceExVat > 0 && purchasePrice > 0
                      ? Math.round((sellPriceExVat - purchasePrice) / purchasePrice * 10000) / 100
                      : 0;
                    return (
                      <button
                        key={product.id}
                        className="w-full text-left px-3 py-2 hover:bg-accent flex items-center justify-between text-sm"
                        onClick={() => addProductToList(product)}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{product.name}</p>
                          <p className="text-xs text-muted-foreground">
                            SKU: {product.sku}{product.brand ? ` • ${product.brand}` : ''}
                            {(product.min_qty > 1 || product.multiple_qty > 1) && (
                              <span className="ml-1 text-amber-600 font-medium">
                                • Min. {product.min_qty} {product.selling_unit}
                                {product.multiple_qty > 1 ? ` · Mult. ${product.multiple_qty}` : ''}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="text-right ml-2 shrink-0 space-y-0.5">
                          <p className="text-xs font-semibold text-primary">
                            Vendita: €{sellPriceExVat.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            Acquisto: €{purchasePrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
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

          {selectedProducts.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm">Prodotti selezionati ({selectedProducts.length})</Label>
              {selectedProducts.map(p => {
                const purchasePrice = p.purchase_price || 0;
                const sellPriceExVat = p.unit_price_ex_vat || 0;
                const margin = sellPriceExVat > 0 && purchasePrice > 0
                  ? Math.round((sellPriceExVat - purchasePrice) / purchasePrice * 10000) / 100
                  : 0;
                return (
                  <div key={p.sku} className="flex items-center gap-2 p-2 rounded border bg-muted/30">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        SKU: {p.sku} • Vendita: €{sellPriceExVat.toFixed(2)} • Acquisto: €{purchasePrice.toFixed(2)}
                        <span className={`ml-1 font-medium ${margin > 0 ? 'text-green-600' : 'text-destructive'}`}>• Margine: {margin.toFixed(1)}%</span>
                      </p>
                      {(p.min_qty > 1 || p.multiple_qty > 1) && (
                        <p className="text-[10px] text-amber-600 font-medium">
                          Min. {p.min_qty} {p.selling_unit}{p.multiple_qty > 1 ? ` · Multipli di ${p.multiple_qty}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="w-20">
                      <Input
                        type="number"
                        min={p.min_qty || 1}
                        step={p.multiple_qty || 1}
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

      {/* Coupon */}
      <Separator />
      <div className="space-y-2 pt-2">
        <Label className="flex items-center gap-1.5 text-sm"><Tag className="h-4 w-4" /> Buono sconto / Coupon</Label>
        {order.coupon_code ? (
          <div className="flex items-center gap-2 p-2 rounded border bg-green-50 dark:bg-green-950/20">
            <Badge variant="outline" className="border-green-500 text-green-700">
              <Tag className="h-3 w-3 mr-1" /> {order.coupon_code}
            </Badge>
            <span className="text-sm font-medium text-green-700">-€{(order.coupon_discount || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => removeCoupon.mutate()} disabled={removeCoupon.isPending}>
              <X className="h-3 w-3 mr-1" /> Rimuovi
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Input
              value={couponInput}
              onChange={e => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Inserisci codice coupon..."
              className="flex-1"
            />
            <Button
              size="sm"
              onClick={() => { applyCoupon.mutate({ couponCode: couponInput, companyId }); setCouponInput(''); }}
              disabled={!couponInput.trim() || applyCoupon.isPending}
            >
              {applyCoupon.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Applica'}
            </Button>
          </div>
        )}
      </div>

      {/* Riepilogo totali ordine */}
      <Separator />
      <ItemsTotalsBlock order={order} orderId={orderId} />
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
          <div className="space-y-2">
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

// === SHARED TOTALS + MARGIN BLOCKS ===

function useOrderMargin(orderId: string, order: any) {
  const { data: items } = useQuery({
    queryKey: ['ecommerce-order-items-margin', orderId],
    queryFn: async () => {
      const { data, error } = await supabase.from('ecommerce_order_items').select('quantity, unit_price_ex_vat, purchase_price, discount_percent, is_gift').eq('order_id', orderId);
      if (error) throw error;
      return data;
    },
    enabled: !!orderId,
  });

  // Fetch settings + shipping cost tiers
  const { data: settings } = useQuery({
    queryKey: ['ecommerce-settings-shipping-cost'],
    queryFn: async () => {
      const { data, error } = await supabase.from('ecommerce_settings').select('default_shipping_cost, free_shipping_threshold').limit(1).single();
      if (error) throw error;
      return data;
    },
  });

  const { data: allTiers } = useQuery({
    queryKey: ['shipping-tiers-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ecommerce_shipping_cost_tiers')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');
      if (error) throw error;
      return data;
    },
  });

  const customerTiers = allTiers?.filter(t => t.tier_type === 'customer_delivery') || [];
  const floorTiers = allTiers?.filter(t => t.tier_type === 'floor_delivery') || [];

  if (!items) return null;

  const revenueProducts = items.reduce((s, i) => {
    if (i.is_gift) return s;
    const disc = 1 - ((i.discount_percent as number) || 0) / 100;
    return s + (i.unit_price_ex_vat || 0) * i.quantity * disc;
  }, 0);

  const costProducts = items.reduce((s, i) => {
    return s + ((i.purchase_price as number) || 0) * i.quantity;
  }, 0);

  const shippingGifted = (order as any)?.shipping_gifted || false;
  const freeShippingThreshold = settings?.free_shipping_threshold || 90;
  const isFreeByThreshold = revenueProducts >= freeShippingThreshold;
  
  // Helper to find matching tier
  const findTier = (tiers: any[], value: number) => {
    const sorted = [...tiers].sort((a, b) => a.sort_order - b.sort_order);
    for (const tier of sorted) {
      if (value >= tier.min_value && (tier.max_value === null || value <= tier.max_value)) return tier;
    }
    return null;
  };

  // Customer delivery tier (based on revenue/cart total)
  const cdTier = findTier(customerTiers, revenueProducts);
  const shippingCost = cdTier?.cost ?? 7.00; // acquisto = costo interno per margine
  const shippingSellPrice = cdTier?.sell_price ?? null; // vendita = prezzo al cliente

  // Revenue: what the customer pays for shipping (sell_price from tier, or order.shipping_cost as fallback)
  const shippingRevenue = (shippingGifted || isFreeByThreshold) ? 0 : (order?.shipping_cost || 0);

  // Floor delivery: based on total weight of items
  const totalWeight = items.reduce((s, i) => s + ((i as any).weight_kg || 0) * i.quantity, 0);
  const fdTier = findTier(floorTiers, totalWeight);
  const floorDeliveryCost = totalWeight > 0 ? (fdTier?.cost ?? null) : null;
  const floorDeliverySellPrice = totalWeight > 0 ? (fdTier?.sell_price ?? null) : null;

  const couponDiscount = order?.coupon_discount || 0;
  const totalRevenue = revenueProducts - couponDiscount + shippingRevenue;
  const totalCost = costProducts + shippingCost;
  const margin = totalRevenue - totalCost;
  const marginPercent = totalRevenue > 0 ? (margin / totalRevenue) * 100 : 0;

  return { 
    margin, marginPercent, totalRevenue, totalCost, costProducts, shippingCost, shippingSellPrice, shippingRevenue, 
    isFreeByThreshold, shippingGifted,
    floorDeliveryCost, floorDeliverySellPrice, totalWeight
  };
}


function OverviewTotalsBlock({ order }: { order: any }) {
  const shippingGifted = (order as any)?.shipping_gifted || false;
  const floorEnabled = (order as any)?.floor_delivery_enabled || false;
  const floorCost = (order as any)?.floor_delivery_cost || 0;
  const marginData = useOrderMargin(order.id, order);

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Imponibile prodotti</span>
        <span>€{(order.subtotal_ex_vat || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Spedizione (imponibile)</span>
        <span className={shippingGifted ? 'line-through text-muted-foreground' : ''}>
          €{(marginData?.shippingSellPrice ?? order.shipping_cost ?? 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}
        </span>
        {shippingGifted && <Badge variant="outline" className="text-[10px] border-green-500 text-green-700 ml-1"><Gift className="h-3 w-3 mr-0.5" />Omaggio</Badge>}
      </div>
      {floorEnabled && floorCost > 0 && (
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Consegna al piano ({marginData?.totalWeight?.toFixed(1) || '0'}kg)</span>
          <span>€{floorCost.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
      )}
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">IVA 22% (prodotti + spedizione)</span>
        <span>€{(order.vat_amount || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      <Separator />
      <div className="flex justify-between text-lg font-bold">
        <span>Totale (IVA inclusa)</span>
        <span>€{(order.total || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      {marginData && (
        <>
          <Separator />
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-1">Dati interni (CRM)</p>
          <div className="flex justify-between text-sm">
             <span className="text-muted-foreground">Costo acquisto prodotti + IVA</span>
            <span className="text-amber-600">€{marginData.costProducts.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Consegna cliente - Acquisto</span>
            <span className="text-amber-600">€{marginData.shippingCost.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
          </div>
          {marginData.shippingSellPrice != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna cliente - Vendita</span>
              <span className="text-primary">€{marginData.shippingSellPrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {marginData.floorDeliveryCost != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna al piano - Acquisto ({marginData.totalWeight.toFixed(1)}kg)</span>
              <span className="text-amber-600">€{marginData.floorDeliveryCost.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {marginData.floorDeliverySellPrice != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna al piano - Vendita</span>
              <span className="text-primary">€{marginData.floorDeliverySellPrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Ricavo spedizione dal cliente</span>
            <span className={marginData.shippingRevenue > 0 ? '' : 'text-muted-foreground'}>
              €{marginData.shippingRevenue.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
              {marginData.isFreeByThreshold && <span className="text-xs text-green-600 ml-1">(gratuita &gt;€90)</span>}
              {marginData.shippingGifted && !marginData.isFreeByThreshold && <span className="text-xs text-amber-600 ml-1">(omaggio)</span>}
            </span>
          </div>
          <div className="flex justify-between text-sm font-medium">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4" /> Margine (IVA esclusa)
            </span>
            <span className={marginData.margin >= 0 ? 'text-green-600' : 'text-destructive'}>
              €{marginData.margin.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
              <span className="text-xs ml-1">({marginData.marginPercent.toFixed(1)}%)</span>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function ItemsTotalsBlock({ order, orderId }: { order: any; orderId: string }) {
  const shippingGifted = (order as any)?.shipping_gifted || false;
  const floorEnabled = (order as any)?.floor_delivery_enabled || false;
  const toggleGift = useToggleShippingGift(orderId);
  const toggleFloor = useToggleFloorDelivery(orderId);
  const marginData = useOrderMargin(orderId, order);

  const floorSellPrice = marginData?.floorDeliverySellPrice ?? 0;

  return (
    <div className="space-y-2 pt-2">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Imponibile prodotti</span>
        <span>€{(order.subtotal_ex_vat || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      {(order.coupon_discount || 0) > 0 && (
        <div className="flex justify-between text-sm text-green-600">
          <span>Sconto coupon ({order.coupon_code})</span>
          <span>-€{(order.coupon_discount || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
        </div>
      )}
      <div className="flex justify-between items-center text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Spedizione (imponibile)</span>
          <div className="flex items-center gap-1.5">
            <Switch
              checked={shippingGifted}
              onCheckedChange={(checked) => toggleGift.mutate(checked)}
              disabled={toggleGift.isPending}
              className="scale-75"
            />
            <span className="text-xs text-muted-foreground flex items-center gap-0.5">
              <Gift className="h-3 w-3" /> Omaggio
            </span>
          </div>
        </div>
        <span className={shippingGifted ? 'line-through text-muted-foreground' : ''}>
          €{(marginData?.shippingSellPrice ?? order.shipping_cost ?? 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}
        </span>
      </div>
      {/* Floor delivery toggle */}
      {marginData && marginData.totalWeight > 0 && marginData.floorDeliverySellPrice != null && (
        <div className="flex justify-between items-center text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Consegna al piano ({marginData.totalWeight.toFixed(1)}kg)</span>
            <div className="flex items-center gap-1.5">
              <Switch
                checked={floorEnabled}
                onCheckedChange={(checked) => toggleFloor.mutate({ enabled: !!checked, cost: floorSellPrice })}
                disabled={toggleFloor.isPending}
                className="scale-75"
              />
            </div>
          </div>
          <span className={!floorEnabled ? 'text-muted-foreground' : ''}>
            €{floorSellPrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
          </span>
        </div>
      )}
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">IVA 22% (prodotti + spedizione)</span>
        <span>€{(order.vat_amount || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      <Separator />
      <div className="flex justify-between text-lg font-bold">
        <span>Totale (IVA inclusa)</span>
        <span>€{(order.total || 0).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
      </div>
      {marginData && (
        <>
          <Separator />
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-1">Dati interni (CRM)</p>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Costo acquisto prodotti + IVA</span>
            <span className="text-amber-600">€{marginData.costProducts.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Consegna cliente - Acquisto</span>
            <span className="text-amber-600">€{marginData.shippingCost.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
          </div>
          {marginData.shippingSellPrice != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna cliente - Vendita</span>
              <span className="text-primary">€{marginData.shippingSellPrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {marginData.floorDeliveryCost != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna al piano - Acquisto ({marginData.totalWeight.toFixed(1)}kg)</span>
              <span className="text-amber-600">€{marginData.floorDeliveryCost.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          {marginData.floorDeliverySellPrice != null && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Consegna al piano - Vendita</span>
              <span className="text-primary">€{marginData.floorDeliverySellPrice.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-medium">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4" /> Margine (IVA esclusa)
            </span>
            <span className={marginData.margin >= 0 ? 'text-green-600' : 'text-destructive'}>
              €{marginData.margin.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
              <span className="text-xs ml-1">({marginData.marginPercent.toFixed(1)}%)</span>
            </span>
          </div>
        </>
      )}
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
