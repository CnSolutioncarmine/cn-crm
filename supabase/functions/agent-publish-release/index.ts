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

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.substr(i * 2, 2), 16);
  return out;
}

/**
 * Sprint 1 — Gestione release agent (admin only).
 *
 * Azioni:
 * - publish:    nuova versione (firma sha256 con Ed25519, status=staged/rolling)
 * - promote:    sposta versione tra canali (dev->beta, beta->stable)
 * - set_rollout: aggiorna percentuale rollout
 * - pause / resume: cambia release_status
 * - rollback:   marca rolled_back, abbassa rollout a 0
 * - force_update: imposta force_update flag
 * - list:       lista release per canale
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

  // Auth admin
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Missing auth" }, 401);
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData?.user) return json({ error: "Invalid token" }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
  const isAdmin = (roles || []).some((r: any) => r.role === "admin" || r.role === "responsabile_tecnico");
  if (!isAdmin) return json({ error: "Admin only" }, 403);

  try {
    if (req.method === "GET") {
      const channel = new URL(req.url).searchParams.get("channel");
      let q = admin.from("agent_versions").select("*").order("created_at", { ascending: false });
      if (channel) q = q.eq("channel", channel);
      const { data, error } = await q;
      if (error) throw error;
      return json({ versions: data || [] });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const body = await req.json();
    const action = body.action;

    if (action === "publish") {
      const {
        version, channel = "dev", download_url, checksum_sha256,
        file_size_bytes, release_notes, min_version_required,
        rollout_percentage = 10, error_threshold_percent = 5.0,
      } = body;

      if (!version || !download_url || !checksum_sha256) {
        return json({ error: "version, download_url, checksum_sha256 required" }, 400);
      }

      // Firma sha256 con chiave privata Ed25519
      const privB64 = Deno.env.get("AGENT_SIGNING_PRIVATE_KEY");
      if (!privB64) return json({ error: "AGENT_SIGNING_PRIVATE_KEY not configured. Run agent-signing-keys-init first." }, 500);

      const { data: activeKey } = await admin
        .from("agent_public_keys")
        .select("key_version")
        .eq("is_active", true)
        .maybeSingle();
      if (!activeKey) return json({ error: "No active signing key" }, 500);

      const privKey = await crypto.subtle.importKey(
        "pkcs8",
        base64ToBytes(privB64),
        { name: "Ed25519" },
        false,
        ["sign"]
      );

      // Firma: hex sha256 -> bytes -> sign
      const dataToSign = hexToBytes(checksum_sha256);
      const sigBytes = await crypto.subtle.sign({ name: "Ed25519" }, privKey, dataToSign);
      const signature = bytesToBase64(new Uint8Array(sigBytes));

      // Disabilita is_latest precedente per stesso canale
      await admin.from("agent_versions").update({ is_latest: false }).eq("channel", channel);

      const { data, error } = await admin.from("agent_versions").insert({
        version,
        channel,
        download_url,
        checksum_sha256,
        file_size_bytes,
        release_notes,
        min_version_required,
        rollout_percentage,
        rollout_started_at: new Date().toISOString(),
        error_threshold_percent,
        signature_ed25519: signature,
        signing_key_version: activeKey.key_version,
        release_status: "rolling",
        is_latest: true,
        published_by: userData.user.id,
        published_at: new Date().toISOString(),
      }).select().single();
      if (error) throw error;

      await admin.from("agent_rollout_audit").insert({
        version, channel, action: "published",
        previous_percentage: 0, new_percentage: rollout_percentage,
        reason: `Published by admin to ${channel}`,
      });

      return json({ success: true, version: data });
    }

    if (action === "promote") {
      const { version, from_channel, to_channel } = body;
      if (!version || !from_channel || !to_channel) {
        return json({ error: "version, from_channel, to_channel required" }, 400);
      }
      const { data: src } = await admin
        .from("agent_versions").select("*")
        .eq("version", version).eq("channel", from_channel).maybeSingle();
      if (!src) return json({ error: "Source version not found" }, 404);

      // Disabilita is_latest target
      await admin.from("agent_versions").update({ is_latest: false }).eq("channel", to_channel);

      const { data, error } = await admin.from("agent_versions").insert({
        version: src.version,
        channel: to_channel,
        download_url: src.download_url,
        checksum_sha256: src.checksum_sha256,
        signature_ed25519: src.signature_ed25519,
        signing_key_version: src.signing_key_version,
        file_size_bytes: src.file_size_bytes,
        release_notes: src.release_notes,
        min_version_required: src.min_version_required,
        rollout_percentage: 10, // ricomincia dal 10% nel nuovo canale
        rollout_started_at: new Date().toISOString(),
        release_status: "rolling",
        is_latest: true,
        published_by: userData.user.id,
        published_at: new Date().toISOString(),
      }).select().single();
      if (error) throw error;

      await admin.from("agent_rollout_audit").insert({
        version, channel: to_channel, action: "promoted",
        previous_percentage: 0, new_percentage: 10,
        reason: `Promoted from ${from_channel}`,
      });
      return json({ success: true, version: data });
    }

    if (action === "set_rollout") {
      const { version_id, rollout_percentage } = body;
      if (!version_id || rollout_percentage === undefined) {
        return json({ error: "version_id and rollout_percentage required" }, 400);
      }
      const { data: prev } = await admin.from("agent_versions").select("*").eq("id", version_id).maybeSingle();
      if (!prev) return json({ error: "Version not found" }, 404);

      const newStatus = rollout_percentage >= 100 ? "live" : "rolling";
      await admin.from("agent_versions").update({
        rollout_percentage,
        release_status: newStatus,
      }).eq("id", version_id);

      await admin.from("agent_rollout_audit").insert({
        version: prev.version, channel: prev.channel, action: "manual_rollout_change",
        previous_percentage: prev.rollout_percentage, new_percentage: rollout_percentage,
        reason: "Admin manual update",
      });
      return json({ success: true });
    }

    if (action === "pause" || action === "resume") {
      const { version_id } = body;
      if (!version_id) return json({ error: "version_id required" }, 400);
      const newStatus = action === "pause" ? "paused" : "rolling";
      const { data: prev } = await admin.from("agent_versions").select("version, channel, rollout_percentage").eq("id", version_id).maybeSingle();
      await admin.from("agent_versions").update({ release_status: newStatus }).eq("id", version_id);
      await admin.from("agent_rollout_audit").insert({
        version: prev?.version || "?", channel: prev?.channel,
        action, previous_percentage: prev?.rollout_percentage,
        new_percentage: prev?.rollout_percentage,
        reason: `Admin ${action}`,
      });
      return json({ success: true });
    }

    if (action === "rollback") {
      const { version_id, reason } = body;
      if (!version_id) return json({ error: "version_id required" }, 400);
      const { data: prev } = await admin.from("agent_versions").select("*").eq("id", version_id).maybeSingle();
      await admin.from("agent_versions").update({
        release_status: "rolled_back",
        rollout_percentage: 0,
        is_latest: false,
      }).eq("id", version_id);

      // Riporta is_latest sulla precedente nello stesso canale
      const { data: prevStable } = await admin.from("agent_versions").select("id")
        .eq("channel", prev?.channel)
        .eq("release_status", "live")
        .order("created_at", { ascending: false })
        .limit(1).maybeSingle();
      if (prevStable) {
        await admin.from("agent_versions").update({ is_latest: true }).eq("id", prevStable.id);
      }

      await admin.from("agent_rollout_audit").insert({
        version: prev?.version || "?", channel: prev?.channel,
        action: "rolled_back",
        previous_percentage: prev?.rollout_percentage,
        new_percentage: 0,
        reason: reason || "Manual admin rollback",
      });
      return json({ success: true });
    }

    if (action === "force_update") {
      const { version_id, force } = body;
      if (!version_id) return json({ error: "version_id required" }, 400);
      await admin.from("agent_versions").update({ force_update: !!force }).eq("id", version_id);
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (err: any) {
    console.error("[agent-publish-release]", err);
    return json({ error: err.message }, 500);
  }
});
