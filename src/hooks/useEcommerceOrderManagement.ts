import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

// Fetch a single order live from DB
export function useEcommerceOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: ['ecommerce-order', orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ecommerce_orders')
        .select('*')
        .eq('id', orderId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!orderId,
    refetchOnWindowFocus: true,
  });
}

export function useUpdateOrderStatus(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ status, tracking_number, tracking_url, sendEmail }: { status: string; tracking_number?: string; tracking_url?: string; sendEmail?: boolean }) => {
      const updates: Record<string, unknown> = { order_status: status, updated_at: new Date().toISOString() };
      if (status === 'shipped') updates.shipped_at = new Date().toISOString();
      if (status === 'delivered') updates.delivered_at = new Date().toISOString();
      if (tracking_number !== undefined) updates.tracking_number = tracking_number;
      if (tracking_url !== undefined) updates.tracking_url = tracking_url;

      const { error } = await supabase.from('ecommerce_orders').update(updates).eq('id', orderId);
      if (error) throw error;

      // Auto-send email if requested
      if (sendEmail) {
        const { data: order } = await supabase.from('ecommerce_orders').select('*').eq('id', orderId).single();
        if (order) {
          const emailContent = buildStatusEmail(order, status, tracking_number, tracking_url);
          if (emailContent) {
            try {
              await supabase.functions.invoke('ecommerce-order-email', {
                body: {
                  order_id: orderId,
                  subject: emailContent.subject,
                  body: emailContent.body,
                  to_email: order.customer_email,
                  company_id: order.company_id,
                },
              });
              toast.info('Email di notifica inviata automaticamente');
            } catch (e) {
              console.error('Auto email failed:', e);
              toast.warning('Stato aggiornato ma email automatica non inviata');
            }
          }
        }
      }

      return { status, tracking_number, tracking_url };
    },
    onSuccess: async () => {
      toast.success('Stato ordine aggiornato');
      // Force refetch all related queries and wait for completion
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-notes', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useUpdatePaymentStatus(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (paymentStatus: string) => {
      // Get current order to know old status
      const { data: currentOrder } = await supabase.from('ecommerce_orders').select('payment_status, company_id').eq('id', orderId).single();
      const oldStatus = currentOrder?.payment_status || 'unknown';

      const { error } = await supabase.from('ecommerce_orders').update({
        payment_status: paymentStatus,
        updated_at: new Date().toISOString(),
      }).eq('id', orderId);
      if (error) throw error;

      // Log payment status change as a note
      const { data: { user } } = await supabase.auth.getUser();
      const paymentLabels: Record<string, string> = {
        pending: 'In attesa', paid: 'Pagato', failed: 'Fallito', refunded: 'Rimborsato',
      };
      await supabase.from('ecommerce_order_notes').insert({
        order_id: orderId,
        company_id: currentOrder?.company_id,
        user_id: user?.id,
        note_type: 'status_change',
        content: `Stato pagamento cambiato da "${paymentLabels[oldStatus] || oldStatus}" a "${paymentLabels[paymentStatus] || paymentStatus}"`,
        metadata: { field: 'payment_status', from: oldStatus, to: paymentStatus },
      });
    },
    onSuccess: async () => {
      toast.success('Stato pagamento aggiornato');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-notes', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useCancelOrder(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ sendEmail }: { sendEmail: boolean }) => {
      const { error } = await supabase.from('ecommerce_orders').update({
        order_status: 'cancelled',
        updated_at: new Date().toISOString(),
      }).eq('id', orderId);
      if (error) throw error;

      if (sendEmail) {
        const { data: order } = await supabase.from('ecommerce_orders').select('*').eq('id', orderId).single();
        if (order) {
          const name = order.customer_name || 'Cliente';
          try {
            await supabase.functions.invoke('ecommerce-order-email', {
              body: {
                order_id: orderId,
                subject: `Ordine ${order.order_number} annullato`,
                body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${order.order_number}</strong> è stato annullato. Per qualsiasi domanda, non esiti a contattarci.</p><p>Cordiali saluti</p>`,
                to_email: order.customer_email,
                company_id: order.company_id,
              },
            });
            toast.info('Email di annullamento inviata');
          } catch (e) {
            toast.warning('Ordine annullato ma email non inviata');
          }
        }
      }
    },
    onSuccess: async () => {
      toast.success('Ordine annullato');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-notes', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

function buildStatusEmail(
  order: any,
  status: string,
  trackingNumber?: string,
  trackingUrl?: string
): { subject: string; body: string } | null {
  const name = order.customer_name || 'Cliente';
  const orderNum = order.order_number;

  if (status === 'confirmed') {
    return {
      subject: `Ordine ${orderNum} confermato`,
      body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${orderNum}</strong> è stato confermato e verrà elaborato al più presto.</p><p>Cordiali saluti</p>`,
    };
  }

  if (status === 'processing') {
    return {
      subject: `Ordine ${orderNum} in elaborazione`,
      body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${orderNum}</strong> è in fase di elaborazione.</p><p>Cordiali saluti</p>`,
    };
  }

  if (status === 'shipped') {
    const tn = trackingNumber || order.tracking_number;
    const tu = trackingUrl || order.tracking_url;
    if (!tn && !tu) return null; // Don't send if no tracking info
    let trackingHtml = '';
    if (tn) trackingHtml += `<p>Numero tracking: <strong>${tn}</strong></p>`;
    if (tu) trackingHtml += `<p><a href="${tu}">Traccia il tuo pacco</a></p>`;
    return {
      subject: `Ordine ${orderNum} spedito`,
      body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${orderNum}</strong> è stato spedito.</p>${trackingHtml}<p>Cordiali saluti</p>`,
    };
  }

  if (status === 'delivered') {
    return {
      subject: `Ordine ${orderNum} consegnato`,
      body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${orderNum}</strong> risulta consegnato. Se ha domande o necessita di assistenza, non esiti a contattarci.</p><p>Cordiali saluti</p>`,
    };
  }

  if (status === 'cancelled') {
    return {
      subject: `Ordine ${orderNum} annullato`,
      body: `<p>Gentile ${name},</p><p>Il suo ordine <strong>${orderNum}</strong> è stato annullato. Per qualsiasi domanda, non esiti a contattarci.</p><p>Cordiali saluti</p>`,
    };
  }

  return null;
}

export function useUpdateOrderNotes(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (notes: string) => {
      const { error } = await supabase.from('ecommerce_orders').update({ notes, updated_at: new Date().toISOString() }).eq('id', orderId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Note salvate');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useAddOrderNote(orderId: string, companyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (content: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('ecommerce_order_notes').insert({
        order_id: orderId,
        company_id: companyId,
        user_id: user?.id,
        note_type: 'internal',
        content,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success('Nota aggiunta');
      await queryClient.invalidateQueries({ queryKey: ['ecommerce-order-notes', orderId] });
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useOrderNotes(orderId: string | undefined) {
  return useQuery({
    queryKey: ['ecommerce-order-notes', orderId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ecommerce_order_notes')
        .select('*')
        .eq('order_id', orderId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!orderId,
  });
}

/**
 * Hook for debounced search input
 */
export function useDebouncedValue(value: string, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Cache client pricing rules separately (fetched once per client, not per keystroke)
 */
function useClientPricingRules(companyId: string, clientId?: string) {
  return useQuery({
    queryKey: ['client-pricing-rules', companyId, clientId],
    queryFn: async () => {
      let priceItems: any[] = [];
      let markupRules: any[] = [];

      if (!clientId) return { priceItems, markupRules };

      const { data: clientRows } = await supabase
        .from('clients')
        .select('sales_price_list_id')
        .eq('id', clientId)
        .limit(1);

      let priceListId = (clientRows as any)?.[0]?.sales_price_list_id;

      if (!priceListId) {
        const { data: defaultPL } = await supabase
          .from('price_lists')
          .select('id')
          .eq('company_id', companyId)
          .eq('is_active', true)
          .eq('applies_to_ecommerce', true)
          .eq('is_default', true)
          .limit(1)
          .maybeSingle();
        priceListId = defaultPL?.id;
      }

      if (priceListId) {
        const [itemsRes, rulesRes] = await Promise.all([
          supabase.from('price_list_items' as any).select('sku, unit_price').eq('price_list_id', priceListId).eq('is_active', true),
          supabase.from('price_list_markup_rules' as any).select('rule_type, rule_value, markup_percent, discount_percent, priority').eq('price_list_id', priceListId).eq('is_active', true).order('priority', { ascending: false }),
        ]);
        priceItems = itemsRes.data || [];
        markupRules = rulesRes.data || [];
      }

      return { priceItems, markupRules };
    },
    enabled: !!companyId,
    staleTime: 5 * 60 * 1000, // cache 5 min
  });
}

/**
 * Search catalog products with client-specific pricing via markup rules.
 * Pricing rules are cached separately so only the product search runs per keystroke.
 */
export function useSearchCatalogProducts(companyId: string, search: string, clientId?: string) {
  const { data: pricing } = useClientPricingRules(companyId, clientId);

  return useQuery({
    queryKey: ['catalog-products-search', companyId, search],
    queryFn: async () => {
      let query = supabase
        .from('products')
        .select('id, sku, name, brand, product_category, recommended_sale_price, purchase_price, technical_specs')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .limit(15);

      if (search.length >= 2) {
        query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
      }

      const { data: products, error } = await query;
      if (error) throw error;
      if (!products || products.length === 0) return [];

      const priceItems = pricing?.priceItems || [];
      const markupRules = pricing?.markupRules || [];
      const priceMap = new Map(priceItems.map((pi: any) => [pi.sku, Number(pi.unit_price)]));

      return products.map(product => {
        const purchasePrice = Number(product.purchase_price) || 0;
        let calculatedPriceExVat = purchasePrice * 1.30;

        const fixedPrice = priceMap.get(product.sku);
        if (fixedPrice) {
          calculatedPriceExVat = fixedPrice;
        } else if (markupRules.length > 0 && purchasePrice > 0) {
          const subgroup = parseSubgroupFromSpecs(product.technical_specs);
          for (const rule of markupRules) {
            let matches = false;
            if (rule.rule_type === 'sku' && rule.rule_value === product.sku) matches = true;
            else if (rule.rule_type === 'brand' && product.brand && rule.rule_value.toLowerCase() === product.brand.toLowerCase()) matches = true;
            else if (rule.rule_type === 'subgroup' && subgroup && rule.rule_value.toLowerCase() === subgroup.toLowerCase()) matches = true;
            else if (rule.rule_type === 'category' && product.product_category && rule.rule_value.toLowerCase() === product.product_category.toLowerCase()) matches = true;
            else if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') matches = true;

            if (matches) {
              const basePrice = purchasePrice * (1 + rule.markup_percent / 100);
              calculatedPriceExVat = basePrice * (1 - (rule.discount_percent || 0) / 100);
              break;
            }
          }
        }

        const vatRate = 22;
        const priceInclVat = Math.round(calculatedPriceExVat * (1 + vatRate / 100) * 100) / 100;
        const priceExVat = Math.round(calculatedPriceExVat * 100) / 100;

        const specs = parseSpecs(product.technical_specs);
        const sellingUnit = specs?.selling_unit || 'PZ';
        const minQty = Number(specs?.min_qty) || 1;
        const multipleQty = Number(specs?.qty_per_unit) || Number(specs?.multiple_qty) || 1;

        return {
          ...product,
          client_price_ex_vat: priceExVat,
          client_price_incl_vat: priceInclVat,
          selling_unit: sellingUnit,
          min_qty: minQty,
          multiple_qty: multipleQty,
        };
      });
    },
    enabled: !!companyId && search.length >= 2,
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
  });
}

function parseSpecs(specs: unknown): Record<string, any> | null {
  if (!specs) return null;
  try {
    if (typeof specs === 'string') return JSON.parse(specs);
    if (typeof specs === 'object') return specs as Record<string, any>;
    return null;
  } catch { return null; }
}

function parseSubgroupFromSpecs(specs: unknown): string | null {
  if (!specs) return null;
  try {
    let parsed: Record<string, unknown>;
    if (typeof specs === 'string') parsed = JSON.parse(specs);
    else if (typeof specs === 'object' && specs !== null) parsed = specs as Record<string, unknown>;
    else return null;
    return (parsed?.subgroup_name as string) || null;
  } catch {
    return null;
  }
}

export function useAddOrderItem(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (item: { sku: string; name: string; quantity: number; unit_price: number; unit_price_ex_vat: number; vat_rate: number; product_id?: string; [key: string]: unknown }) => {
      const { selling_unit, min_qty, multiple_qty, purchase_price, ...dbItem } = item as any;
      const line_total = dbItem.quantity * dbItem.unit_price;
      const { error } = await supabase.from('ecommerce_order_items').insert({
        order_id: orderId,
        ...dbItem,
        line_total,
      });
      if (error) throw error;
      await recalcOrderTotals(orderId);
    },
    onSuccess: async () => {
      toast.success('Prodotto aggiunto');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items-margin', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useUpdateOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, orderId, quantity, unit_price, unit_price_ex_vat, discount_percent, is_gift }: {
      id: string; orderId: string; quantity: number; unit_price: number;
      unit_price_ex_vat?: number; discount_percent?: number; is_gift?: boolean;
    }) => {
      const discountMult = 1 - (discount_percent || 0) / 100;
      const effectiveExVat = (unit_price_ex_vat ?? unit_price / 1.22) * discountMult;
      const effectiveInclVat = effectiveExVat * 1.22;
      const line_total = is_gift ? 0 : quantity * Math.round(effectiveInclVat * 100) / 100;

      const updates: Record<string, unknown> = { quantity, unit_price, line_total };
      if (unit_price_ex_vat !== undefined) updates.unit_price_ex_vat = unit_price_ex_vat;
      if (discount_percent !== undefined) updates.discount_percent = discount_percent;
      if (is_gift !== undefined) updates.is_gift = is_gift;

      const { error } = await supabase.from('ecommerce_order_items').update(updates).eq('id', id);
      if (error) throw error;
      await recalcOrderTotals(orderId);
    },
    onSuccess: async (_, vars) => {
      toast.success('Prodotto aggiornato');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items', vars.orderId] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items-margin', vars.orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', vars.orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useDeleteOrderItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, orderId }: { id: string; orderId: string }) => {
      const { error } = await supabase.from('ecommerce_order_items').delete().eq('id', id);
      if (error) throw error;
      await recalcOrderTotals(orderId);
    },
    onSuccess: async (_, vars) => {
      toast.success('Prodotto rimosso');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items', vars.orderId] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items-margin', vars.orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', vars.orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useApplyCoupon(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ couponCode, companyId }: { couponCode: string; companyId: string }) => {
      // Validate coupon
      const { data: coupon, error } = await supabase
        .from('ecommerce_coupons')
        .select('*')
        .eq('code', couponCode.toUpperCase().trim())
        .eq('company_id', companyId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;
      if (!coupon) throw new Error('Codice coupon non valido');

      // Check validity dates
      const now = new Date().toISOString();
      if (coupon.valid_from && now < coupon.valid_from) throw new Error('Coupon non ancora valido');
      if (coupon.valid_until && now > coupon.valid_until) throw new Error('Coupon scaduto');
      if (coupon.max_uses && (coupon.current_uses || 0) >= coupon.max_uses) throw new Error('Coupon esaurito');

      // Get order subtotal to calculate discount
      const { data: order } = await supabase.from('ecommerce_orders').select('subtotal_ex_vat').eq('id', orderId).single();
      const subtotal = order?.subtotal_ex_vat || 0;

      let discount = 0;
      if (coupon.discount_type === 'percentage') {
        discount = Math.round(subtotal * (coupon.discount_value / 100) * 100) / 100;
      } else {
        discount = Math.min(coupon.discount_value, subtotal);
      }

      if (coupon.min_order_amount && subtotal < coupon.min_order_amount) {
        throw new Error(`Ordine minimo €${coupon.min_order_amount} per usare questo coupon`);
      }

      // Apply coupon
      await supabase.from('ecommerce_orders').update({
        coupon_code: coupon.code,
        coupon_discount: discount,
        updated_at: new Date().toISOString(),
      }).eq('id', orderId);

      await recalcOrderTotals(orderId);
      return { code: coupon.code, discount };
    },
    onSuccess: async (result) => {
      toast.success(`Coupon ${result.code} applicato: -€${result.discount.toFixed(2)}`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemoveCoupon(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await supabase.from('ecommerce_orders').update({
        coupon_code: null,
        coupon_discount: 0,
        updated_at: new Date().toISOString(),
      }).eq('id', orderId);
      await recalcOrderTotals(orderId);
    },
    onSuccess: async () => {
      toast.success('Coupon rimosso');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order-items', orderId] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useSendOrderEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { order_id: string; subject: string; body: string; to_email: string; company_id: string }) => {
      const { data, error } = await supabase.functions.invoke('ecommerce-order-email', {
        body: params,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: async (_, vars) => {
      toast.success('Email inviata con successo');
      await queryClient.invalidateQueries({ queryKey: ['ecommerce-order-notes', vars.order_id] });
    },
    onError: (e: Error) => toast.error('Errore invio email: ' + e.message),
  });
}

export function useToggleShippingGift(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (gifted: boolean) => {
      const { error } = await supabase.from('ecommerce_orders')
        .update({ shipping_gifted: gifted, updated_at: new Date().toISOString() } as any)
        .eq('id', orderId);
      if (error) throw error;
      await recalcOrderTotals(orderId);
    },
    onSuccess: async () => {
      toast.success('Spedizione aggiornata');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

export function useToggleFloorDelivery(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ enabled, cost }: { enabled: boolean; cost: number }) => {
      const { error } = await supabase.from('ecommerce_orders')
        .update({ 
          floor_delivery_enabled: enabled, 
          floor_delivery_cost: enabled ? cost : 0,
          updated_at: new Date().toISOString() 
        } as any)
        .eq('id', orderId);
      if (error) throw error;
      await recalcOrderTotals(orderId);
    },
    onSuccess: async () => {
      toast.success('Consegna al piano aggiornata');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['ecommerce-order', orderId] }),
        queryClient.invalidateQueries({ queryKey: ['client-ecommerce-orders'] }),
      ]);
    },
    onError: (e: Error) => toast.error('Errore: ' + e.message),
  });
}

async function recalcOrderTotals(orderId: string) {
  const { data: items } = await supabase.from('ecommerce_order_items')
    .select('line_total, unit_price_ex_vat, quantity, vat_rate, discount_percent, is_gift')
    .eq('order_id', orderId);
  if (!items) return;

  const subtotal_ex_vat = items.reduce((s, i) => {
    if (i.is_gift) return s;
    const discountMult = 1 - ((i.discount_percent as number) || 0) / 100;
    return s + ((i.unit_price_ex_vat || 0) * i.quantity * discountMult);
  }, 0);

  const vat_amount = items.reduce((s, i) => {
    if (i.is_gift) return s;
    const discountMult = 1 - ((i.discount_percent as number) || 0) / 100;
    return s + ((i.unit_price_ex_vat || 0) * i.quantity * discountMult * (i.vat_rate || 22) / 100);
  }, 0);

  const subtotal = items.reduce((s, i) => s + (i.line_total || 0), 0);

  const { data: order } = await supabase.from('ecommerce_orders')
    .select('shipping_cost, coupon_discount, shipping_gifted, floor_delivery_enabled, floor_delivery_cost')
    .eq('id', orderId).single();
  const shippingGifted = (order as any)?.shipping_gifted || false;
  const shippingCost = shippingGifted ? 0 : (order?.shipping_cost || 0);
  const floorDeliveryCost = (order as any)?.floor_delivery_enabled ? ((order as any)?.floor_delivery_cost || 0) : 0;
  const shippingVat = (shippingCost + floorDeliveryCost) * 0.22;
  const couponDiscount = order?.coupon_discount || 0;

  const totalExVat = Math.round((subtotal_ex_vat - couponDiscount) * 100) / 100;
  const totalVat = Math.round((vat_amount + shippingVat) * 100) / 100;

  await supabase.from('ecommerce_orders').update({
    subtotal,
    subtotal_ex_vat: Math.max(0, totalExVat),
    vat_amount: totalVat,
    discount_amount: couponDiscount,
    total: Math.round((Math.max(0, totalExVat) + shippingCost + floorDeliveryCost + totalVat) * 100) / 100,
    updated_at: new Date().toISOString(),
  }).eq('id', orderId);
}
