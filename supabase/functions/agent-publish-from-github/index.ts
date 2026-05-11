import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-github-token, x-agent-version, x-agent-channel, x-agent-sha256, x-agent-filename, x-agent-release-notes, x-agent-min-version, x-agent-rollout-percentage, x-agent-error-threshold',
  'Access-Control-Expose-Headers': 'content-type',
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
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

const STORAGE_BUCKET = "agent-releases";

/**
 * Endpoint chiamato da GitHub Actions dopo build dell'agent.
 *
 * Auth: header `x-github-token` deve combaciare con secret GITHUB_RELEASE_TOKEN.
 *
 * Modalità A (consigliata - tutto-in-uno):
 *   POST con Content-Type: application/octet-stream + binario .exe nel body
 *   + headers x-agent-version / x-agent-channel / x-agent-filename / x-agent-release-notes (opz)
 *   La function fa upload su Storage (service role interno) + firma + insert.
 *
 * Modalità B (legacy JSON):
 *   { version, channel, download_url, sha256, file_size, ... }
 *   GitHub ha già caricato il file altrove.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const expectedToken = Deno.env.get("GITHUB_RELEASE_TOKEN");
  if (!expectedToken) return json({ error: "GITHUB_RELEASE_TOKEN not configured" }, 500);

  const provided = req.headers.get("x-github-token");
  if (!provided || provided !== expectedToken) {
    console.warn("[agent-publish-from-github] Auth failed");
    return json({ error: "Invalid token" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(supabaseUrl, serviceKey);

  try {
    const contentType = req.headers.get("content-type") || "";
    let version: string;
    let channel: string;
    let download_url: string;
    let sha256: string;
    let file_size: number | undefined;
    let release_notes: string | undefined;
    let min_version_required: string | undefined;
    let rollout_percentage = 10;
    let error_threshold_percent = 5.0;

    if (contentType.includes("application/octet-stream")) {
      // ===== Modalità A: binario direttamente =====
      version = req.headers.get("x-agent-version") || "";
      channel = (req.headers.get("x-agent-channel") || "dev").toLowerCase();
      const filename = req.headers.get("x-agent-filename") || `cn-agent-${version}-setup.exe`;
      const expectedSha = (req.headers.get("x-agent-sha256") || "").toLowerCase();
      release_notes = req.headers.get("x-agent-release-notes") || undefined;
      min_version_required = req.headers.get("x-agent-min-version") || undefined;
      const rp = req.headers.get("x-agent-rollout-percentage");
      if (rp) rollout_percentage = parseInt(rp, 10);
      const et = req.headers.get("x-agent-error-threshold");
      if (et) error_threshold_percent = parseFloat(et);

      if (!version) return json({ error: "x-agent-version header required" }, 400);
      if (!["dev", "beta", "stable"].includes(channel)) {
        return json({ error: "channel must be dev|beta|stable" }, 400);
      }

      const buf = new Uint8Array(await req.arrayBuffer());
      if (buf.byteLength === 0) return json({ error: "Empty body" }, 400);

      const computedSha = await sha256Hex(buf);
      if (expectedSha && computedSha !== expectedSha) {
        return json({ error: `SHA256 mismatch: expected ${expectedSha}, got ${computedSha}` }, 400);
      }
      sha256 = computedSha;
      file_size = buf.byteLength;

      // Upload su Storage
      const storagePath = `${channel}/${filename}`;
      const { error: upErr } = await admin.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, buf, {
          contentType: "application/octet-stream",
          upsert: true,
        });
      if (upErr) {
        console.error("[agent-publish-from-github] Storage upload failed:", upErr);
        return json({ error: `Upload failed: ${upErr.message}` }, 500);
      }
      const { data: pub } = admin.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      download_url = pub.publicUrl;
      console.log(`[agent-publish-from-github] Uploaded ${storagePath} (${file_size} bytes)`);
    } else {
      // ===== Modalità B: JSON legacy =====
      const body = await req.json();
      version = body.version;
      channel = body.channel || "dev";
      download_url = body.download_url;
      sha256 = body.sha256;
      file_size = body.file_size;
      release_notes = body.release_notes;
      min_version_required = body.min_version_required;
      if (body.rollout_percentage !== undefined) rollout_percentage = body.rollout_percentage;
      if (body.error_threshold_percent !== undefined) error_threshold_percent = body.error_threshold_percent;

      if (!version || !download_url || !sha256) {
        return json({ error: "version, download_url, sha256 required" }, 400);
      }
      if (!["dev", "beta", "stable"].includes(channel)) {
        return json({ error: "channel must be dev|beta|stable" }, 400);
      }
    }

    // Recupera privata Ed25519
    const privB64 = Deno.env.get("AGENT_SIGNING_PRIVATE_KEY");
    if (!privB64) return json({ error: "AGENT_SIGNING_PRIVATE_KEY not configured. Init keys first." }, 500);

    const { data: activeKey } = await admin
      .from("agent_public_keys")
      .select("key_version")
      .eq("is_active", true)
      .maybeSingle();
    if (!activeKey) return json({ error: "No active signing key" }, 500);

    // Idempotenza
    const { data: existing } = await admin
      .from("agent_versions")
      .select("id, version, channel")
      .eq("version", version)
      .eq("channel", channel)
      .maybeSingle();
    if (existing) {
      console.log(`[agent-publish-from-github] Already exists: ${version}/${channel}`);
      return json({ success: true, already_exists: true, version: existing, download_url });
    }

    // Firma Ed25519
    const privKey = await crypto.subtle.importKey(
      "pkcs8",
      base64ToBytes(privB64),
      { name: "Ed25519" },
      false,
      ["sign"]
    );
    const sigBytes = await crypto.subtle.sign({ name: "Ed25519" }, privKey, hexToBytes(sha256));
    const signature = bytesToBase64(new Uint8Array(sigBytes));

    await admin.from("agent_versions").update({ is_latest: false }).eq("channel", channel);

    const { data, error } = await admin.from("agent_versions").insert({
      version,
      channel,
      download_url,
      checksum_sha256: sha256,
      file_size_bytes: file_size,
      release_notes: release_notes || `Auto-pubblicata da GitHub Actions (${new Date().toISOString()})`,
      min_version_required,
      rollout_percentage,
      rollout_started_at: new Date().toISOString(),
      error_threshold_percent,
      signature_ed25519: signature,
      signing_key_version: activeKey.key_version,
      release_status: "rolling",
      is_latest: true,
      published_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;

    await admin.from("agent_rollout_audit").insert({
      version, channel, action: "published_from_github",
      previous_percentage: 0, new_percentage: rollout_percentage,
      reason: `Auto-published from GitHub Actions to ${channel}`,
      metadata: { source: "github-actions", download_url, sha256 },
    });

    console.log(`[agent-publish-from-github] Published ${version}/${channel}`);
    return json({ success: true, version: data, download_url });
  } catch (err: any) {
    console.error("[agent-publish-from-github]", err);
    return json({ error: err.message }, 500);
  }
});
