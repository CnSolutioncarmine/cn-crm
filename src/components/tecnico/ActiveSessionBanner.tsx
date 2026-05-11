import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ChevronRight, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InterventionSession } from "@/hooks/useInterventionSession";

interface ActiveSessionBannerProps {
  session: (InterventionSession & {
    ticket?: { id: string; subject?: string | null; client?: { company_name?: string | null } | null } | null;
  }) | null | undefined;
}

/**
 * Banner persistente in cima a /tecnico: mostra la sessione di intervento
 * attiva con timer live e un CTA per tornare al ticket. Riduce il rischio
 * che il tecnico dimentichi una sessione aperta (problema noto nelle
 * "stale sessions" oltre le 12h).
 */
export function ActiveSessionBanner({ session }: ActiveSessionBannerProps) {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [session]);

  useEffect(() => {
    const handler = () => setOnline(navigator.onLine);
    window.addEventListener("online", handler);
    window.addEventListener("offline", handler);
    return () => {
      window.removeEventListener("online", handler);
      window.removeEventListener("offline", handler);
    };
  }, []);

  if (!session) return null;

  const startedAt = new Date(session.started_at).getTime();
  const elapsedMin = Math.max(0, Math.floor((now - startedAt) / 60_000));
  const hh = Math.floor(elapsedMin / 60);
  const mm = elapsedMin % 60;
  const elapsedLabel = hh > 0 ? `${hh}h ${mm.toString().padStart(2, "0")}m` : `${mm}m`;

  const clientName = session.ticket?.client?.company_name ?? "Cliente";
  const subject = session.ticket?.subject ?? "Intervento in corso";
  const ticketId = session.ticket?.id ?? session.ticket_id;

  return (
    <div className="sticky top-0 z-30 bg-emerald-600 text-white shadow-md">
      <div className="px-3 py-2 flex items-center gap-2">
        <div className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate">
            Intervento attivo · {clientName}
          </p>
          <p className="text-[11px] opacity-90 truncate flex items-center gap-1">
            <Clock className="h-3 w-3" /> {elapsedLabel} · {subject}
          </p>
        </div>
        {online ? (
          <Wifi className="h-3.5 w-3.5 opacity-80" aria-label="Online" />
        ) : (
          <WifiOff className="h-3.5 w-3.5 opacity-80" aria-label="Offline" />
        )}
        <Button
          size="sm"
          variant="secondary"
          className="h-7 px-2 bg-white/15 hover:bg-white/25 text-white border-0"
          onClick={() => navigate(`/tecnico/ticket/${ticketId}`)}
        >
          Apri
          <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
        </Button>
      </div>
    </div>
  );
}