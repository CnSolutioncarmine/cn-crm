import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const companyId = url.searchParams.get('company_id');
    const format = url.searchParams.get('format') || 'xml'; // xml or csv
    const platform = url.searchParams.get('platform') || 'facebook'; // facebook or tiktok
    const limitParam = url.searchParams.get('limit'); // optional: limit number of products

    if (!companyId) {
      return new Response(JSON.stringify({ error: 'company_id required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Check settings
    const { data: settings } = await supabase
      .from('ecommerce_settings')
      .select('*')
      .eq('company_id', companyId)
      .single();

    if (!settings || !settings.feed_enabled) {
      return new Response(JSON.stringify({ error: 'Feed not enabled' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get markup rules
    const { data: markupRules } = await supabase
      .from('ecommerce_markup_rules')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('priority', { ascending: false });

    // Fetch products in batches
    const PAGE_SIZE = 1000;
    let allProducts: any[] = [];
    let page = 0;
    let hasMore = true;

    while (hasMore) {
      const { data: products, error } = await supabase
        .from('products')
        .select('id, sku, name, description, brand, purchase_price, recommended_sale_price, product_category, image_url, image_urls, stock_quantity, ean, technical_specs, is_active, weight_kg')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .eq('auto_publish_ecommerce', true)
        .gt('purchase_price', 0)
        .not('image_url', 'is', null)
        .neq('image_url', '')
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (error) throw error;
      if (!products || products.length === 0) {
        hasMore = false;
      } else {
        allProducts = allProducts.concat(products);
        if (products.length < PAGE_SIZE) hasMore = false;
        page++;
    }

    // Apply limit if specified
    if (limitParam) {
      const limit = parseInt(limitParam, 10);
      if (!isNaN(limit) && limit > 0) {
        allProducts = allProducts.slice(0, limit);
      }
    }
    }

    const vatRate = settings.vat_rate || 22;
    const defaultMarkup = settings.default_markup_percent || 25;
    const storeDomain = settings.store_domain || 'https://shop.example.com';
    const storeName = settings.store_name || 'Shop';

    // Calculate prices
    const feedProducts = allProducts.map((p: any) => {
      let salePrice = p.recommended_sale_price;
      if (!salePrice || salePrice <= 0) {
        salePrice = p.purchase_price * (1 + defaultMarkup / 100);
        // Apply markup rules
        if (markupRules) {
          for (const rule of markupRules) {
            if (rule.rule_type === 'sku' && rule.rule_value === p.sku) {
              salePrice = p.purchase_price * (1 + rule.markup_percent / 100);
              if (rule.discount_percent) salePrice *= (1 - rule.discount_percent / 100);
              break;
            }
            if (rule.rule_type === 'brand' && p.brand && rule.rule_value.toLowerCase() === p.brand.toLowerCase()) {
              salePrice = p.purchase_price * (1 + rule.markup_percent / 100);
              if (rule.discount_percent) salePrice *= (1 - rule.discount_percent / 100);
              break;
            }
            if (rule.rule_type === 'category' && p.product_category && rule.rule_value.toLowerCase() === p.product_category.toLowerCase()) {
              salePrice = p.purchase_price * (1 + rule.markup_percent / 100);
              if (rule.discount_percent) salePrice *= (1 - rule.discount_percent / 100);
              break;
            }
          }
        }
      }

      const priceWithVat = salePrice * (1 + vatRate / 100);
      const gtin = p.ean || null;
      const availability = (p.stock_quantity || 0) > 0 ? 'in stock' : 'out of stock';

      // Parse category and selling constraints from technical_specs
      let googleCategory = '';
      let minQty = 1;
      let multipleQty = 1;
      let sellingUnit = '';
      let qtyPerUnit = 1;
      try {
        const specs = p.technical_specs ? JSON.parse(p.technical_specs) : {};
        googleCategory = specs.category_name || p.product_category || '';
        minQty = specs.min_qty || 1;
        multipleQty = specs.multiple_qty || 1;
        sellingUnit = specs.selling_unit || '';
        qtyPerUnit = specs.qty_per_unit || 1;
      } catch { googleCategory = p.product_category || ''; }

      // Build description with selling constraints
      let desc = (p.description || p.name).replace(/<[^>]*>/g, '');
      const constraints: string[] = [];
      if (sellingUnit && sellingUnit !== 'PZ') constraints.push(`Unità di vendita: ${sellingUnit} (${qtyPerUnit} pz)`);
      if (minQty > 1) constraints.push(`Quantità minima d'ordine: ${minQty}`);
      if (multipleQty > 1) constraints.push(`Vendita in multipli di: ${multipleQty}`);
      if (constraints.length > 0) {
        desc = desc.substring(0, 4800) + ' | ' + constraints.join(' | ');
      } else {
        desc = desc.substring(0, 5000);
      }

      // Price reflects single unit; for CONF/PK the price is per package
      const unitPrice = priceWithVat;

      return {
        id: p.sku || p.id,
        unique_id: p.id,
        title: p.name,
        description: desc,
        link: `${storeDomain}/catalogo/${p.id}`,
        image_link: p.image_url || '',
        additional_image_links: (p.image_urls || []).filter((u: string) => u !== p.image_url).join(','),
        price: `${unitPrice.toFixed(2)} EUR`,
        availability,
        brand: p.brand || storeName,
        gtin: gtin || '',
        condition: 'new',
        google_product_category: googleCategory,
        item_group_id: p.brand || '',
        stock_quantity: p.stock_quantity || 0,
        weight_kg: p.weight_kg || 0,
        min_qty: minQty,
        multiple_qty: multipleQty,
        selling_unit: sellingUnit,
        qty_per_unit: qtyPerUnit,
        color: '',
        size: '',
        material: '',
      };
    });

    if (format === 'csv') {
      return generateCSV(feedProducts, platform, corsHeaders);
    }
    return generateXML(feedProducts, storeName, storeDomain, platform, corsHeaders);

  } catch (error) {
    console.error('Product feed error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function generateXML(products: any[], storeName: string, storeLink: string, platform: string, headers: Record<string, string>) {
  const items = products.map(p => `
    <item>
      <g:id>${escapeXml(p.unique_id || p.id)}</g:id>
      <g:title>${escapeXml(p.title)}</g:title>
      <g:description>${escapeXml(p.description)}</g:description>
      <g:link>${escapeXml(p.link)}</g:link>
      <g:image_link>${escapeXml(p.image_link)}</g:image_link>
      <g:price>${p.price}</g:price>
      <g:availability>${p.availability}</g:availability>
      <g:brand>${escapeXml(p.brand)}</g:brand>
      ${p.gtin ? `<g:gtin>${escapeXml(p.gtin)}</g:gtin>` : ''}
      <g:condition>${p.condition}</g:condition>
      ${p.google_product_category ? `<g:google_product_category>${escapeXml(p.google_product_category)}</g:google_product_category>` : ''}
      ${p.item_group_id ? `<g:item_group_id>${escapeXml(p.item_group_id)}</g:item_group_id>` : ''}
    </item>`).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escapeXml(storeName)}</title>
    <link>${escapeXml(storeLink)}</link>
    <description>Product feed for ${platform}</description>
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { ...headers, 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

function generateCSV(products: any[], platform: string, headers: Record<string, string>) {
  if (platform === 'tiktok') {
    return generateTikTokCSV(products, headers);
  }
  return generateFacebookCSV(products, headers);
}

function generateTikTokCSV(products: any[], headers: Record<string, string>) {
  // TikTok feed URL expects standard CSV: header row + data rows
  const allColumns = [
    'sku_id', 'title', 'description', 'availability', 'condition', 'price',
    'link', 'image_link', 'video_link', 'brand', 'additional_image_link',
    'age_group', 'color', 'gender', 'item_group_id', 'google_product_category',
    'material', 'pattern', 'product_type', 'sale_price', 'sale_price_effective_date',
    'shipping', 'shipping_weight', 'gtin', 'mpn', 'size', 'tax',
    'custom_label_0', 'custom_label_1', 'custom_label_2', 'custom_label_3', 'custom_label_4'
  ];

  const headerRow = allColumns.join(',');

  const dataRows = products.map(p => {
    const weightStr = p.weight_kg > 0 ? `${p.weight_kg} kg` : '';
    const row: Record<string, string> = {
      sku_id: p.unique_id || p.id || '',
      title: p.title || '',
      description: (p.description || p.title || '').substring(0, 10000),
      availability: p.availability === 'in stock' ? 'in stock' : 'out of stock',
      condition: 'new',
      price: p.price || '',
      link: p.link || '',
      image_link: p.image_link || '',
      video_link: '',
      brand: p.brand || '',
      additional_image_link: p.additional_image_links || '',
      age_group: '',
      color: p.color || '',
      gender: '',
      item_group_id: p.item_group_id || '',
      google_product_category: p.google_product_category || '',
      material: p.material || '',
      pattern: '',
      product_type: p.google_product_category || '',
      sale_price: '',
      sale_price_effective_date: '',
      shipping: 'IT:::0.00 EUR',
      shipping_weight: weightStr,
      gtin: p.gtin || '',
      mpn: p.unique_id || p.id || '',
      size: p.size || '',
      tax: '',
      custom_label_0: p.min_qty > 1 ? `Min ordine: ${p.min_qty}` : '',
      custom_label_1: p.multiple_qty > 1 ? `Multiplo: ${p.multiple_qty}` : '',
      custom_label_2: p.selling_unit && p.selling_unit !== 'PZ' ? `${p.selling_unit} (${p.qty_per_unit} pz)` : '',
      custom_label_3: '',
      custom_label_4: '',
    };
    return allColumns.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',');
  });

  const csv = [headerRow, ...dataRows].join('\n');
  return new Response(csv, {
    headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="product-feed-tiktok.csv"' },
  });
}

function generateFacebookCSV(products: any[], headers: Record<string, string>) {
  const csvHeaders = [
    'id', 'title', 'description', 'availability', 'condition', 'price',
    'link', 'image_link', 'brand', 'google_product_category', 'fb_product_category',
    'quantity_to_sell_on_facebook', 'sale_price', 'sale_price_effective_date',
    'item_group_id', 'gender', 'color', 'size', 'age_group', 'material',
    'pattern', 'shipping', 'shipping_weight', 'gtin',
    'custom_label_0', 'custom_label_1', 'custom_label_2'
  ];

  const rows = products.map(p => {
    const quantity = (p.stock_quantity || 0) > 0 ? String(p.stock_quantity) : '0';
    const row: Record<string, string> = {
      id: p.unique_id || p.id || '',
      title: p.title || '',
      description: p.description || '',
      availability: p.availability || 'out of stock',
      condition: p.condition || 'new',
      price: p.price || '',
      link: p.link || '',
      image_link: p.image_link || '',
      brand: p.brand || '',
      google_product_category: p.google_product_category || '',
      fb_product_category: p.google_product_category || '',
      quantity_to_sell_on_facebook: quantity,
      sale_price: '',
      sale_price_effective_date: '',
      item_group_id: p.item_group_id || '',
      gender: '',
      color: p.color || '',
      size: p.size || '',
      age_group: '',
      material: p.material || '',
      pattern: '',
      shipping: 'IT:::0.00 EUR',
      shipping_weight: '',
      gtin: p.gtin || '',
      custom_label_0: p.min_qty > 1 ? `Min: ${p.min_qty}` : '',
      custom_label_1: p.multiple_qty > 1 ? `Multiplo: ${p.multiple_qty}` : '',
      custom_label_2: p.selling_unit && p.selling_unit !== 'PZ' ? `${p.selling_unit} (${p.qty_per_unit} pz)` : '',
    };
    return csvHeaders.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',');
  });

  const csv = [csvHeaders.join(','), ...rows].join('\n');
  return new Response(csv, {
    headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="product-feed-facebook.csv"' },
  });
}

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
