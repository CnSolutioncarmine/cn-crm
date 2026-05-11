import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/**
 * Sprint 1 — Genera coppia chiavi Ed25519 per firma binari agent.
 * - Privata: ritornata UNA SOLA VOLTA al chiamante (admin) per inserirla in Vault come AGENT_SIGNING_PRIVATE_KEY
 * - Pubblica: salvata in agent_public_keys versionata, l'agent la scarica
 *
 * Solo admin (verifica via Authorization header user role).
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  // Verifica chiamante autenticato + admin
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing auth" }, 401);
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: "Invalid token" }, 401);

  const adminClient = createClient(supabaseUrl, serviceKey);
  const { data: roles } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id);
  const isAdmin = (roles || []).some((r: any) => r.role === "admin" || r.role === "responsabile_tecnico");
  if (!isAdmin) return json({ error: "Admin only" }, 403);

  try {
    // Genera coppia Ed25519
    const keypair = await crypto.subtle.generateKey(
      { name: "Ed25519" },
      true,
      ["sign", "verify"]
    ) as CryptoKeyPair;

    const pubRaw = await crypto.subtle.exportKey("raw", keypair.publicKey);
    const privPkcs8 = await crypto.subtle.exportKey("pkcs8", keypair.privateKey);

    const pubB64 = bytesToBase64(new Uint8Array(pubRaw));
    const privB64 = bytesToBase64(new Uint8Array(privPkcs8));

    // Determina prossima versione chiave
    const { data: lastKey } = await adminClient
      .from("agent_public_keys")
      .select("key_version")
      .order("key_version", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextVersion = (lastKey?.key_version || 0) + 1;

    // Disattiva chiavi precedenti
    await adminClient
      .from("agent_public_keys")
      .update({ is_active: false, rotated_at: new Date().toISOString() })
      .eq("is_active", true);

    // Salva nuova pubblica
    const { error: insErr } = await adminClient.from("agent_public_keys").insert({
      key_version: nextVersion,
      public_key_base64: pubB64,
      algorithm: "Ed25519",
      is_active: true,
    });
    if (insErr) throw insErr;

    return json({
      success: true,
      key_version: nextVersion,
      public_key_base64: pubB64,
      // ⚠️ La privata viene mostrata UNA sola volta al chiamante.
      // Va salvata immediatamente come secret AGENT_SIGNING_PRIVATE_KEY (PKCS8 base64).
      private_key_pkcs8_base64: privB64,
      warning: "Save private_key_pkcs8_base64 NOW as AGENT_SIGNING_PRIVATE_KEY secret. It will not be shown again.",
    });
  } catch (err: any) {
    console.error("[agent-signing-keys-init]", err);
    return json({ error: err.message }, 500);
  }
});
