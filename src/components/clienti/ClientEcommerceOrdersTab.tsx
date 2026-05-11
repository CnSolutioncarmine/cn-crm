import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Loader2, ShoppingCart, Package, CreditCard, Euro, Settings2, TrendingUp,
} from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface ClientEcommerceOrdersTabProps {
  clientId: string;
  clientVat?: string;
  clientEmail?: string;
}

interface EcommerceOrder {
  id: string;
  order_number: string;
  customer_email: string;
  customer_name: string;
  subtotal: number;
  subtotal_ex_vat: number;
  shipping_cost: number;
  shipping_gifted: boolean;
  vat_amount: number;
  total: number;
  coupon_discount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
  company_id?: string;
}

interface OrderItem {
  order_id: string;
  unit_price_ex_vat: number;
  purchase_price: number;
  quantity: number;
  discount_percent: number;
  is_gift: boolean;
  weight_kg?: number;
}

interface ShippingCostTier {
  tier_type: string;
  min_value: number;
  max_value: number | null;
  cost: number;
  sell_price: number | null;
  sort_order: number;
}

function findTier(tiers: ShippingCostTier[], value: number): ShippingCostTier | null {
  const sorted = [...tiers].sort((a, b) => a.sort_order - b.sort_order);
  for (const tier of sorted) {
    if (value >= tier.min_value && (tier.max_value === null || value <= tier.max_value)) return tier;
  }
  return null;
}

function calculateOrderMargin(order: EcommerceOrder, items: OrderItem[], customerDeliveryTiers: ShippingCostTier[]): number {
  const orderItems = items.filter(i => i.order_id === order.id);
  
  // Revenue: product sales ex VAT
  const revenueProducts = orderItems.reduce((s, i) => {
    if (i.is_gift) return s;
    const disc = 1 - ((i.discount_percent || 0) / 100);
    return s + (i.unit_price_ex_vat || 0) * i.quantity * disc;
  }, 0);
  
  // Shipping revenue (ex VAT) - 0 if gifted
  const shippingRevenue = order.shipping_gifted ? 0 : (order.shipping_cost || 0);
  const couponDiscount = order.coupon_discount || 0;
  const totalRevenue = revenueProducts - couponDiscount + shippingRevenue;
  
  // Internal shipping cost from tiers (based on revenue/cart total)
  const cdTier = findTier(customerDeliveryTiers, revenueProducts);
  const shippingCost = cdTier?.cost ?? 7.00;
  
  // Costs
  const costProducts = orderItems.reduce((s, i) => s + (i.purchase_price || 0) * i.quantity, 0);
  const totalCost = costProducts + shippingCost;
  
  return totalRevenue - totalCost;
}
const ORDER_STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'In attesa', variant: 'secondary' },
  confirmed: { label: 'Confermato', variant: 'default' },
  processing: { label: 'In elaborazione', variant: 'default' },
  shipped: { label: 'Spedito', variant: 'default' },
  delivered: { label: 'Consegnato', variant: 'default' },
  cancelled: { label: 'Annullato', variant: 'destructive' },
};

const PAYMENT_STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  pending: { label: 'In attesa', variant: 'secondary' },
  paid: { label: 'Pagato', variant: 'default' },
  failed: { label: 'Fallito', variant: 'destructive' },
  refunded: { label: 'Rimborsato', variant: 'outline' },
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  stripe: 'Carta di credito',
  bank_transfer: 'Bonifico bancario',
  paypal: 'PayPal',
};

export function ClientEcommerceOrdersTab({ clientId, clientVat, clientEmail }: ClientEcommerceOrdersTabProps) {
  const { currentCompany } = useCompanyContext();
  const navigate = useNavigate();

  const { data: orders, isLoading } = useQuery({
    queryKey: ['client-ecommerce-orders', clientId, clientVat, clientEmail],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      let query = supabase
        .from('ecommerce_orders')
        .select('*')
        .eq('company_id', currentCompany.id)
        .order('created_at', { ascending: false });

      const orConditions: string[] = [];
      if (clientVat) orConditions.push(`customer_vat.eq.${clientVat}`);
      if (clientEmail) orConditions.push(`customer_email.eq.${clientEmail}`);

      if (orConditions.length > 0) {
        query = query.or(orConditions.join(','));
      } else {
        return [];
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as EcommerceOrder[];
    },
    enabled: !!currentCompany?.id && !!(clientVat || clientEmail),
  });

  const orderIds = orders?.map(o => o.id) || [];

  const { data: orderItems = [] } = useQuery({
    queryKey: ['client-ecommerce-order-items-margin', orderIds],
    queryFn: async () => {
      if (orderIds.length === 0) return [];
      const { data, error } = await supabase
        .from('ecommerce_order_items')
        .select('order_id, unit_price_ex_vat, purchase_price, quantity, discount_percent, is_gift')
        .in('order_id', orderIds);
      if (error) throw error;
      return data as OrderItem[];
    },
    enabled: orderIds.length > 0,
  });

  // Fetch shipping cost tiers for margin calculation
  const { data: shippingTiers = [] } = useQuery({
    queryKey: ['shipping-cost-tiers-for-margin', currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ecommerce_shipping_cost_tiers')
        .select('tier_type, min_value, max_value, cost, sell_price, sort_order')
        .eq('company_id', currentCompany!.id)
        .eq('tier_type', 'customer_delivery')
        .eq('is_active', true)
        .order('sort_order');
      if (error) throw error;
      return data as ShippingCostTier[];
    },
    enabled: !!currentCompany?.id,
  });

  const totalOrders = orders?.length || 0;
  const totalSpent = orders?.reduce((sum, o) => sum + (o.total || 0), 0) || 0;
  const paidOrders = orders?.filter(o => o.payment_status === 'paid').length || 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Riepilogo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <ShoppingCart className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalOrders}</p>
                <p className="text-sm text-muted-foreground">Ordini Totali</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <Euro className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">€{totalSpent.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</p>
                <p className="text-sm text-muted-foreground">Totale Acquisti</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <CreditCard className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{paidOrders}</p>
                <p className="text-sm text-muted-foreground">Ordini Pagati</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabella Ordini */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Storico Ordini E-commerce
          </CardTitle>
          <CardDescription>
            Gestisci ordini, stati, tracking e comunicazioni
          </CardDescription>
        </CardHeader>
        <CardContent>
          {orders?.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
              <p className="text-muted-foreground">Nessun ordine e-commerce trovato per questo cliente.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ordine</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead>Pagamento</TableHead>
                  <TableHead>Metodo</TableHead>
                  <TableHead className="text-right">Totale</TableHead>
                  <TableHead className="text-right">Margine</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders?.map((order) => {
                  const orderStatus = ORDER_STATUS_CONFIG[order.order_status] || { label: order.order_status, variant: 'outline' as const };
                  const paymentStatus = PAYMENT_STATUS_CONFIG[order.payment_status] || { label: order.payment_status, variant: 'outline' as const };
                  const margin = calculateOrderMargin(order, orderItems, shippingTiers);

                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono font-medium">{order.order_number}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(order.created_at), 'dd MMM yyyy', { locale: it })}
                      </TableCell>
                      <TableCell><Badge variant={orderStatus.variant}>{orderStatus.label}</Badge></TableCell>
                      <TableCell><Badge variant={paymentStatus.variant}>{paymentStatus.label}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">
                        {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        €{order.total?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell className={`text-right font-semibold ${margin >= 0 ? 'text-green-600' : 'text-destructive'}`}>
                        €{margin.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => navigate(`/clienti/${clientId}/ordine/${order.id}`)} title="Gestisci ordine">
                          <Settings2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
