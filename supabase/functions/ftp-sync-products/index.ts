import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Client } from "npm:basic-ftp@5.0.5";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[FTP-SYNC] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

// Parse CSV line handling quoted values
function parseCSVLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      values.push(current.trim().replace(/^"|"$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim().replace(/^"|"$/g, ''));
  return values;
}

// Stream parse CSV - process line by line to save memory
function* streamParseCSV(content: string, delimiter = ';'): Generator<Record<string, string>> {
  const lines = content.split('\n');
  if (lines.length < 2) return;
  
  const headers = parseCSVLine(lines[0], delimiter);
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const values = parseCSVLine(line, delimiter);
    if (values.length < headers.length) continue;
    
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] || '';
    });
    yield row;
  }
}

// Match price list markup rules (same logic as bulk-recalculate-prices)
interface PriceListRule {
  rule_type: string;
  rule_value: string;
  markup_percent: number;
  discount_percent: number | null;
  priority: number;
}

function calculatePriceFromRules(
  sku: string,
  brand: string | null,
  categoryName: string | null,
  groupName: string | null,
  subgroupName: string | null,
  purchasePrice: number,
  rules: PriceListRule[],
  defaultMarkup: number
): number {
  let matchedRule: PriceListRule | null = null;

  // Pass 1: Match on supplier data (technical_specs hierarchy) - sorted by priority desc
  for (const rule of rules) {
    const rv = rule.rule_value.toLowerCase();
    let matches = false;
    if (rule.rule_type === 'sku' && rule.rule_value === sku) matches = true;
    else if (rule.rule_type === 'brand' && brand && rv === brand.toLowerCase()) matches = true;
    else if (rule.rule_type === 'subgroup' &&
      ((subgroupName && rv === subgroupName.toLowerCase()) || (groupName && rv === groupName.toLowerCase()))) matches = true;
    else if (rule.rule_type === 'category' && categoryName && rv === categoryName.toLowerCase()) matches = true;
    else if (rule.rule_type === 'macro_category' && rule.rule_value === '__ALL__') matches = true;
    if (matches) { matchedRule = rule; break; }
  }

  if (matchedRule) {
    const basePrice = purchasePrice * (1 + matchedRule.markup_percent / 100);
    return Math.round(basePrice * (1 - (matchedRule.discount_percent || 0) / 100) * 100) / 100;
  }

  // Fallback: default markup
  return Math.round(purchasePrice * (1 + defaultMarkup / 100) * 100) / 100;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ftpPassword = Deno.env.get('PBS_FTP_PASSWORD');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body = await req.json().catch(() => ({}));
    const { sync_type = 'products', max_products = 0, offset = 0, company_id = null, _skip_count = 0, _auto_continue = false } = body;

    logStep('Starting sync', { sync_type, max_products, offset });

    // Get FTP config
    let query = supabase.from('supplier_ftp_config').select('*').eq('is_active', true);
    if (company_id) query = query.eq('company_id', company_id);
    const { data: configs } = await query;

    if (!configs?.length) {
      return new Response(JSON.stringify({ success: false, message: 'No FTP config found' }), 
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const config = configs[0];
    const client = new Client();
    client.ftp.verbose = false;

    // Create sync log
    const { data: syncLog } = await supabase.from('ftp_sync_logs').insert({
      company_id: config.company_id,
      config_id: config.id,
      sync_type,
      status: 'running',
      started_at: new Date().toISOString(),
    }).select().single();

    try {
      await client.access({
        host: config.ftp_host,
        port: config.ftp_port,
        user: config.ftp_user,
        password: ftpPassword || '',
        secure: false,
      });
      logStep('FTP connected');

      // Get default e-commerce price list and its markup rules
      const { data: priceList } = await supabase
        .from('price_lists').select('id')
        .eq('company_id', config.company_id).eq('is_active', true)
        .eq('applies_to_ecommerce', true).eq('is_default', true)
        .limit(1).single();

      let priceListRules: PriceListRule[] = [];
      if (priceList) {
        const { data: rules } = await supabase
          .from('price_list_markup_rules')
          .select('rule_type, rule_value, markup_percent, discount_percent, priority')
          .eq('price_list_id', priceList.id).eq('is_active', true)
          .order('priority', { ascending: false });
        priceListRules = (rules || []) as PriceListRule[];
      }

      // Fallback: ecommerce_markup_rules (legacy)
      let legacyMarkupRules: { rule_type: string; rule_value: string; markup_percent: number; priority: number }[] = [];
      if (!priceListRules.length) {
        const { data: markupRules } = await supabase
          .from('ecommerce_markup_rules').select('*')
          .eq('company_id', config.company_id).eq('is_active', true);
        legacyMarkupRules = markupRules || [];
      }

      const { data: ecomSettings } = await supabase
        .from('ecommerce_settings').select('default_markup_percent, vat_rate')
        .eq('company_id', config.company_id).single();

      const defaultMarkup = ecomSettings?.default_markup_percent || 25;
      const vatRate = ecomSettings?.vat_rate || 22;
      logStep('Price rules loaded', { priceListRules: priceListRules.length, legacyRules: legacyMarkupRules.length });

      let totalRecords = 0, inserted = 0, errors = 0;

      if (sync_type === 'products') {
        // Download Custprices (10MB - fits in memory)
        const tempFile = `/tmp/custprices_${Date.now()}.csv`;
        await client.downloadTo(tempFile, '/link/Custprices-10004667.csv');
        const rawBytes = await Deno.readFile(tempFile);
        const content = new TextDecoder('iso-8859-1').decode(rawBytes);
        await Deno.remove(tempFile);
        logStep('Downloaded Custprices', { size: content.length });

        // Process rows
        let productsToUpsert: Record<string, unknown>[] = [];
        let rowIndex = 0;

        for (const row of streamParseCSV(content)) {
          if (offset > 0 && rowIndex < offset) { rowIndex++; continue; }
          if (max_products > 0 && productsToUpsert.length >= max_products) break;
          
          const sku = row['Codice ArticoloDescription'] || '';
          const name = row['Descrizione ArticoloQuantity'] || '';
          const description = row['Descrizione OscarnetDescrizione ArticoloQuantity'] || '';
          const brand = row['Marchio'] || '';
          
          // Categorie gerarchiche dal CSV
          const categoryCode = row['Codice Categoria'] || '';
          const categoryName = row['Categoria'] || '';
          const groupCode = row['Codice Gruppo'] || '';
          const groupName = row['Gruppo'] || '';
          const subGroupCode = row['Codice Sotto Gruppo'] || '';
          const subGroupName = row['Sotto Gruppo'] || '';
          
          // Prezzi - Helper per numeri formato italiano (1.234,56 → 1234.56)
          const parseItalianNumber = (str: string): number => {
            if (!str) return 0;
            return parseFloat(str.replace(/\./g, '').replace(',', '.')) || 0;
          };
          
          // Prezzi dal CSV
          const purchasePrice = parseItalianNumber(row['Prezzo Base Rivenditore'] || '0');
          const publicPrice = parseItalianNumber(row['Prezzo Pubblico'] || '0');
          const publicPriceVat = parseItalianNumber(row['Prezzo Pubblico IVA Inclusa'] || '0');
          
          // === PROMO FIELDS ===
          const isPromoStr = row['Prezzo Promo'] || '';
          const isPromoFlag = isPromoStr.toLowerCase() === 'si';
          const promoStartStr = row['Data Inizio Promo'] || '';
          const promoEndStr = row['Data Fine Promo'] || '';
          
          // Helper to parse date in DD/MM/YYYY or YYYY-MM-DD format
          const parseDateStr = (dateStr: string): Date | null => {
            if (!dateStr) return null;
            const ddmmyyyy = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
            if (ddmmyyyy) {
              return new Date(parseInt(ddmmyyyy[3]), parseInt(ddmmyyyy[2]) - 1, parseInt(ddmmyyyy[1]));
            }
            const yyyymmdd = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            if (yyyymmdd) {
              return new Date(dateStr);
            }
            return null;
          };
          
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const promoStart = parseDateStr(promoStartStr);
          const promoEnd = parseDateStr(promoEndStr);
          
          // Check if promo is currently active
          const isPromoActive = isPromoFlag && promoStart && promoEnd && 
            today >= promoStart && today <= promoEnd;
          
          // Format date for DB (YYYY-MM-DD)
          const formatDateForDB = (d: Date | null): string | null => {
            if (!d) return null;
            return d.toISOString().split('T')[0];
          };
          
          // EAN/Barcode
          const ean = row['Codice a Barre Unità di Vendita'] || row['Codice a Barre Unit\u00e0 di Vendita'] || '';
          const eanBox = row['Codice a Barre Scatola'] || '';
          const eanPackage = row['Codice a Barre Imballo'] || '';
          
          // Dimensioni e peso
          const widthStr = (row['Larghezza'] || '0').replace(',', '.');
          const depthStr = (row['Profondità'] || row['Profondit\u00e0'] || '0').replace(',', '.');
          const heightStr = (row['Altezza'] || '0').replace(',', '.');
          const weightStr = (row['Peso'] || '0').replace(',', '.');
          const width = parseFloat(widthStr) || 0;
          const depth = parseFloat(depthStr) || 0;
          const height = parseFloat(heightStr) || 0;
          const weight = parseFloat(weightStr) || 0;
          
          // Riferimento originale (codice produttore)
          const originalRef = row['Riferimento OriginaleDescrizione ArticoloQuantity'] || '';
          
          // Status flags
          const isNew = row['Nuovo articolo'] === 'X' || row['Nuovo articolo'] === '1';
          const isDeleted = row['Articolo Eliminato e Discontinuato'] === 'X' || row['Articolo Eliminato e Discontinuato'] === '1';
          const is5Star = row['Articolo 5 Star'] === 'X' || row['Articolo 5 Star'] === '1';
          
          // Unità di vendita
          const sellingUnit = row['Selling unit'] || 'PZ';
          const qtyPerUnit = parseInt(row['Qty item for selling unit'] || '1') || 1;
          const minQty = parseInt(row['Minimum selling qty'] || '1') || 1;
          const multipleQty = parseInt(row['Multiple selling qty'] || '1') || 1;
          
          if (!sku || !name) { errors++; rowIndex++; continue; }
          
          // Calculate price using price list rules (same as bulk-recalculate-prices)
          let finalSalePrice: number;
          if (priceListRules.length > 0) {
            finalSalePrice = calculatePriceFromRules(sku, brand, categoryName, groupName, subGroupName, purchasePrice, priceListRules, defaultMarkup);
          } else if (legacyMarkupRules.length > 0) {
            // Legacy fallback
            const legacyAsRules: PriceListRule[] = legacyMarkupRules.map(r => ({ ...r, discount_percent: null }));
            finalSalePrice = calculatePriceFromRules(sku, brand, categoryName, groupName, subGroupName, purchasePrice, legacyAsRules, defaultMarkup);
          } else {
            finalSalePrice = Math.round(purchasePrice * (1 + defaultMarkup / 100) * 100) / 100;
          }
          
          // Mappa la categoria in base al codice/nome
          let productCategory = 'cancelleria';
          const catLower = (categoryName || '').toLowerCase();
          if (catLower.includes('informatica') || catLower.includes('computer')) productCategory = 'computer';
          else if (catLower.includes('stampant') || catLower.includes('printer')) productCategory = 'stampante';
          else if (catLower.includes('software')) productCategory = 'software';
          
          // EAN prioritario: unità vendita > scatola > imballo
          const primaryEan = ean || eanBox || eanPackage || null;
          
          productsToUpsert.push({
            company_id: config.company_id,
            sku,
            name,
            description: description || null,
            brand: brand || null,
            model: originalRef || null,
            ean: primaryEan, // NUOVO: campo dedicato EAN
            product_category: productCategory,
            purchase_price: purchasePrice,
            recommended_sale_price: finalSalePrice, // Calcolato dal listino di default
            supplier_code: sku,
            supplier_name: config.supplier_name,
            ftp_last_sync: new Date().toISOString(),
            is_active: !isDeleted,
            is_new: isNew,
            marked_new_at: isNew ? new Date().toISOString() : null,
            // Promo fields
            is_promo: isPromoActive,
            promo_start_date: isPromoActive ? formatDateForDB(promoStart) : null,
            promo_end_date: isPromoActive ? formatDateForDB(promoEnd) : null,
            promo_purchase_price: isPromoActive ? purchasePrice : null,
            // regular_purchase_price will be handled separately (needs existing value check)
            // Store extended attributes in technical_specs JSON
            weight_kg: weight || 0,
            technical_specs: JSON.stringify({
              category_code: categoryCode,
              category_name: categoryName,
              group_code: groupCode,
              group_name: groupName,
              subgroup_code: subGroupCode,
              subgroup_name: subGroupName,
              ean,
              ean_box: eanBox,
              ean_package: eanPackage,
              dimensions: { width, depth, height, weight },
              original_ref: originalRef,
              public_price: publicPrice,
              public_price_vat: publicPriceVat,
              selling_unit: sellingUnit,
              qty_per_unit: qtyPerUnit,
              min_qty: minQty,
              multiple_qty: multipleQty,
              is_new: isNew,
              is_5star: is5Star,
              is_promo: isPromoActive,
              promo_start: formatDateForDB(promoStart),
              promo_end: formatDateForDB(promoEnd),
            }),
          });
          
          rowIndex++;
        }

        totalRecords = productsToUpsert.length;
        
        // If auto-continuing, skip already-processed products
        if (_skip_count > 0 && _skip_count < productsToUpsert.length) {
          productsToUpsert = productsToUpsert.slice(_skip_count);
          logStep('Auto-continue: skipping already processed', { skipped: _skip_count, remaining: productsToUpsert.length });
        }
        
        logStep('Prepared products', { count: productsToUpsert.length, total: totalRecords, skipCount: _skip_count });

        // Batch upsert - small batches to avoid statement timeout
        const batchSize = 15;
        const startTime = Date.now();
        const MAX_RUNTIME_MS = 120_000; // 2 minutes, leave margin for cleanup
        let shouldContinue = false;
        let continueFromIndex = 0;
        
        for (let i = 0; i < productsToUpsert.length; i += batchSize) {
          // Check if we're running out of time
          if (Date.now() - startTime > MAX_RUNTIME_MS) {
            shouldContinue = true;
            continueFromIndex = i;
            logStep('Time limit reached, will auto-continue', { processed: inserted, remaining: productsToUpsert.length - i });
            break;
          }
          
          const batch = productsToUpsert.slice(i, i + batchSize);
          const { error } = await supabase
            .from('products')
            .upsert(batch, { onConflict: 'company_id,sku', ignoreDuplicates: false });
          
          if (error) {
            logStep('Batch error', { error: error.message, at: i });
            errors += batch.length;
          } else {
            inserted += batch.length;
          }
          
          if (i % 300 === 0) {
            logStep('Upsert progress', { processed: i + batch.length, total: productsToUpsert.length });
          }
        }
        
        // Auto-continue: fire-and-forget next chunk
        if (shouldContinue) {
          // Save remaining products as JSON in app_settings for the next invocation
          const remaining = productsToUpsert.slice(continueFromIndex);
          
          // Store remaining SKUs so next call can skip already-done ones
          await supabase.from('app_settings').upsert({
            key: 'ftp_sync_products_continue',
            value: JSON.stringify({
              remaining_count: remaining.length,
              total_original: totalRecords,
              inserted_so_far: inserted,
              errors_so_far: errors,
              company_id: config.company_id,
              config_id: config.id,
              sync_log_id: syncLog?.id,
            }),
            description: 'FTP product sync auto-continue state',
          }, { onConflict: 'key' });
          
          // Store remaining products in chunks via temp table approach - 
          // Instead, just re-invoke with a skip parameter
          logStep('Firing auto-continue', { remaining: remaining.length });
          
          fetch(`${supabaseUrl}/functions/v1/ftp-sync-products`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseServiceKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              sync_type: 'products',
              company_id: config.company_id,
              _skip_count: _skip_count + continueFromIndex,
              _auto_continue: true,
            }),
          }).catch(err => logStep('Auto-continue trigger failed', { error: err.message }));
          
          // Update sync log as partial
          await supabase.from('ftp_sync_logs').update({
            status: 'partial',
            total_records: totalRecords,
            inserted,
            errors,
          }).eq('id', syncLog?.id);
          
          client.close();
          
          return new Response(JSON.stringify({
            success: true,
            partial: true,
            stats: { totalRecords, inserted, errors, remaining: productsToUpsert.length - continueFromIndex },
            message: `Sync parziale: ${inserted} prodotti importati, continua automaticamente...`,
          }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
      }

      if (sync_type === 'stock') {
        // Download stock file (smaller, ~3.5MB)
        const tempFile = `/tmp/stock_${Date.now()}.csv`;
        await client.downloadTo(tempFile, '/link/DsktStockfile_sep.csv');
        const rawBytes = await Deno.readFile(tempFile);
        const content = new TextDecoder('iso-8859-1').decode(rawBytes);
        await Deno.remove(tempFile);
        logStep('Downloaded stock file', { size: content.length });

        // Helper to parse date in DD/MM/YYYY or YYYY-MM-DD format
        const parseDateStr = (dateStr: string): string | null => {
          if (!dateStr) return null;
          // Try DD/MM/YYYY format
          const ddmmyyyy = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
          if (ddmmyyyy) {
            return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
          }
          // Try YYYY-MM-DD format
          const yyyymmdd = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
          if (yyyymmdd) {
            return dateStr;
          }
          return null;
        };

        // Parse all stock data into array for bulk update
        const stockUpdates: { 
          sku: string; 
          qty: number; 
          active: boolean; 
          product_status: string;
          next_arrival_date: string | null;
          supplier_profile: string | null;
          dedicated_transport: boolean;
        }[] = [];
        
        for (const row of streamParseCSV(content)) {
          const sku = row['Code'] || '';
          if (!sku) continue;
          
          const quantity = parseInt(row['Quantity'] || '0') || 0;
          const profile = (row['Profile'] || 'STOCK').toUpperCase();
          const nextArrivalStr = row['NextArrivalDate'] || '';
          const sellHold = row['SellHold'] === 'Y';
          const purchHold = row['PurchHold'] === 'Y';
          const dedicatedTransportRaw = (row['DedicatedTransport'] || '').toUpperCase();
          
          // Determine product status from Profile field
          let productStatus = 'stock';
          if (profile === 'OBSOLETE') productStatus = 'obsolete';
          else if (profile === 'DISCONTINUED') productStatus = 'discontinued';
          else if (profile === 'ON_ORDER' || profile === 'ONORDER') productStatus = 'on_order';
          else if (profile === 'STOCK') productStatus = 'stock';
          
          // Parse next arrival date
          const nextArrivalDate = parseDateStr(nextArrivalStr);
          
          stockUpdates.push({
            sku,
            qty: quantity,
            active: productStatus !== 'obsolete' && !sellHold && !purchHold,
            product_status: productStatus,
            next_arrival_date: nextArrivalDate,
            supplier_profile: profile || null,
            dedicated_transport: dedicatedTransportRaw === 'SI',
          });
          
          totalRecords++;
        }
        
        logStep('Parsed stock data', { count: stockUpdates.length });

        // Use bulk RPC for much faster updates (batch of 1000 at a time to avoid statement timeout)
        const batchSize = 200;
        let updated = 0;
        
        for (let i = 0; i < stockUpdates.length; i += batchSize) {
          const batch = stockUpdates.slice(i, i + batchSize);
          
          const { data, error } = await supabase.rpc('bulk_update_stock', {
            p_company_id: config.company_id,
            p_updates: batch,
          });
          
          if (error) {
            logStep('Bulk update error', { error: error.message, batch: i });
          } else {
            updated += data || 0;
          }
          
          logStep('Stock update progress', { processed: i + batch.length, updated });
        }
        
        inserted = updated;
        logStep('Stock sync completed', { total: totalRecords, updated });
        
        // Aggiorna last_stock_sync
        await supabase.from('supplier_ftp_config').update({
          last_stock_sync: new Date().toISOString(),
          last_sync_status: 'success',
          last_sync_log: `Stock sync completato: ${updated} prodotti aggiornati su ${totalRecords}`,
        }).eq('id', config.id);
      }

      client.close();

      // Update logs
      await supabase.from('ftp_sync_logs').update({
        status: 'success',
        completed_at: new Date().toISOString(),
        total_records: totalRecords,
        inserted,
        errors,
      }).eq('id', syncLog?.id);

      await supabase.from('supplier_ftp_config').update({
        last_products_sync: new Date().toISOString(),
        last_sync_status: 'success',
        last_sync_log: `Sync completato: ${inserted} prodotti, ${errors} errori`,
      }).eq('id', config.id);

      // Trigger automatic EAN lookup for products without EAN (async, don't wait)
      if (sync_type === 'products' && inserted > 0) {
        logStep('Triggering EAN lookup for new products');
        fetch(`${supabaseUrl}/functions/v1/ean-lookup`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            company_id: config.company_id,
            max_products: 30, // Limit to avoid long running times
          }),
        }).catch(err => logStep('EAN lookup trigger failed', { error: err.message }));
      }

      return new Response(JSON.stringify({ 
        success: true, 
        stats: { totalRecords, inserted, errors },
        message: `Sync completato: ${inserted} prodotti importati`,
        ean_lookup_triggered: sync_type === 'products' && inserted > 0,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (syncError) {
      client.close();
      const errorMessage = syncError instanceof Error ? syncError.message : 'Unknown error';
      
      await supabase.from('ftp_sync_logs').update({
        status: 'error',
        completed_at: new Date().toISOString(),
        error_details: [{ error: errorMessage }],
      }).eq('id', syncLog?.id);

      return new Response(JSON.stringify({ success: false, error: errorMessage }), 
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ success: false, error: errorMessage }), 
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
