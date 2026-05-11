import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Client } from "npm:basic-ftp@5.0.5";
import { ZipReader, BlobReader, TextWriter } from "https://deno.land/x/zipjs@v2.7.45/index.js";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Parse CSV line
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
    const { file = 'itembase', company_id = null, sample_rows = 3 } = body;

    // Get FTP config
    let query = supabase.from('supplier_ftp_config').select('*').eq('is_active', true);
    if (company_id) query = query.eq('company_id', company_id);
    const { data: configs } = await query;

    if (!configs?.length) {
      return new Response(JSON.stringify({ error: 'No FTP config found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const config = configs[0];

    await client.access({
      host: config.ftp_host,
      port: config.ftp_port,
      user: config.ftp_user,
      password: ftpPassword || '',
      secure: false,
    });

    let csvContent = '';
    
    if (file === 'itembase') {
      // Download and extract ItemBase ZIP
      const tempFile = `/tmp/itembase_analyze_${Date.now()}.zip`;
      await client.downloadTo(tempFile, '/link/DBWEB_ITAPROD10004667_ItemBase.csv.zip');

      const zipData = await Deno.readFile(tempFile);
      const blob = new Blob([zipData]);
      const reader = new ZipReader(new BlobReader(blob));
      const entries = await reader.getEntries();

      for (const entry of entries) {
        if (entry.filename.toLowerCase().endsWith('.csv') && entry.getData) {
          const textWriter = new TextWriter();
          csvContent = await entry.getData(textWriter);
          break;
        }
      }
      await reader.close();
      await Deno.remove(tempFile);
    } else if (file === 'custprices') {
      const tempFile = `/tmp/custprices_analyze_${Date.now()}.csv`;
      await client.downloadTo(tempFile, '/link/Custprices-10004667.csv');
      csvContent = await Deno.readTextFile(tempFile);
      await Deno.remove(tempFile);
    }

    client.close();

    // Parse headers and sample rows
    const lines = csvContent.split('\n');
    const headers = parseCSVLine(lines[0], ';');
    
    // Get sample rows with values
    const samples: Record<string, string[]> = {};
    headers.forEach(h => samples[h] = []);
    
    for (let i = 1; i <= Math.min(sample_rows, lines.length - 1); i++) {
      const line = lines[i]?.trim();
      if (!line) continue;
      const values = parseCSVLine(line, ';');
      headers.forEach((h, idx) => {
        if (values[idx] && values[idx].length < 200) {
          samples[h].push(values[idx]);
        }
      });
    }

    // Identify potentially useful attribute columns
    const attributeKeywords = ['colore', 'color', 'formato', 'format', 'size', 'dimensione', 
      'materiale', 'material', 'tipo', 'type', 'punta', 'tip', 'grammatura', 'gsm', 
      'capacità', 'capacity', 'fogli', 'sheets', 'righe', 'quadretti', 'spessore'];
    
    const potentialAttributes = headers.filter(h => 
      attributeKeywords.some(kw => h.toLowerCase().includes(kw))
    );

    return new Response(JSON.stringify({
      file,
      total_columns: headers.length,
      total_rows: lines.length - 1,
      headers,
      samples,
      potential_attribute_columns: potentialAttributes,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    client.close();
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return new Response(JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
