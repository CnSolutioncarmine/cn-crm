import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Client } from "npm:basic-ftp@5.0.5";
import { ZipReader, BlobReader, TextWriter, BlobWriter } from "https://deno.land/x/zipjs@v2.7.45/index.js";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const logStep = (step: string, details?: unknown) => {
  console.log(`[IMAGE-SYNC] ${step}${details ? ` - ${JSON.stringify(details)}` : ''}`);
};

const SYNC_STATE_KEY = 'ftp_image_sync_offset';
const RPC_BATCH_SIZE = 200;
const SKU_QUERY_CHUNK = 80;

function parseCSVLine(line: string, delimiter: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      values.push(current.trim().replace(/^"|"$/g, ''));
      current = '';
    } else current += char;
  }
  values.push(current.trim().replace(/^"|"$/g, ''));
  return values;
}

function extractAttributes(headers: string[], values: string[]): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (let i = 1; i <= 50; i++) {
    const nameIdx = headers.findIndex(h => h === `Attribute name (italian) ${i}`);
    const valueIdx = headers.findIndex(h => h === `Attribute value (italian) ${i}`);
    const unitIdx = headers.findIndex(h => h.toLowerCase() === `unit ${i}` || h === `Unit ${i}`);
    if (nameIdx >= 0 && valueIdx >= 0 && values[nameIdx] && values[valueIdx]) {
      const attrName = values[nameIdx].trim();
      let attrValue = values[valueIdx].trim();
      if (unitIdx >= 0 && values[unitIdx]) attrValue += ` ${values[unitIdx].trim()}`;
      if (attrName && attrValue) attributes[attrName] = attrValue;
    }
  }
  return attributes;
}

function normalizeAttributeKey(key: string): string {
  const k = key.toLowerCase();
  if (k.includes('colore') || k.includes('color')) return 'colore';
  if (k.includes('formato') || k.includes('format')) return 'formato';
  if (k.includes('grammatura') || k.includes('gsm')) return 'grammatura';
  if (k.includes('materiale') || k.includes('material')) return 'materiale';
  if (k.includes('punta') || k.includes('tip')) return 'punta';
  if (k.includes('capacit') || k.includes('capacity')) return 'capacita';
  if (k.includes('fogli') || k.includes('sheet')) return 'fogli';
  if (k.includes('dimens') || k.includes('size')) return 'dimensione';
  return key;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const ftpClient = new Client();
  ftpClient.ftp.verbose = false;
  let ftpConnected = false;

  try {
    const ftpPassword = Deno.env.get('PBS_FTP_PASSWORD');
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const { batch_size = 500, company_id = null } = body;
    
    let offset = body.offset ?? 0;
    if (body.offset === undefined) {
      const { data: stateData } = await supabase
        .from('app_settings').select('value').eq('key', SYNC_STATE_KEY).maybeSingle();
      if (stateData?.value) offset = parseInt(stateData.value) || 0;
    }

    logStep('Starting sync', { batch_size, offset });

    let query = supabase.from('supplier_ftp_config').select('*').eq('is_active', true);
    if (company_id) query = query.eq('company_id', company_id);
    const { data: configs } = await query;
    if (!configs?.length) {
      return new Response(JSON.stringify({ error: 'No FTP config found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const config = configs[0];

    await ftpClient.access({
      host: config.ftp_host, port: config.ftp_port,
      user: config.ftp_user, password: ftpPassword || '', secure: false,
    });
    ftpConnected = true;

    const tempFile = `/tmp/itembase_${Date.now()}.zip`;
    await ftpClient.downloadTo(tempFile, '/link/DBWEB_ITAPROD10004667_ItemBase.csv.zip');
    logStep('Downloaded ZIP');
    try { ftpClient.close(); } catch (_) {}
    ftpConnected = false;

    // Extract CSV - read zip, create blob, free zip bytes, then extract
    let zipBytes: Uint8Array | null = await Deno.readFile(tempFile);
    try { await Deno.remove(tempFile); } catch (_) {}
    const blob = new Blob([zipBytes]);
    zipBytes = null; // free zip memory

    const reader = new ZipReader(new BlobReader(blob));
    const entries = await reader.getEntries();
    let csvContent = '';
    for (const entry of entries) {
      if (entry.filename.toLowerCase().endsWith('.csv') && entry.getData) {
        const blobWriter = new BlobWriter();
        await entry.getData(blobWriter);
        const csvBlob = await blobWriter.getData();
        const buffer = await csvBlob.arrayBuffer();
        csvContent = new TextDecoder('iso-8859-1').decode(buffer);
        break;
      }
    }
    await reader.close();
    logStep('Extracted CSV', { size: csvContent.length });

    // Parse only needed lines
    const allLines = csvContent.split('\n');
    const totalLines = allLines.length;
    const headerLine = allLines[0];
    const startLine = offset + 1;
    const endLine = Math.min(startLine + batch_size, totalLines);
    const batchLines = allLines.slice(startLine, endLine);
    csvContent = ''; // free
    allLines.length = 0; // free

    const headers = parseCSVLine(headerLine, ';');
    const skuIdx = headers.findIndex(h => h === 'AX item number');
    const imgIdx = headers.findIndex(h => h === 'URL image EBD' || h === 'URL image ebd');
    const descIdx = headers.findIndex(h => h === 'Detailed description from PIM (italian)');
    const shortDescIdx = headers.findIndex(h => h.includes('Short description from pim'));
    const keywordIdx = headers.findIndex(h => h === 'Keyword (Grundtext) value');
    const variantIdx = headers.findIndex(h => h.includes('PBS Attributo Variante'));
    const contentIdx = headers.findIndex(h => h.includes('PBS-Contenuto'));
    const oemIdx = headers.findIndex(h => h.includes('PBS-Numero di OEM'));

    if (skuIdx === -1) {
      return new Response(JSON.stringify({ error: 'SKU column not found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Step 1: Parse batch lines
    const skuDataMap = new Map<string, {
      imageUrl: string; description: string; shortDesc: string;
      attributes: Record<string, string>; keyword: string;
      variant: string; content: string; oem: string;
    }>();

    for (const rawLine of batchLines) {
      const line = rawLine?.trim();
      if (!line) continue;
      try {
        const values = parseCSVLine(line, ';');
        const sku = values[skuIdx]?.trim();
        if (!sku) continue;
        const attributes = extractAttributes(headers, values);
        const imageUrl = imgIdx >= 0 ? (values[imgIdx] || '') : '';
        const description = descIdx >= 0 ? (values[descIdx] || '') : '';
        const shortDesc = shortDescIdx >= 0 ? (values[shortDescIdx] || '') : '';
        const keyword = keywordIdx >= 0 ? (values[keywordIdx] || '') : '';
        const variant = variantIdx >= 0 ? (values[variantIdx] || '') : '';
        const contentVal = contentIdx >= 0 ? (values[contentIdx] || '') : '';
        const oem = oemIdx >= 0 ? (values[oemIdx] || '') : '';
        const existing = skuDataMap.get(sku);
        if (existing) {
          Object.assign(existing.attributes, attributes);
          if (imageUrl) existing.imageUrl = imageUrl;
          if (description) existing.description = description;
          if (shortDesc) existing.shortDesc = shortDesc;
        } else {
          skuDataMap.set(sku, { imageUrl, description, shortDesc, attributes, keyword, variant, content: contentVal, oem });
        }
      } catch { /* skip */ }
    }

    const allSkus = Array.from(skuDataMap.keys());
    logStep('Parsed', { uniqueSkus: allSkus.length });

    // Step 2: Pre-load existing specs
    const existingSpecsMap = new Map<string, Record<string, unknown>>();
    for (let c = 0; c < allSkus.length; c += SKU_QUERY_CHUNK) {
      const chunk = allSkus.slice(c, c + SKU_QUERY_CHUNK);
      const { data: products } = await supabase
        .from('products').select('sku, technical_specs')
        .eq('company_id', config.company_id).in('sku', chunk);
      if (products) {
        for (const p of products) {
          let specs: Record<string, unknown> = {};
          try {
            if (p.technical_specs) {
              specs = typeof p.technical_specs === 'string' ? JSON.parse(p.technical_specs) : p.technical_specs as Record<string, unknown>;
            }
          } catch { specs = {}; }
          existingSpecsMap.set(p.sku, specs);
        }
      }
    }
    logStep('Loaded specs', { count: existingSpecsMap.size });

    // Step 3: Build payloads
    const updatePayloads: Array<{ sku: string; technical_specs: string; image_url: string; detailed_description: string; short_description: string }> = [];
    for (const [sku, data] of skuDataMap.entries()) {
      const existingSpecs = existingSpecsMap.get(sku);
      if (existingSpecs === undefined) continue;
      const normalizedAttrs: Record<string, string> = {};
      for (const [key, value] of Object.entries(data.attributes)) normalizedAttrs[normalizeAttributeKey(key)] = value;
      const mergedSpecs = {
        ...existingSpecs, attributes: data.attributes, filters: normalizedAttrs,
        short_description: data.shortDesc || existingSpecs.short_description,
        keyword: data.keyword || existingSpecs.keyword,
        variant: data.variant || existingSpecs.variant,
        content_info: data.content || existingSpecs.content_info,
        oem_number: data.oem || existingSpecs.oem_number,
      };
      updatePayloads.push({
        sku, technical_specs: JSON.stringify(mergedSpecs),
        image_url: data.imageUrl || '', detailed_description: data.description || '', short_description: data.shortDesc || '',
      });
    }

    // Step 4: RPC batch updates
    let totalUpdated = 0, errors = 0;
    for (let b = 0; b < updatePayloads.length; b += RPC_BATCH_SIZE) {
      const subBatch = updatePayloads.slice(b, b + RPC_BATCH_SIZE);
      try {
        const { data: updatedCount, error } = await supabase.rpc('bulk_update_product_attributes', {
          p_company_id: config.company_id, p_updates: subBatch,
        });
        if (error) { errors += subBatch.length; logStep('RPC error', error.message); }
        else totalUpdated += (updatedCount || 0);
      } catch (e) { errors += subBatch.length; }
    }

    const hasMore = endLine < totalLines;
    const nextOffset = hasMore ? offset + batch_size : null;
    logStep('Done', { totalUpdated, errors, hasMore, nextOffset });

    if (hasMore) {
      await supabase.from('app_settings').upsert({ key: SYNC_STATE_KEY, value: String(nextOffset), description: 'FTP image sync offset' }, { onConflict: 'key' });
    } else {
      await supabase.from('app_settings').upsert({ key: SYNC_STATE_KEY, value: '0', description: 'FTP image sync offset' }, { onConflict: 'key' });
      try { await supabase.rpc('disable_batch_cron'); } catch (_) {}
    }

    // Auto-continuation: fire-and-forget next batch
    if (hasMore && body.auto_continue) {
      const selfUrl = `${supabaseUrl}/functions/v1/ftp-sync-images`;
      fetch(selfUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${supabaseKey}` },
        body: JSON.stringify({ batch_size, auto_continue: true, company_id: config.company_id }),
      }).catch(() => {});
      logStep('Auto-continue triggered', { nextOffset });
    }

    return new Response(JSON.stringify({
      success: true,
      stats: { updated: totalUpdated, errors, processed: batchLines.length, uniqueSkus: allSkus.length },
      hasMore, nextOffset, totalLines: totalLines - 1,
      message: hasMore 
        ? `Aggiornati ${totalUpdated} prodotti. Prossimo batch: offset ${nextOffset}`
        : `✅ Sync completato! ${totalUpdated} prodotti aggiornati`,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    if (ftpConnected) try { ftpClient.close(); } catch (_) {}
    const msg = error instanceof Error ? error.message : 'Unknown error';
    logStep('Error', { error: msg });
    return new Response(JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
