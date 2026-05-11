// Edge function chiamata DALL'agent (firmata HMAC) per:
//  - get: ottenere credenziali admin per un device (decifra password)
//  - request: creare una richiesta on-demand quando le credenziali default falliscono
//
// Cifratura: AES-256-GCM, chiave derivata da SHA-256(SUPABASE_SERVICE_ROLE_KEY)
// (stessa logica di printer-credentials-vault).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-agent-signature, x-agent-timestamp',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function getKey(): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(SERVICE_ROLE);
  const hash = await crypto.subtle.digest('SHA-256', enc);
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function hexToBytes(input: unknown): Uint8Array {
  // Postgres bytea può arrivare come "\x..." string o come array Uint8 normalizzato
  if (input instanceof Uint8Array) return input;
  if (typeof input === 'string') {
    const s = input.startsWith('\\x') ? input.slice(2) : input;
    const out = new Uint8Array(s.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.substr(i * 2, 2), 16);
    return out;
  }
  throw new Error('Invalid bytea input');
}

async function decrypt(ctInput: unknown, ivInput: unknown): Promise<string> {
  const key = await getKey();
  const iv = hexToBytes(ivInput);
  const ct = hexToBytes(ctInput);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(plain);
}

async function verifyAgentSignature(req: Request, payload: string, hmacSecret: string): Promise<boolean> {
  const signature = req.headers.get('X-Agent-Signature');
  const timestamp = req.headers.get('X-Agent-Timestamp');
  if (!signature || !timestamp) return false;
  const ts = parseInt(timestamp);
  if (isNaN(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) return false;
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(hmacSecret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${payload}:${timestamp}`));
  const expected = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const bodyStr = await req.text();
    const body = JSON.parse(bodyStr);
    const { agent_id, action } = body;
    if (!agent_id || !action) {
      return new Response(JSON.stringify({ error: 'Missing agent_id/action' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: agent } = await admin
      .from('agent_instances')
      .select('id, company_id, hmac_secret')
      .eq('id', agent_id)
      .maybeSingle();
    if (!agent) {
      return new Response(JSON.stringify({ error: 'Unknown agent' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (agent.hmac_secret) {
      const ok = await verifyAgentSignature(req, bodyStr, agent.hmac_secret);
      if (!ok) {
        return new Response(JSON.stringify({ error: 'Invalid signature' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    if (action === 'get') {
      const { serial_number, ip_address } = body;
      if (!serial_number && !ip_address) {
        return new Response(JSON.stringify({ error: 'Missing serial/ip' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // Cerca prima per serial, poi per IP
      let row: { id: string; username: string; password_ciphertext: unknown; iv: unknown } | null = null;
      if (serial_number) {
        const { data } = await admin
          .from('printer_admin_credentials')
          .select('id, username, password_ciphertext, iv')
          .eq('company_id', agent.company_id)
          .eq('serial_number', serial_number)
          .maybeSingle();
        if (data) row = data as typeof row;
      }
      if (!row && ip_address) {
        const { data } = await admin
          .from('printer_admin_credentials')
          .select('id, username, password_ciphertext, iv')
          .eq('company_id', agent.company_id)
          .eq('ip_address', ip_address)
          .is('serial_number', null)
          .maybeSingle();
        if (data) row = data as typeof row;
      }
      if (!row) {
        return new Response(JSON.stringify({ found: false }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const password = await decrypt(row.password_ciphertext, row.iv);
      // touch last_used_at
      await admin
        .from('printer_admin_credentials')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', row.id);
      return new Response(JSON.stringify({
        found: true, username: row.username, password, credential_id: row.id,
      }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'mark_login_result') {
      const { credential_id, success } = body;
      if (!credential_id) return new Response(JSON.stringify({ ok: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
      await admin
        .from('printer_admin_credentials')
        .update({ last_login_success: !!success })
        .eq('id', credential_id)
        .eq('company_id', agent.company_id);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'request') {
      const {
        serial_number, ip_address, brand, model, endpoint_path, reason,
        attempted_default_users,
      } = body;
      if (!ip_address) {
        return new Response(JSON.stringify({ error: 'Missing ip_address' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // Se esiste già una pending per stesso device, non duplicare
      const { data: existing } = await admin
        .from('printer_credential_requests')
        .select('id')
        .eq('company_id', agent.company_id)
        .eq('ip_address', ip_address)
        .eq('status', 'pending')
        .maybeSingle();
      if (existing) {
        return new Response(JSON.stringify({ ok: true, request_id: existing.id, deduped: true }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: ins } = await admin
        .from('printer_credential_requests')
        .insert({
          company_id: agent.company_id,
          agent_instance_id: agent.id,
          serial_number: serial_number || null,
          ip_address,
          brand: brand || null,
          model: model || null,
          endpoint_path: endpoint_path || null,
          reason: reason || null,
          attempted_default_users: attempted_default_users || [],
        })
        .select('id')
        .single();
      return new Response(JSON.stringify({ ok: true, request_id: ins?.id }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unknown';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
