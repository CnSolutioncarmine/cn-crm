import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle, Loader2, XCircle, Package, CreditCard, Building2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';

interface OrderData {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  shipping_address: string;
  shipping_city: string;
  shipping_postal_code: string;
  shipping_province: string;
  subtotal: number;
  subtotal_ex_vat: number;
  shipping_cost: number;
  vat_amount: number;
  total: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  bank_transfer_reference: string | null;
  created_at: string;
  items: {
    name: string;
    sku: string;
    quantity: number;
    unit_price_ex_vat: number;
    vat_rate: number;
    line_total: number;
  }[];
}

export default function OrderSuccess() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [order, setOrder] = useState<OrderData | null>(null);

  const orderId = searchParams.get('order_id');
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    async function loadOrder() {
      if (!orderId && !sessionId) {
        setStatus('error');
        return;
      }

      try {
        // If Stripe session, verify payment first
        if (sessionId) {
          await supabase.functions.invoke('ecommerce-verify-payment', {
            body: { session_id: sessionId, order_id: orderId }
          });
        }

        // Load order details
        let query = supabase
          .from('ecommerce_orders')
          .select('*');

        if (orderId) {
          query = query.eq('id', orderId);
        } else if (sessionId) {
          query = query.eq('stripe_session_id', sessionId);
        }

        const { data: orderData, error: orderError } = await query.single();
        if (orderError || !orderData) throw new Error('Ordine non trovato');

        // Load order items
        const { data: items } = await supabase
          .from('ecommerce_order_items')
          .select('name, sku, quantity, unit_price_ex_vat, vat_rate, line_total')
          .eq('order_id', orderData.id);

        setOrder({
          ...orderData,
          items: items || []
        } as OrderData);
        setStatus('success');
      } catch (err) {
        console.error('Error loading order:', err);
        setStatus('error');
      }
    }

    loadOrder();
  }, [orderId, sessionId]);

  const fmt = (v: number) =>
    new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(v);

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">Verifica in corso...</p>
        </div>
      </div>
    );
  }

  if (status === 'error' || !order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30 p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <XCircle className="h-16 w-16 text-destructive mx-auto mb-2" />
            <CardTitle className="text-destructive">Ordine non trovato</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Non siamo riusciti a trovare i dettagli dell'ordine. Contatta l'assistenza.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isPaid = order.payment_status === 'paid';
  const isBankTransfer = order.payment_method === 'bank_transfer';

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <Card>
          <CardHeader className="text-center pb-4">
            <CheckCircle className="h-16 w-16 text-primary mx-auto mb-3" />
            <CardTitle className="text-2xl text-primary">
              {isPaid ? 'Ordine Confermato!' : 'Ordine Ricevuto!'}
            </CardTitle>
            <p className="text-muted-foreground mt-1">
              {isPaid
                ? 'Il pagamento è stato completato con successo.'
                : isBankTransfer
                  ? 'Effettua il bonifico per confermare l\'ordine.'
                  : 'Il tuo ordine è in fase di elaborazione.'}
            </p>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 rounded-lg p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Numero Ordine</p>
                <p className="text-lg font-bold">{order.order_number}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Data</p>
                <p className="font-medium">
                  {new Date(order.created_at).toLocaleDateString('it-IT')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bank Transfer Info */}
        {isBankTransfer && !isPaid && (
          <Card className="border-warning/30 bg-warning/5">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-warning" />
                <CardTitle className="text-base">Dati per il Bonifico</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>Causale: <span className="font-bold">{order.bank_transfer_reference || order.order_number}</span></p>
              <p>Importo: <span className="font-bold">{fmt(order.total)}</span></p>
              <p className="text-muted-foreground mt-2">
                L'ordine sarà confermato alla ricezione del pagamento. Riceverai una conferma via email a {order.customer_email}.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Payment status */}
        {isPaid && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex items-center gap-3 py-4">
              <CreditCard className="h-5 w-5 text-primary" />
              <div>
                <p className="font-medium text-primary">Pagamento completato</p>
                <p className="text-sm text-muted-foreground">
                  Riceverai una conferma via email a {order.customer_email}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Order Items */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              <CardTitle className="text-base">Riepilogo Ordine</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between items-start text-sm">
                <div className="flex-1">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-muted-foreground text-xs">
                    SKU: {item.sku} · Qtà: {item.quantity} · {fmt(item.unit_price_ex_vat)} + IVA {item.vat_rate}%
                  </p>
                </div>
                <p className="font-medium ml-4">{fmt(item.line_total)}</p>
              </div>
            ))}

            <Separator />

            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Imponibile</span>
                <span>{fmt(order.subtotal_ex_vat || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IVA</span>
                <span>{fmt(order.vat_amount)}</span>
              </div>
              {order.shipping_cost > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Spedizione</span>
                  <span>{fmt(order.shipping_cost)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Totale</span>
                <span>{fmt(order.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Shipping */}
        {order.shipping_address && (
          <Card>
            <CardContent className="py-4">
              <p className="text-sm text-muted-foreground mb-1">Indirizzo di spedizione</p>
              <p className="text-sm font-medium">
                {order.shipping_address}, {order.shipping_postal_code} {order.shipping_city} ({order.shipping_province})
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
