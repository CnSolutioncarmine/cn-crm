import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const NEBULA_BASE = "https://api.nebula.zyxel.com";

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth check
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(authHeader.replace('Bearer ', ''));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const ZYXEL_API_KEY = Deno.env.get('ZYXEL_NEBULA_API_KEY');
    if (!ZYXEL_API_KEY) {
      return new Response(JSON.stringify({ error: 'ZYXEL_NEBULA_API_KEY not configured' }), { status: 500, headers: corsHeaders });
    }

    const body = await req.json();
    const { endpoint, method = 'GET', payload, queryParams } = body;

    if (!endpoint) {
      return new Response(JSON.stringify({ error: 'Missing endpoint parameter' }), { status: 400, headers: corsHeaders });
    }

    // Build URL
    let url = `${NEBULA_BASE}${endpoint}`;
    if (queryParams) {
      const params = new URLSearchParams(queryParams);
      url += `?${params.toString()}`;
    }

    const fetchOptions: RequestInit = {
      method: method.toUpperCase(),
      headers: {
        'X-ZyxelNebula-API-Key': ZYXEL_API_KEY,
        'Content-Type': 'application/json',
      },
    };

    if (payload && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
      fetchOptions.body = JSON.stringify(payload);
    }

    console.log(`Nebula API: ${method} ${url}`);
    const response = await fetch(url, fetchOptions);
    const data = await response.json();

    if (!response.ok) {
      console.error(`Nebula API error [${response.status}]:`, JSON.stringify(data));
      return new Response(JSON.stringify({ error: 'Nebula API error', status: response.status, details: data }), {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Nebula proxy error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
