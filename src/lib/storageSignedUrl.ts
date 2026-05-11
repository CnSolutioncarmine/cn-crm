import { supabase } from "@/integrations/supabase/client";

/** ~1 anno in secondi (validità signed URL persistente). */
export const LONG_SIGNED_URL_TTL = 60 * 60 * 24 * 365;

/**
 * Carica un file in un bucket privato e restituisce un signed URL a lunga durata
 * da salvare in DB al posto del vecchio publicUrl. Sostituisce i pattern:
 *   storage.upload(...) + getPublicUrl(...)
 */
export async function uploadAndGetSignedUrl(
  bucket: string,
  path: string,
  body: Blob | File | ArrayBuffer | Uint8Array,
  options?: { contentType?: string; upsert?: boolean; expiresIn?: number }
): Promise<string> {
  const { error: upErr } = await supabase.storage.from(bucket).upload(path, body as any, {
    contentType: options?.contentType,
    upsert: options?.upsert ?? false,
  });
  if (upErr) throw upErr;

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, options?.expiresIn ?? LONG_SIGNED_URL_TTL);
  if (error || !data?.signedUrl) {
    throw error || new Error("Impossibile generare URL firmato");
  }
  return data.signedUrl;
}

/**
 * Estrae il path interno al bucket da un URL Supabase Storage
 * (sia formato `/object/public/<bucket>/...` sia `/object/sign/<bucket>/...`).
 */
export function extractStoragePath(url: string, bucket: string): string | null {
  if (!url) return null;
  const markers = [
    `/object/public/${bucket}/`,
    `/object/sign/${bucket}/`,
    `/${bucket}/`,
  ];
  for (const m of markers) {
    const idx = url.indexOf(m);
    if (idx >= 0) {
      const tail = url.substring(idx + m.length);
      // strip query string from signed URLs
      return tail.split("?")[0];
    }
  }
  return null;
}

/**
 * Dato un URL salvato in DB (potenzialmente un vecchio publicUrl ora rotto perché
 * il bucket è diventato privato, oppure un signed URL già scaduto), restituisce
 * un signed URL fresco. Se non riesce a derivare il path, ritorna l'URL originale.
 */
export async function resignStorageUrl(
  bucket: string,
  url: string,
  expiresIn: number = LONG_SIGNED_URL_TTL
): Promise<string> {
  const path = extractStoragePath(url, bucket);
  if (!path) return url;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return url;
  return data.signedUrl;
}
