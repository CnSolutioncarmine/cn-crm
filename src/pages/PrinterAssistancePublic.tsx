import { useEffect, useState } from "react";
import { useParams, Routes, Route } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import PublicAssistanceLanding from "@/components/public-assistance/PublicAssistanceLanding";
import PublicAssistanceTicketForm from "@/components/public-assistance/PublicAssistanceTicketForm";
import type { LiveData } from "@/components/public-assistance/MachineLiveStatus";

const FN_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.functions.supabase.co`;

interface ResolveData {
  found: boolean;
  reason?: string;
  qr_id?: string;
  short_code?: string;
  status?: "libero" | "assegnato" | "disattivo" | "sostituito";
  machine?: {
    id: string;
    brand: string;
    model: string;
    serial: string;
    counter_bw?: number | null;
    counter_color?: number | null;
    has_color_counter?: boolean | null;
  } | null;
  client?: { id: string; name: string } | null;
  location?: { id: string; name: string; city: string; address?: string | null } | null;
  support_phone?: string | null;
  session_token?: string;
  live?: LiveData | null;
  live_source?: "mps" | "agent" | null;
  has_draft?: boolean;
}

function PublicAssistanceInner({ child }: { child: "landing" | "ticket" }) {
  const { shortCode } = useParams<{ shortCode: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ResolveData | null>(null);

  useEffect(() => {
    if (!shortCode) return;
    const cacheKey = `pqr:${shortCode.toUpperCase()}`;
    // Try to use cached session in this browser session, but only if the
    // payload represents a fully-resolved + currently-assigned QR. Stale
    // caches from a previous "libero/non trovato" state were causing the
    // landing page to misbehave after the QR got assigned.
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as ResolveData;
        if (parsed?.found && parsed.status === "assegnato" && parsed.machine) {
          setData(parsed);
          setLoading(false);
          // Refresh in background so we always converge to the latest server state
        } else {
          sessionStorage.removeItem(cacheKey);
        }
      } catch {
        sessionStorage.removeItem(cacheKey);
      }
    }
    (async () => {
      try {
        const res = await fetch(`${FN_BASE}/printer-qr-resolve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ short_code: shortCode }),
        });
        const j = await res.json();
        if (!res.ok) {
          setError(j.error || "Errore caricamento");
        } else {
          setData(j);
          if (j.found && j.status === "assegnato") {
            sessionStorage.setItem(cacheKey, JSON.stringify(j));
          } else {
            sessionStorage.removeItem(cacheKey);
          }
        }
      } catch (e: any) {
        setError(e.message || "Errore di rete");
      } finally {
        setLoading(false);
      }
    })();
  }, [shortCode]);

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center p-6 text-center"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <AlertCircle className="w-12 h-12 text-destructive mb-3" />
        <h1 className="text-lg sm:text-xl font-semibold max-w-md">{error || "QR non valido"}</h1>
      </div>
    );
  }
  if (!data.found) {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-destructive/5"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <AlertCircle className="w-12 h-12 text-destructive mb-3" />
        <h1 className="text-xl sm:text-2xl font-bold text-destructive mb-2">
          {data.reason === "inactive" ? "QR disattivato" : "QR non trovato"}
        </h1>
        <p className="text-muted-foreground max-w-md">Contatta l'assistenza per assistenza.</p>
      </div>
    );
  }

  if (child === "landing") {
    return (
      <PublicAssistanceLanding
        shortCode={data.short_code!}
        status={data.status as any}
        machine={data.machine}
        client={data.client}
        location={data.location}
        supportPhone={data.support_phone}
        live={data.live}
        hasServerDraft={!!data.has_draft}
        sessionToken={data.session_token}
      />
    );
  }
  // ticket form
  if (data.status !== "assegnato") {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center p-6 text-center"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <AlertCircle className="w-12 h-12 text-amber-500 mb-3" />
        <h1 className="text-lg sm:text-xl font-semibold">QR non ancora assegnato</h1>
        <p className="text-muted-foreground mt-2 max-w-md">Contatta l'assistenza.</p>
      </div>
    );
  }
  return (
    <PublicAssistanceTicketForm
      shortCode={data.short_code!}
      sessionToken={data.session_token!}
      machine={data.machine}
      client={data.client}
      location={data.location}
      supportPhone={data.support_phone}
    />
  );
}

export default function PrinterAssistancePublic() {
  return (
    <Routes>
      <Route index element={<PublicAssistanceInner child="landing" />} />
      <Route path="ticket" element={<PublicAssistanceInner child="ticket" />} />
    </Routes>
  );
}
