import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export default function QrRedirect() {
  const { slug } = useParams<{ slug: string }>();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<{ type: string; payload: any } | null>(null);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      try {
        const url = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.functions.supabase.co/qr-redirect/${slug}?json=1`;
        const res = await fetch(url);
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setError(j.error || "QR non valido o scaduto");
          return;
        }
        const j = await res.json();
        if (j.redirect) {
          let target = String(j.redirect);
          // Ensure absolute URL with protocol so browser doesn't treat it as relative
          if (!/^https?:\/\//i.test(target) && !/^[a-z]+:/i.test(target)) {
            target = `https://${target}`;
          }
          window.location.replace(target);
          return;
        }
        setInfo({ type: j.type, payload: j.payload });
      } catch (e: any) {
        setError(e.message || "Errore caricamento");
      }
    })();
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="w-12 h-12 text-destructive mb-3" />
        <h1 className="text-lg font-semibold">{error}</h1>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const p = info.payload || {};
  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-card border rounded-lg p-6 space-y-3">
        {info.type === "text" && <p className="whitespace-pre-wrap">{p.text}</p>}
        {info.type === "vcard" && (
          <>
            <h2 className="text-xl font-bold">{[p.firstName, p.lastName].filter(Boolean).join(" ")}</h2>
            {p.organization && <p className="text-sm text-muted-foreground">{p.organization}</p>}
            {p.phone && <a href={`tel:${p.phone}`} className="block text-primary">{p.phone}</a>}
            {p.email && <a href={`mailto:${p.email}`} className="block text-primary">{p.email}</a>}
          </>
        )}
        {info.type === "email" && <a href={`mailto:${p.email}`} className="text-primary">{p.email}</a>}
        {info.type === "phone" && <a href={`tel:${p.phone}`} className="text-primary">{p.phone}</a>}
        {info.type === "sms" && <a href={`sms:${p.phone}?body=${encodeURIComponent(p.message || "")}`} className="text-primary">Invia SMS a {p.phone}</a>}
        {info.type === "geo" && <a href={`https://maps.google.com/?q=${p.lat},${p.lng}`} className="text-primary">Apri in Maps</a>}
      </div>
    </div>
  );
}