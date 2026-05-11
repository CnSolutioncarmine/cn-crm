import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Client } from "npm:basic-ftp@5.0.5";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const client = new Client();
  client.ftp.verbose = false;

  try {
    const ftpPassword = Deno.env.get('PBS_FTP_PASSWORD');
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const { skus } = body; // Array di SKU da cercare

    if (!skus || !Array.isArray(skus)) {
      return new Response(JSON.stringify({ error: 'Provide skus array' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Get FTP config
    const { data: config } = await supabase.from('supplier_ftp_config').select('*').eq('is_active', true).limit(1).single();
    if (!config) {
      return new Response(JSON.stringify({ error: 'No FTP config' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    await client.access({
      host: config.ftp_host,
      port: config.ftp_port,
      user: config.ftp_user,
      password: ftpPassword || '',
      secure: false,
    });

    // Download stock file
    const tempFile = `/tmp/stock_check_${Date.now()}.csv`;
    await client.downloadTo(tempFile, '/link/DsktStockfile_sep.csv');
    const content = await Deno.readTextFile(tempFile);
    await Deno.remove(tempFile);
    client.close();

    // Parse and search
    const lines = content.split('\n');
    const skuSet = new Set(skus.map(s => s.toString()));
    const found: Record<string, { row: number; quantity: string; profile: string }> = {};
    const notFound: string[] = [...skus];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      
      // Parse CSV: "Code";"Quantity";...
      const match = line.match(/^"([^"]+)";"([^"]*)";"([^"]*)";"([^"]*)";"([^"]*)";"([^"]*)";"([^"]*)"/);
      if (match) {
        const code = match[1];
        if (skuSet.has(code)) {
          found[code] = {
            row: i + 1,
            quantity: match[2],
            profile: match[7],
          };
          const idx = notFound.indexOf(code);
          if (idx > -1) notFound.splice(idx, 1);
        }
      }
    }

    return new Response(JSON.stringify({
      success: true,
      total_stock_rows: lines.length - 1,
      searched: skus.length,
      found: Object.keys(found).length,
      not_found: notFound.length,
      results: {
        found,
        not_found: notFound,
      }
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    client.close();
    return new Response(JSON.stringify({ error: String(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
