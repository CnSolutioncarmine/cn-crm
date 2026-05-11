import { useEffect, useState } from "react";
import { resignStorageUrl } from "@/lib/storageSignedUrl";

const PRIVATE_BUCKETS = [
  "ticket-photos",
  "ticket-signatures",
  "ticket-reports",
  "intervention-photos",
];

function detectBucket(url: string): string | null {
  if (!url) return null;
  for (const b of PRIVATE_BUCKETS) {
    if (url.includes(`/${b}/`)) return b;
  }
  return null;
}

function isLegacyPublicUrl(url: string): boolean {
  return !!url && url.includes("/object/public/");
}

/**
 * <img> wrapper che rileva URL legacy `/object/public/<bucket>/...`
 * (oggi rotti perché i bucket sono privati) e li rifirma al volo con un signed URL.
 * In caso di errore di caricamento (es. signed URL scaduto) ritenta una sola volta
 * rifirmando il path.
 */
export function SignedImage({
  src,
  alt = "",
  className,
  ...rest
}: React.ImgHTMLAttributes<HTMLImageElement> & { src?: string | null }) {
  const [resolved, setResolved] = useState<string | undefined>(
    src && !isLegacyPublicUrl(src) ? src : undefined,
  );
  const [triedResign, setTriedResign] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTriedResign(false);
    if (!src) { setResolved(undefined); return; }
    if (!isLegacyPublicUrl(src)) { setResolved(src); return; }
    const bucket = detectBucket(src);
    if (!bucket) { setResolved(src); return; }
    (async () => {
      const fresh = await resignStorageUrl(bucket, src);
      if (!cancelled) setResolved(fresh);
    })();
    return () => { cancelled = true; };
  }, [src]);

  const handleError = async () => {
    if (triedResign || !src) return;
    const bucket = detectBucket(src);
    if (!bucket) return;
    setTriedResign(true);
    const fresh = await resignStorageUrl(bucket, src);
    if (fresh && fresh !== resolved) setResolved(fresh);
  };

  return (
    <img
      src={resolved || src || undefined}
      alt={alt}
      className={className}
      onError={handleError}
      {...rest}
    />
  );
}
