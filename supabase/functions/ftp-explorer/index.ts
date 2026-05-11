import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Client } from "npm:basic-ftp@5.0.5";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ZipReader, BlobReader, TextWriter } from "https://deno.land/x/zipjs@v2.7.45/index.js";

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
    const { action, path, preview_lines = 10 } = body;

    // Get FTP config
    const { data: config } = await supabase
      .from('supplier_ftp_config')
      .select('ftp_host, ftp_port, ftp_user')
      .eq('is_active', true)
      .limit(1)
      .single();

    if (!config) {
      return new Response(
        JSON.stringify({ error: 'No FTP config found' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    await client.access({
      host: config.ftp_host,
      port: config.ftp_port,
      user: config.ftp_user,
      password: ftpPassword || '',
      secure: false,
    });

    if (action === 'list') {
      // List directory contents
      const targetPath = path || '/';
      await client.cd(targetPath);
      const list = await client.list();
      
      client.close();
      
      return new Response(
        JSON.stringify({
          success: true,
          path: targetPath,
          items: list.map(f => ({
            name: f.name,
            size: f.size,
            type: f.isDirectory ? 'directory' : 'file',
            modified: f.modifiedAt?.toISOString(),
          })),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'preview') {
      // Preview file contents (first N lines)
      const tempFile = `/tmp/preview_${Date.now()}.tmp`;
      await client.downloadTo(tempFile, path);
      
      const content = await Deno.readTextFile(tempFile);
      await Deno.remove(tempFile);
      
      const lines = content.split('\n');
      const previewContent = lines.slice(0, preview_lines).join('\n');
      
      client.close();
      
      return new Response(
        JSON.stringify({
          success: true,
          path,
          total_lines: lines.length,
          preview_lines: Math.min(preview_lines, lines.length),
          content: previewContent,
          headers: lines[0] || '',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'preview_zip') {
      // Preview ZIP file contents (extract CSV and show first N lines)
      const tempFile = `/tmp/preview_${Date.now()}.zip`;
      await client.downloadTo(tempFile, path);
      
      const zipData = await Deno.readFile(tempFile);
      const blob = new Blob([zipData]);
      const reader = new ZipReader(new BlobReader(blob));
      const entries = await reader.getEntries();
      
      let csvContent = '';
      let csvFilename = '';
      
      for (const entry of entries) {
        if (entry.filename.toLowerCase().endsWith('.csv') && entry.getData) {
          csvFilename = entry.filename;
          const textWriter = new TextWriter();
          csvContent = await entry.getData(textWriter);
          break;
        }
      }
      
      await reader.close();
      await Deno.remove(tempFile);
      
      if (!csvContent) {
        client.close();
        return new Response(
          JSON.stringify({ error: 'No CSV file found in ZIP' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const lines = csvContent.split('\n');
      const previewContent = lines.slice(0, preview_lines).join('\n');
      
      client.close();
      
      return new Response(
        JSON.stringify({
          success: true,
          path,
          csv_filename: csvFilename,
          total_lines: lines.length,
          preview_lines: Math.min(preview_lines, lines.length),
          content: previewContent,
          headers: lines[0] || '',
          entries: entries.map(e => e.filename),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    client.close();
    
    return new Response(
      JSON.stringify({ error: 'Invalid action. Use "list", "preview", or "preview_zip"' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    client.close();
    return new Response(
      JSON.stringify({ error: String(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
