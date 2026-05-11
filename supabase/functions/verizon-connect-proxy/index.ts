import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Token cache
let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function fetchWithRetry(url: string, options: RequestInit, retries = 3): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      const isLast = i === retries - 1;
      if (isLast) throw err;
      const delay = Math.min(1000 * Math.pow(2, i), 5000);
      console.warn(`Fetch attempt ${i + 1} failed for ${url}, retrying in ${delay}ms...`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error('Unreachable');
}

async function getToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const username = Deno.env.get('VERIZON_USERNAME')!;
  const password = Deno.env.get('VERIZON_PASSWORD')!;
  const credentials = btoa(`${username}:${password}`);

  const res = await fetchWithRetry('https://fim.api.eu.fleetmatics.com/token', {
    method: 'GET',
    headers: {
      'Authorization': `Basic ${credentials}`,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Token request failed: ${res.status} ${body}`);
  }

  const token = await res.text();
  cachedToken = token.replace(/"/g, '').trim();
  tokenExpiresAt = Date.now() + 15 * 60 * 1000;
  return cachedToken;
}

function getAuthHeader(token: string): string {
  const appId = Deno.env.get('VERIZON_APP_ID')!;
  return `Atmosphere atmosphere_app_id=${appId}, Bearer ${token}`;
}

const BASE_URL = 'https://fim.api.eu.fleetmatics.com/rad/v1';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, vehicleNumber, vehicleNumbers } = await req.json();
    const token = await getToken();
    const authHeader = getAuthHeader(token);

    let data: unknown;

    switch (action) {
      case 'test-token': {
        data = { tokenLength: token.length, ok: true };
        break;
      }

      case 'get-vehicle-location': {
        if (!vehicleNumber) throw new Error('vehicleNumber required');
        const res = await fetchWithRetry(`${BASE_URL}/vehicles/${encodeURIComponent(vehicleNumber)}/location`, {
          headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
        });
        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`Location API error: ${res.status} ${errBody}`);
        }
        data = await res.json();
        break;
      }

      case 'get-vehicle-status': {
        if (!vehicleNumber) throw new Error('vehicleNumber required');
        const res = await fetchWithRetry(`${BASE_URL}/vehicles/${encodeURIComponent(vehicleNumber)}/status`, {
          headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
        });
        if (!res.ok) {
          const errBody = await res.text();
          throw new Error(`Status API error: ${res.status} ${errBody}`);
        }
        data = await res.json();
        break;
      }

      case 'get-multiple-locations': {
        if (!vehicleNumbers || !Array.isArray(vehicleNumbers) || vehicleNumbers.length === 0) {
          throw new Error('vehicleNumbers array required');
        }

        const results = await Promise.allSettled(
          vehicleNumbers.map(async (vn: string) => {
            const res = await fetchWithRetry(`${BASE_URL}/vehicles/${encodeURIComponent(vn)}/location`, {
              headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
            });
            if (!res.ok) {
              const errBody = await res.text();
              console.warn(`Failed to get location for ${vn}: ${res.status} ${errBody}`);
              return null;
            }
            const locData = await res.json();
            // Forward ALL raw fields from API
            return { ...locData, VehicleNumber: vn };
          })
        );

        data = results
          .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && r.value !== null)
          .map(r => r.value);
        break;
      }

      case 'get-multiple-statuses': {
        if (!vehicleNumbers || !Array.isArray(vehicleNumbers) || vehicleNumbers.length === 0) {
          throw new Error('vehicleNumbers array required');
        }

        const statusResults = await Promise.allSettled(
          vehicleNumbers.map(async (vn: string) => {
            const res = await fetchWithRetry(`${BASE_URL}/vehicles/${encodeURIComponent(vn)}/status`, {
              headers: { 'Authorization': authHeader, 'Accept': 'application/json' },
            });
            if (!res.ok) {
              const errBody = await res.text();
              console.warn(`Failed to get status for ${vn}: ${res.status} ${errBody}`);
              return null;
            }
            const statusData = await res.json();
            return { ...statusData, VehicleNumber: vn };
          })
        );

        data = statusResults
          .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && r.value !== null)
          .map(r => r.value);
        break;
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify({ success: true, data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Verizon Connect proxy error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
