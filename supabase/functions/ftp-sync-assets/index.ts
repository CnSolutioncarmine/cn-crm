import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Client } from "npm:basic-ftp@5.0.5";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[FTP-SYNC-ASSETS] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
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

// Extract best resolution image URL
function getBestImageUrl(row: Record<string, string>): string | null {
  return row['Asset Resolution ZOOM'] || 
         row['Asset Resolution XL1'] || 
         row['Asset Resolution XL'] || 
         row['Asset Resolution L'] || 
         null;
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
    const { 
      company_id = null, 
      batch_number = 0, 
      batch_size = 200, 
      only_missing_images = false,
      auto_continue = false 
    } = body;

    logStep('Starting asset sync', { company_id, batch_number, batch_size, only_missing_images, auto_continue });

    // Get FTP config
    let query = supabase.from('supplier_ftp_config').select('*').eq('is_active', true);
    if (company_id) query = query.eq('company_id', company_id);
    const { data: configs } = await query;

    if (!configs?.length) {
      return new Response(JSON.stringify({ success: false, message: 'No FTP config found' }), 
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const config = configs[0];
    
    if (!config.assets_sync_enabled) {
      return new Response(JSON.stringify({ success: false, message: 'Asset sync is disabled' }), 
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Get products that need asset sync - prioritize those WITHOUT images
    // First: products with no image AND never synced
    // Then: products with no image (even if synced before - retry)
    // Finally: products never synced at all
    let products: { sku: string }[] = [];
    
    if (only_missing_images) {
      // Only products without images (retry even if synced before)
      const { data, error } = await supabase
        .from('products')
        .select('sku')
        .eq('company_id', config.company_id)
        .eq('is_active', true)
        .or('image_url.is.null,image_url.eq.')
        .order('created_at', { ascending: true })
        .range(0, batch_size - 1);
      if (error) throw error;
      products = data || [];
    } else {
      // Priority 1: No image AND never synced
      const { data: noImageUnsynced } = await supabase
        .from('products')
        .select('sku')
        .eq('company_id', config.company_id)
        .eq('is_active', true)
        .is('assets_last_sync', null)
        .or('image_url.is.null,image_url.eq.')
        .order('created_at', { ascending: true })
        .limit(batch_size);
      
      products = noImageUnsynced || [];
      
      // Priority 2: fill remaining with any unsynced products
      if (products.length < batch_size) {
        const existingSkus = products.map(p => p.sku);
        const remaining = batch_size - products.length;
        
        let q = supabase
          .from('products')
          .select('sku')
          .eq('company_id', config.company_id)
          .eq('is_active', true)
          .is('assets_last_sync', null)
          .order('created_at', { ascending: true })
          .limit(remaining);
        
        // Exclude already selected SKUs
        if (existingSkus.length > 0) {
          q = q.not('sku', 'in', `(${existingSkus.map(s => `"${s}"`).join(',')})`);
        }
        
        const { data: rest } = await q;
        if (rest?.length) {
          products = [...products, ...rest];
        }
      }
    }


    if (!products || products.length === 0) {
      // All products synced
      await supabase.from('supplier_ftp_config').update({
        last_assets_sync: new Date().toISOString(),
      }).eq('id', config.id);

      logStep('All products already synced, nothing to do');

      return new Response(JSON.stringify({ 
        success: true, 
        message: 'All products already synced',
        total: 0,
        auto_continue: false,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const targetSkus = new Set(products.map(p => p.sku));
    logStep('Target products', { count: targetSkus.size, batch: batch_number });

    // Create sync log
    const { data: syncLog } = await supabase.from('ftp_sync_logs').insert({
      company_id: config.company_id,
      config_id: config.id,
      sync_type: 'images',
      status: 'running',
      started_at: new Date().toISOString(),
    }).select().single();

    const client = new Client();
    client.ftp.verbose = false;

    try {
      await client.access({
        host: config.ftp_host,
        port: config.ftp_port,
        user: config.ftp_user,
        password: ftpPassword || '',
        secure: false,
      });
      logStep('FTP connected');

      // Find AssetLinks file
      const files = await client.list('/link');
      const assetFile = files.find(f => f.name.includes('AssetLinks') && f.name.endsWith('.zip'));
      
      if (!assetFile) {
        throw new Error('AssetLinks file not found on FTP');
      }
      
      logStep('Found asset file', { name: assetFile.name });

      // Download ZIP
      const tempZip = `/tmp/assets_${Date.now()}.zip`;
      await client.downloadTo(tempZip, `/link/${assetFile.name}`);
      client.close();
      logStep('Downloaded ZIP');

      // Extract CSV to temp file
      const zipData = await Deno.readFile(tempZip);
      await Deno.remove(tempZip);

      const { ZipReader, BlobReader } = await import("https://deno.land/x/zipjs@v2.7.45/index.js");
      const { TextLineStream } = await import("https://deno.land/std@0.224.0/streams/text_line_stream.ts");

      const blob = new Blob([zipData]);
      const reader = new ZipReader(new BlobReader(blob));
      const entries = await reader.getEntries();

      let csvEntry = null;
      for (const entry of entries) {
        if (entry.filename.toLowerCase().endsWith('.csv')) {
          csvEntry = entry;
          break;
        }
      }

      if (!csvEntry || !csvEntry.getData) {
        await reader.close();
        throw new Error('No CSV found in ZIP');
      }

      const tempCsv = `/tmp/assets_${Date.now()}.csv`;
      const csvFile = await Deno.open(tempCsv, { create: true, write: true, truncate: true });
      try {
        const bridge = new TransformStream<Uint8Array, Uint8Array>();
        const piping = bridge.readable.pipeTo(csvFile.writable);
        await csvEntry.getData({ writable: bridge.writable });
        try {
          const writer = bridge.writable.getWriter();
          await writer.close();
        } catch (_) {}
        await piping;
      } finally {
        try { csvFile.close(); } catch (_) {}
        await reader.close();
      }

      logStep('CSV extracted to file', { path: tempCsv });

      // Accumulate assets per SKU
      const assetsBySku = new Map<string, {
        image_url: string | null;
        image_urls: string[];
        datasheet_url: string | null;
        safety_datasheet_url: string | null;
        manual_url: string | null;
        video_url: string | null;
        brand_logo_url: string | null;
      }>();

      const imageTypes = ['EBD', 'SAB', 'DET', 'AAB', 'PAB', 'DIS'];
      let headers: string[] = [];
      let headersParsed = false;
      let skuIdx = -1;
      let rowsProcessed = 0;
      let linesScanned = 0;

      const fileForRead = await Deno.open(tempCsv, { read: true });
      try {
        const decoded = fileForRead.readable
          .pipeThrough(new TextDecoderStream('iso-8859-1'))
          .pipeThrough(new TextLineStream());

        for await (const line of decoded) {
          linesScanned++;
          
          const trimmed = line.trim();
          if (!trimmed) continue;

          if (!headersParsed) {
            headers = parseCSVLine(trimmed, ';');
            headersParsed = true;
            skuIdx = headers.indexOf('ItemId');
            continue;
          }

          // Fast-path: extract SKU without full CSV parse
          let sku = '';
          if (skuIdx === 0) {
            const firstSep = trimmed.indexOf(';');
            sku = (firstSep >= 0 ? trimmed.slice(0, firstSep) : trimmed).replace(/^"|"$/g, '').trim();
          } else {
            const valuesForSku = parseCSVLine(trimmed, ';');
            sku = skuIdx >= 0 ? (valuesForSku[skuIdx] || '') : '';
          }

          if (!sku || !targetSkus.has(sku)) continue;

          const values = parseCSVLine(trimmed, ';');
          if (values.length < 3) continue;

          rowsProcessed++;

          const row: Record<string, string> = {};
          headers.forEach((h, i) => { row[h] = values[i] || ''; });

          if (!assetsBySku.has(sku)) {
            assetsBySku.set(sku, {
              image_url: null,
              image_urls: [],
              datasheet_url: null,
              safety_datasheet_url: null,
              manual_url: null,
              video_url: null,
              brand_logo_url: null,
            });
          }

          const assets = assetsBySku.get(sku)!;
          const assetType = row['Asset type'] || '';

          if (imageTypes.includes(assetType)) {
            const url = getBestImageUrl(row);
            if (url && !assets.image_urls.includes(url)) {
              assets.image_urls.push(url);
              if (assetType === 'EBD' && !assets.image_url) {
                assets.image_url = url;
              }
            }
          }

          const documentUrl = row['Asset DOCUMENT'] || row['Asset Document'] || '';
          
          if (assetType === 'PDB' && documentUrl) {
            assets.datasheet_url = documentUrl;
          }
          if (assetType === 'SDB' && documentUrl) {
            assets.safety_datasheet_url = documentUrl;
          }
          if (assetType === 'BED' && documentUrl) {
            assets.manual_url = documentUrl;
          }
          if (assetType === 'MLO') {
            const url = getBestImageUrl(row);
            if (url) assets.brand_logo_url = url;
          }
          if (row.AssetVideo) {
            assets.video_url = row.AssetVideo;
          }
        }
      } finally {
        try { fileForRead.close(); } catch (_) {}
        try { await Deno.remove(tempCsv); } catch (_) {}
      }
      
      logStep('CSV parsed', { linesScanned, rowsProcessed, matchedSkus: assetsBySku.size });

      // Update products
      let updated = 0;
      let errors = 0;
      const skuList = Array.from(assetsBySku.keys());

      for (let i = 0; i < skuList.length; i += 50) {
        const batch = skuList.slice(i, i + 50);
        
        for (const sku of batch) {
          const assets = assetsBySku.get(sku)!;
          
          if (!assets.image_url && assets.image_urls.length > 0) {
            assets.image_url = assets.image_urls[0];
          }

          const { error } = await supabase
            .from('products')
            .update({
              image_url: assets.image_url,
              image_urls: assets.image_urls.length > 0 ? assets.image_urls : null,
              datasheet_url: assets.datasheet_url,
              safety_datasheet_url: assets.safety_datasheet_url,
              manual_url: assets.manual_url,
              video_url: assets.video_url,
              brand_logo_url: assets.brand_logo_url,
              assets_last_sync: new Date().toISOString(),
            })
            .eq('company_id', config.company_id)
            .eq('sku', sku);

          if (error) errors++;
          else updated++;
        }
      }

      // Mark remaining products as synced ONLY if they already have an image
      // Products without images and without assets in CSV should NOT be marked,
      // so they get retried in the next sync (supplier might add assets later)
      const syncedSkus = new Set(skuList);
      const missingSkus = products.filter(p => !syncedSkus.has(p.sku)).map(p => p.sku);
      
      if (missingSkus.length > 0) {
        for (let i = 0; i < missingSkus.length; i += 100) {
          const batch = missingSkus.slice(i, i + 100);
          // Only mark as synced products that already have an image
          await supabase
            .from('products')
            .update({ assets_last_sync: new Date().toISOString() })
            .eq('company_id', config.company_id)
            .in('sku', batch)
            .not('image_url', 'is', null)
            .neq('image_url', '');
        }
      }

      // Update sync log
      await supabase.from('ftp_sync_logs').update({
        status: 'success',
        completed_at: new Date().toISOString(),
        total_records: assetsBySku.size,
        updated,
        errors,
      }).eq('id', syncLog.id);

      // Check if more products remain
      const hasMore = products.length === batch_size;

      if (!hasMore) {
        logStep('All batches complete');
        await supabase.from('supplier_ftp_config').update({
          last_assets_sync: new Date().toISOString(),
        }).eq('id', config.id);
      }

      logStep('Batch completed', { updated, errors, hasMore, batch: batch_number });

      // Auto-continue: invoke next batch automatically
      if (hasMore && auto_continue) {
        logStep('Auto-continuing to next batch', { next_batch: batch_number + 1 });
        
        const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || 
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';
        
        // Fire-and-forget: invoke self for next batch
        fetch(`${supabaseUrl}/functions/v1/ftp-sync-assets`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${anonKey}`,
          },
          body: JSON.stringify({
            company_id: config.company_id,
            batch_number: batch_number + 1,
            batch_size,
            only_missing_images,
            auto_continue: true,
          }),
        }).catch(err => logStep('Auto-continue invoke error', { error: String(err) }));
      }

      return new Response(JSON.stringify({
        success: true,
        batch: batch_number,
        processed: assetsBySku.size,
        updated,
        errors,
        has_more: hasMore,
        auto_continuing: hasMore && auto_continue,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (err) {
      try { client.close(); } catch (_) {}
      
      await supabase.from('ftp_sync_logs').update({
        status: 'error',
        completed_at: new Date().toISOString(),
        error_details: [{ message: String(err) }],
      }).eq('id', syncLog?.id);
      
      throw err;
    }

  } catch (error) {
    logStep('Error', { error: String(error) });
    return new Response(JSON.stringify({ 
      success: false, 
      error: String(error) 
    }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    });
  }
});