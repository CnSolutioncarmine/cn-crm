// Edge function: vault per credenziali admin stampanti.
// Operazioni:
//   - upsert: cifra password e salva credenziali per device (richiede auth utente)
//   - delete: elimina credenziali (richiede auth utente)
//   - lookup: usato da edge function "printer-credentials-fetch" / agent (NON esposto qui)
//
// Cifratura: AES-256-GCM, chiave derivata da SHA-256(SUPABASE_SERVICE_ROLE_KEY).
// Il DB memorizza solo ciphertext + iv. La password in chiaro non viene mai persistita.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

async function getKey(): Promise<CryptoKey> {
  const enc = new TextEncoder().encode(SERVICE_ROLE);
  const hash = await crypto.subtle.digest('SHA-256', enc);
  return crypto.subtle.importKey('raw', hash, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encrypt(plain: string): Promise<{ ct: Uint8Array; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getKey();
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)),
  );
  return { ct, iv };
}

function bytesToHex(bytes: Uint8Array): string {
  return '\\x' + Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing auth' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Client legato all'utente: rispetta RLS per identificare company / ruoli
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Service client per scrittura BYTEA (più semplice da postgres-js)
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const body = await req.json();
    const action = body.action as string;

    if (action === 'upsert') {
      const {
        company_id, serial_number, ip_address, brand, model,
        username, password, notes, request_id,
      } = body;

      if (!company_id || !username || !password || (!serial_number && !ip_address)) {
        return new Response(JSON.stringify({ error: 'Missing required fields' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Verifica che l'utente appartenga alla company
      const { data: emp } = await userClient
        .from('employees')
        .select('company_id')
        .eq('user_id', userData.user.id)
        .maybeSingle();
      if (!emp || emp.company_id !== company_id) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { ct, iv } = await encrypt(password);

      // Upsert su (company_id, serial_number) o (company_id, ip_address)
      let existingId: string | null = null;
      const lookup = admin.from('printer_admin_credentials').select('id').eq('company_id', company_id);
      if (serial_number) lookup.eq('serial_number', serial_number);
      else lookup.eq('ip_address', ip_address).is('serial_number', null);
      const { data: existing } = await lookup.maybeSingle();
      if (existing) existingId = existing.id;

      const payload: Record<string, unknown> = {
        company_id,
        serial_number: serial_number || null,
        ip_address: ip_address || null,
        brand: brand || null,
        model: model || null,
        username,
        password_ciphertext: bytesToHex(ct),
        iv: bytesToHex(iv),
        notes: notes || null,
        created_by: userData.user.id,
      };

      let credId = existingId;
      if (existingId) {
        await admin.from('printer_admin_credentials').update(payload).eq('id', existingId);
      } else {
        const { data: ins } = await admin.from('printer_admin_credentials').insert(payload).select('id').single();
        credId = ins?.id ?? null;
      }

      // Se proviene da una richiesta on-demand, marcala come "provided"
      if (request_id && credId) {
        await admin.from('printer_credential_requests').update({
          status: 'provided',
          resolved_at: new Date().toISOString(),
          resolved_by: userData.user.id,
          credential_id: credId,
        }).eq('id', request_id).eq('company_id', company_id);
      }

      return new Response(JSON.stringify({ success: true, id: credId }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete') {
      const { id, company_id } = body;
      if (!id || !company_id) {
        return new Response(JSON.stringify({ error: 'Missing id/company_id' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // RLS è già attiva sul client utente: usalo per il delete
      const { error } = await userClient
        .from('printer_admin_credentials')
        .delete()
        .eq('id', id)
        .eq('company_id', company_id);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'ignore_request') {
      const { request_id, company_id } = body;
      const { error } = await userClient
        .from('printer_credential_requests')
        .update({ status: 'ignored', resolved_at: new Date().toISOString(), resolved_by: userData.user.id })
        .eq('id', request_id)
        .eq('company_id', company_id);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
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
