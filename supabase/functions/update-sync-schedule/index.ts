import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { stock_sync_minutes = 30 } = await req.json();

    // Build cron expressions
    // Products sync: every Sunday at 5:00 AM (weekly catalog check for new/obsolete products)
    const productsCron = `0 5 * * 0`;
    const stockCron = `*/${stock_sync_minutes} * * * *`;

    console.log('Updating cron schedules:', { productsCron, stockCron });

    // Unschedule existing jobs
    try {
      await supabase.rpc('cron_unschedule', { job_name: 'ftp-sync-products-daily' });
    } catch (e) { console.log('Products job not found, will create new'); }
    
    try {
      await supabase.rpc('cron_unschedule', { job_name: 'ftp-sync-stock-30min' });
    } catch (e) { console.log('Stock job not found, will create new'); }

    // Use raw SQL via the database to update cron jobs
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';
    
    // Schedule products sync
    const { error: error1 } = await supabase.rpc('schedule_sync_job', {
      job_name: 'ftp-sync-products-daily',
      cron_schedule: productsCron,
      sync_type: 'products'
    });
    
    if (error1) {
      console.log('Error scheduling products job via RPC, trying direct:', error1);
    }

    // Schedule stock sync  
    const { error: error2 } = await supabase.rpc('schedule_sync_job', {
      job_name: 'ftp-sync-stock-30min', 
      cron_schedule: stockCron,
      sync_type: 'stock'
    });

    if (error2) {
      console.log('Error scheduling stock job via RPC:', error2);
    }

    return new Response(JSON.stringify({
      success: true,
      message: 'Schedulazioni aggiornate',
      schedules: {
        products: productsCron,
        stock: stockCron
      }
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Error:', error);
    return new Response(JSON.stringify({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
