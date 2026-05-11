import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const STOREFRONT_COMPANY_ID = "aaf43813-6d3c-471f-abe2-eeb95dd743aa";

const log = (step: string, details?: any) => {
  const d = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[ECOMMERCE-CUSTOMER-PROFILE] ${step}${d}`);
};

/** Strip country prefix (IT, DE, FR, etc.) from VAT number for matching */
function normalizeVat(vat: string | null | undefined): string | null {
  if (!vat) return null;
  return vat.replace(/^[A-Z]{2}/i, "").trim();
}


function getDefaultLabel(type: string): string {
  const labels: Record<string, string> = {
    stripe: "Carta di Credito/Debito",
    bonifico: "Bonifico Bancario",
    riba: "Ri.Ba.",
    rid: "RID/SDD",
    paypal: "PayPal",
    contanti: "Contanti alla consegna",
    carta: "Carta di Credito",
  };
  return labels[type] || type;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Authorization header required");

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      log("Auth failed", { error: claimsError?.message });
      throw new Error("Invalid or expired token");
    }
    
    const userId = claimsData.claims.sub as string;
    const userEmail = claimsData.claims.email as string | undefined;
    const user = { id: userId, email: userEmail };
    log("Authenticated", { userId, email: userEmail });

    if (req.method === "GET") {
      return await handleGet(supabase, user, user.id);
    } else if (req.method === "POST") {
      const body = await req.json();
      return await handlePost(supabase, user, user.id, body);
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("ERROR", { message: msg });
    return new Response(JSON.stringify({ success: false, error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// ─── GET: Unified read ───────────────────────────────────────────────

async function handleGet(supabase: any, user: any, userId: string) {
  // 1. Profile — try by userId first, then by email
  let profile: any = null;
  
  const { data: profileById, error: profileByIdError } = await supabase
    .from("profiles")
    .select("id, user_id, company_name, vat_number, email, phone, fiscal_code, pec, sdi, provincia")
    .eq("user_id", userId)
    .maybeSingle();
  
  log("Profile query by user_id", { userId, found: !!profileById, error: profileByIdError?.message });
  
  if (profileById) {
    profile = profileById;
  } else if (user.email) {
    const { data: profileByEmail, error: profileByEmailError } = await supabase
      .from("profiles")
      .select("id, user_id, company_name, vat_number, email, phone, fiscal_code, pec, sdi, provincia")
      .eq("email", user.email)
      .maybeSingle();
    
    log("Profile query by email", { email: user.email, found: !!profileByEmail, error: profileByEmailError?.message });
    
    if (profileByEmail) {
      profile = profileByEmail;
      log("Profile found by email fallback", { email: user.email });
    }
  }

  log("Profile", { found: !!profile, vat: profile?.vat_number });

  // 2. Resolve CRM client
  let client: any = null;

  const normalizedVat = normalizeVat(profile?.vat_number);

  if (normalizedVat) {
    // Match VAT with or without country prefix (e.g. both "10553711218" and "IT10553711218")
    const { data } = await supabase
      .from("clients")
      .select("id, company_name, vat_number, sales_price_list_id, block_type, block_reason")
      .eq("company_id", STOREFRONT_COMPANY_ID)
      .or(`vat_number.eq.${normalizedVat},vat_number.eq.IT${normalizedVat}`)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (data) client = data;
  }

  if (!client && user.email) {
    const { data } = await supabase
      .from("clients")
      .select("id, company_name, vat_number, sales_price_list_id, block_type, block_reason")
      .eq("company_id", STOREFRONT_COMPANY_ID)
      .or(`decision_maker_email.eq.${user.email},admin_contact_email.eq.${user.email},email.eq.${user.email}`)
      .maybeSingle();
    if (data) client = data;
  }

  log("Client", { found: !!client, id: client?.id });

  // 3. Parallel fetches
  const clientId = client?.id;

  const [priceListRes, addressesRes, paymentMethodsRes, ordersRes, ecomOrdersRes, loyaltyRes] =
    await Promise.all([
      // Price list
      client?.sales_price_list_id
        ? supabase
            .from("price_lists")
            .select("id, name, code, valid_from, valid_to")
            .eq("id", client.sales_price_list_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),

      // Addresses
      supabase
        .from("addresses")
        .select("id, label, address, city, postal_code, province, country, phone, is_default_shipping, is_default_billing, company_name, notes")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),

      // Payment methods
      clientId
        ? supabase
            .from("client_payment_methods")
            .select("id, payment_type, label, bank_name, iban, bic_swift, account_holder, default_payment_terms, is_ecommerce_default, ecommerce_max_order_amount, ecommerce_requires_approval")
            .eq("client_id", clientId)
            .eq("sync_to_ecommerce", true)
            .eq("ecommerce_enabled", true)
            .eq("is_active", true)
            .order("is_ecommerce_default", { ascending: false })
        : Promise.resolve({ data: [] }),

      // CRM orders
      supabase
        .from("orders")
        .select("id, order_number, status, total, created_at, billing_vat_number, guest_email, order_items(id, product_name, product_sku, quantity, unit_price, total_price)")
        .or(
          normalizedVat
            ? `user_id.eq.${userId},billing_vat_number.eq.${normalizedVat}`
            : `user_id.eq.${userId}`
        )
        .order("created_at", { ascending: false })
        .limit(50),

      // Ecommerce orders - match both with and without country prefix
      supabase
        .from("ecommerce_orders")
        .select("id, order_number, order_status, payment_status, total, created_at, customer_vat, customer_email, ecommerce_order_items(id, name, sku, quantity, unit_price, line_total)")
        .or(
          normalizedVat
            ? `user_id.eq.${userId},customer_vat.eq.${normalizedVat},customer_vat.eq.IT${normalizedVat},customer_email.eq.${user.email}`
            : `user_id.eq.${userId},customer_email.eq.${user.email}`
        )
        .order("created_at", { ascending: false })
        .limit(50),

      // Loyalty account - search by VAT across all matching clients (handles IT prefix variants)
      normalizedVat
        ? (async () => {
            const { data: matchingClients } = await supabase
              .from("clients")
              .select("id")
              .eq("company_id", STOREFRONT_COMPANY_ID)
              .or(`vat_number.eq.${normalizedVat},vat_number.eq.IT${normalizedVat}`);
            
            if (!matchingClients?.length) return { data: null };
            
            const clientIds = matchingClients.map((c: any) => c.id);
            const { data } = await supabase
              .from("loyalty_accounts")
              .select("id, total_points, available_points, lifetime_points, points_expiring_soon, next_expiry_date, current_tier_id, tier_updated_at, loyalty_tiers(id, name, min_points, points_multiplier, badge_color, badge_icon)")
              .in("client_id", clientIds)
              .order("lifetime_points", { ascending: false })
              .limit(1)
              .maybeSingle();
            return { data };
          })()
        : Promise.resolve({ data: null }),
    ]);

  // 4. Build payment methods with defaults fallback
  let paymentMethods = paymentMethodsRes.data || [];
  if (paymentMethods.length === 0) {
    paymentMethods = [
      { id: "default_stripe", payment_type: "stripe", label: "Carta di Credito/Debito", is_ecommerce_default: true, ecommerce_max_order_amount: null, ecommerce_requires_approval: false },
      { id: "default_bonifico", payment_type: "bonifico", label: "Bonifico Bancario Anticipato", is_ecommerce_default: false, ecommerce_max_order_amount: null, ecommerce_requires_approval: false },
    ];
  }

  // 5. Merge orders from both tables
  const crmOrders = (ordersRes.data || []).map((o: any) => ({
    id: o.id,
    order_number: o.order_number,
    status: o.status,
    total: o.total,
    created_at: o.created_at,
    source: "crm",
    items: o.order_items || [],
  }));

  const ecomOrders = (ecomOrdersRes.data || []).map((o: any) => ({
    id: o.id,
    order_number: o.order_number,
    status: o.order_status,
    payment_status: o.payment_status,
    total: o.total,
    created_at: o.created_at,
    source: "ecommerce",
    items: (o.ecommerce_order_items || []).map((i: any) => ({
      id: i.id, product_name: i.name, product_sku: i.sku, quantity: i.quantity, unit_price: i.unit_price, total_price: i.line_total,
    })),
  }));

  const allOrders = [...crmOrders, ...ecomOrders].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // 6. Summary
  const totalSpent = allOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

  const response = {
    success: true,
    profile: profile
      ? { id: profile.id, user_id: profile.user_id, company_name: profile.company_name, vat_number: profile.vat_number, email: profile.email, phone: profile.phone, fiscal_code: profile.fiscal_code || null, pec: profile.pec || null, sdi: profile.sdi || null, provincia: profile.provincia || null }
      : null,
    client: client
      ? {
          id: client.id,
          company_name: client.company_name,
          vat_number: client.vat_number,
          status: {
            is_blocked: !!client.block_type && client.block_type !== "none",
            block_type: client.block_type,
            block_reason: client.block_reason,
          },
        }
      : null,
    priceList: priceListRes.data || null,
    addresses: addressesRes.data || [],
    paymentMethods: paymentMethods.map((m: any) => ({
      id: m.id,
      type: m.payment_type,
      label: m.label || getDefaultLabel(m.payment_type),
      isDefault: m.is_ecommerce_default,
      maxOrderAmount: m.ecommerce_max_order_amount,
      requiresApproval: m.ecommerce_requires_approval,
      ...(m.payment_type === "bonifico" && m.iban
        ? { bankDetails: { iban: m.iban, bic: m.bic_swift, accountHolder: m.account_holder, bankName: m.bank_name } }
        : {}),
    })),
    orders: allOrders,
    loyalty: loyaltyRes.data
      ? {
          total_points: loyaltyRes.data.total_points,
          available_points: loyaltyRes.data.available_points,
          lifetime_points: loyaltyRes.data.lifetime_points,
          points_expiring_soon: loyaltyRes.data.points_expiring_soon,
          next_expiry_date: loyaltyRes.data.next_expiry_date,
          tier: loyaltyRes.data.loyalty_tiers
            ? {
                name: loyaltyRes.data.loyalty_tiers.name,
                min_points: loyaltyRes.data.loyalty_tiers.min_points,
                multiplier: loyaltyRes.data.loyalty_tiers.points_multiplier,
                badge_color: loyaltyRes.data.loyalty_tiers.badge_color,
                badge_icon: loyaltyRes.data.loyalty_tiers.badge_icon,
              }
            : null,
        }
      : null,
    summary: {
      total_orders: allOrders.length,
      total_spent: totalSpent,
      is_linked_client: !!clientId,
    },
  };

  log("Response built", { orders: allOrders.length, addresses: (addressesRes.data || []).length, loyalty: !!loyaltyRes.data });

  return new Response(JSON.stringify(response), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
}

// ─── POST: Write actions ─────────────────────────────────────────────

async function handlePost(supabase: any, user: any, userId: string, body: any) {
  const { action, data } = body;
  if (!action) throw new Error("Missing 'action' field");

  log("POST action", { action });

  switch (action) {
    case "update_profile":
      return await updateProfile(supabase, user, userId, data);
    case "add_address":
      return await addAddress(supabase, user, userId, data);
    case "update_address":
      return await updateAddress(supabase, user, userId, data);
    case "delete_address":
      return await deleteAddress(supabase, user, userId, data);
    case "set_default_address":
      return await setDefaultAddress(supabase, user, userId, data);
    case "sync_guest_orders":
      return await syncGuestOrders(supabase, user, userId);
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}

function ok(data: any) {
  return new Response(JSON.stringify({ success: true, ...data }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
}

// ─── update_profile ──────────────────────────────────────────────────

async function updateProfile(supabase: any, user: any, userId: string, data: any) {
  if (!data) throw new Error("Missing data for update_profile");

  const allowed: Record<string, any> = {};
  for (const key of ["company_name", "phone", "vat_number"]) {
    if (data[key] !== undefined) allowed[key] = data[key];
  }

  if (Object.keys(allowed).length === 0) throw new Error("No valid fields to update");

  const { data: updated, error } = await supabase
    .from("profiles")
    .update(allowed)
    .eq("user_id", userId)
    .select()
    .single();
  
  if (error) throw new Error(`Profile update failed: ${error.message}`);

  log("Profile updated", allowed);
  return ok({ profile: updated });
}

// ─── add_address ─────────────────────────────────────────────────────

async function addAddress(supabase: any, user: any, userId: string, data: any) {
  if (!data) throw new Error("Missing data for add_address");

  if (data.is_default_shipping) {
    await supabase.from("addresses").update({ is_default_shipping: false }).eq("user_id", userId);
  }
  if (data.is_default_billing) {
    await supabase.from("addresses").update({ is_default_billing: false }).eq("user_id", userId);
  }

  const { data: address, error } = await supabase
    .from("addresses")
    .insert({ ...data, user_id: userId })
    .select()
    .single();

  if (error) throw new Error(`Add address failed: ${error.message}`);

  log("Address added", { id: address.id });
  return ok({ address });
}

// ─── update_address ──────────────────────────────────────────────────

async function updateAddress(supabase: any, user: any, userId: string, data: any) {
  if (!data?.id) throw new Error("Missing address id");

  const { data: existing } = await supabase
    .from("addresses")
    .select("id")
    .eq("id", data.id)
    .eq("user_id", userId)
    .single();

  if (!existing) throw new Error("Address not found or not owned by user");

  const { id, ...updates } = data;

  if (updates.is_default_shipping) {
    await supabase.from("addresses").update({ is_default_shipping: false }).eq("user_id", userId);
  }
  if (updates.is_default_billing) {
    await supabase.from("addresses").update({ is_default_billing: false }).eq("user_id", userId);
  }

  const { data: updated, error } = await supabase
    .from("addresses")
    .update(updates)
    .eq("id", id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw new Error(`Update address failed: ${error.message}`);

  log("Address updated", { id });
  return ok({ address: updated });
}

// ─── delete_address ──────────────────────────────────────────────────

async function deleteAddress(supabase: any, user: any, userId: string, data: any) {
  if (!data?.id) throw new Error("Missing address id");

  const { error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", data.id)
    .eq("user_id", userId);

  if (error) throw new Error(`Delete address failed: ${error.message}`);

  log("Address deleted", { id: data.id });
  return ok({ deleted: data.id });
}

// ─── set_default_address ─────────────────────────────────────────────

async function setDefaultAddress(supabase: any, user: any, userId: string, data: any) {
  if (!data?.id || !data?.type) throw new Error("Missing address id or type (shipping|billing)");

  const field = data.type === "shipping" ? "is_default_shipping" : "is_default_billing";

  await supabase.from("addresses").update({ [field]: false }).eq("user_id", userId);

  const { data: updated, error } = await supabase
    .from("addresses")
    .update({ [field]: true })
    .eq("id", data.id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) throw new Error(`Set default failed: ${error.message}`);

  log("Default address set", { id: data.id, type: data.type });
  return ok({ address: updated });
}

// ─── sync_guest_orders ───────────────────────────────────────────────

async function syncGuestOrders(supabase: any, user: any, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("vat_number")
    .eq("user_id", userId)
    .maybeSingle();

  const nVat = normalizeVat(profile?.vat_number);
  let syncedCrm = 0;
  let syncedEcom = 0;

  // Sync CRM orders
  if (nVat) {
    const { data: guestOrders } = await supabase
      .from("orders")
      .select("id")
      .is("user_id", null)
      .eq("billing_vat_number", nVat);

    if (guestOrders?.length) {
      const ids = guestOrders.map((o: any) => o.id);
      await supabase.from("orders").update({ user_id: userId }).in("id", ids);
      syncedCrm = ids.length;
    }
  }

  // Also by email
  if (user.email) {
    const { data: guestByEmail } = await supabase
      .from("orders")
      .select("id")
      .is("user_id", null)
      .eq("guest_email", user.email);

    if (guestByEmail?.length) {
      const ids = guestByEmail.map((o: any) => o.id);
      await supabase.from("orders").update({ user_id: userId }).in("id", ids);
      syncedCrm += ids.length;
    }
  }

  // Sync ecommerce orders
  if (nVat) {
    const { data: ecomGuest } = await supabase
      .from("ecommerce_orders")
      .select("id")
      .is("user_id", null)
      .or(`customer_vat.eq.${nVat},customer_vat.eq.IT${nVat}`);

    if (ecomGuest?.length) {
      const ids = ecomGuest.map((o: any) => o.id);
      await supabase.from("ecommerce_orders").update({ user_id: userId }).in("id", ids);
      syncedEcom = ids.length;
    }
  }

  if (user.email) {
    const { data: ecomByEmail } = await supabase
      .from("ecommerce_orders")
      .select("id")
      .is("user_id", null)
      .eq("customer_email", user.email);

    if (ecomByEmail?.length) {
      const ids = ecomByEmail.map((o: any) => o.id);
      await supabase.from("ecommerce_orders").update({ user_id: userId }).in("id", ids);
      syncedEcom += ids.length;
    }
  }

  log("Guest orders synced", { crm: syncedCrm, ecommerce: syncedEcom });
  return ok({ synced: { crm_orders: syncedCrm, ecommerce_orders: syncedEcom } });
}
