/**
 * Helpers to enrich graphic signatures with:
 *  - SHA-256 hash of the signature image bytes
 *  - geolocation (lat/lng/accuracy)
 *  - high-precision UTC timestamp
 *
 * These metadata are stored in the `signature_activity_log.metadata` field
 * and (when available) in `ticket_report_signatures.geolocation` / `signature_hash`.
 */

export interface SignatureGeoMetadata {
  signatureHash: string; // hex sha-256
  capturedAtUtc: string; // ISO 8601 UTC
  geolocation: {
    latitude: number;
    longitude: number;
    accuracy: number;
    altitude: number | null;
  } | null;
  geoError?: string;
}

export async function computeSha256Hex(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const hashBuf = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function getGeolocationSafe(
  timeoutMs = 5000,
): Promise<SignatureGeoMetadata["geolocation"] | { error: string }> {
  if (!("geolocation" in navigator)) {
    return { error: "Geolocation API non disponibile" };
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ error: "Timeout geolocation" }), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          altitude: pos.coords.altitude,
        });
      },
      (err) => {
        clearTimeout(timer);
        resolve({ error: err.message });
      },
      { timeout: timeoutMs, enableHighAccuracy: true, maximumAge: 30000 },
    );
  });
}

export async function buildSignatureGeoMetadata(blob: Blob): Promise<SignatureGeoMetadata> {
  const [signatureHash, geo] = await Promise.all([
    computeSha256Hex(blob),
    getGeolocationSafe(),
  ]);

  const geolocation =
    geo && "latitude" in geo
      ? geo
      : null;
  const geoError = geo && "error" in geo ? geo.error : undefined;

  return {
    signatureHash,
    capturedAtUtc: new Date().toISOString(),
    geolocation,
    ...(geoError ? { geoError } : {}),
  };
}
