import { useNavigate } from "react-router-dom";
import { Phone, Navigation as NavIcon, Pause, AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTechnicianTickets } from "@/hooks/useTechnicianTickets";
import { useActiveSession } from "@/hooks/useInterventionSession";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { useDrivingBreakReminder } from "@/hooks/useDrivingBreakReminder";
import { useState } from "react";

interface TecnicoDrivingModeProps {
  speedKmh: number;
  onDismiss: () => void;
}

/**
 * Overlay schermo intero attivo durante la guida (>25 km/h).
 * Mostra solo 4 azioni grandi e safe: Chiama, Naviga, Pausa, SOS.
 */
export function TecnicoDrivingMode({ speedKmh, onDismiss }: TecnicoDrivingModeProps) {
  const navigate = useNavigate();
  const { data: employee } = useCurrentEmployee();
  const { data: activeSession } = useActiveSession(employee?.id);
  const { data: tickets } = useTechnicianTickets();
  const [snoozed, setSnoozed] = useState(false);

  // Reminder pausa guida ogni 2h continuative
  useDrivingBreakReminder(!snoozed);

  if (snoozed) return null;

  // Cerca il prossimo ticket: prima quello attivo, poi il primo della lista
  const activeTicket = tickets?.find((t) => t.id === activeSession?.ticket_id);
  const nextTicket = activeTicket || tickets?.[0];

  const phone =
    (nextTicket?.client as any)?.tech_contact_phone ||
    (nextTicket?.client as any)?.phone ||
    null;

  const handleNavigate = () => {
    const addr =
      (nextTicket as any)?.client_location?.address ||
      (nextTicket?.client as any)?.address;
    if (addr) {
      const q = encodeURIComponent(addr);
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${q}`, "_blank");
    }
  };

  const handleSOS = () => {
    // Click programmatico sul SOS button montato in TecnicoLayout
    const sosBtn = document.querySelector<HTMLButtonElement>('[data-sos-button="true"]');
    sosBtn?.click();
  };

  return (
    <div className="fixed inset-0 z-[200] bg-background/95 backdrop-blur-sm flex flex-col">
      {/* Header con velocità */}
      <div className="flex items-center justify-between p-4 border-b">
        <div>
          <p className="text-xs text-muted-foreground">Modalità Guida attiva</p>
          <p className="text-3xl font-bold tabular-nums">
            {Math.round(speedKmh)}
            <span className="text-base text-muted-foreground ml-1">km/h</span>
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-12 w-12"
          onClick={() => {
            setSnoozed(true);
            onDismiss();
          }}
          aria-label="Disattiva modalità guida"
        >
          <X className="h-6 w-6" />
        </Button>
      </div>

      {/* Prossimo ticket */}
      {nextTicket && (
        <div className="px-6 py-4 border-b">
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">
            Prossima destinazione
          </p>
          <p className="text-xl font-semibold leading-tight">
            {(nextTicket.client as any)?.company_name || "Cliente"}
          </p>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
            {nextTicket.subject}
          </p>
        </div>
      )}

      {/* Griglia 4 azioni grandi */}
      <div className="flex-1 grid grid-cols-2 gap-3 p-4">
        <Button
          className="h-full min-h-[120px] text-lg font-semibold flex flex-col gap-2 bg-primary"
          onClick={() => phone && (window.location.href = `tel:${phone}`)}
          disabled={!phone}
        >
          <Phone className="h-10 w-10" />
          Chiama
        </Button>
        <Button
          className="h-full min-h-[120px] text-lg font-semibold flex flex-col gap-2"
          variant="secondary"
          onClick={handleNavigate}
          disabled={!nextTicket}
        >
          <NavIcon className="h-10 w-10" />
          Naviga
        </Button>
        <Button
          className="h-full min-h-[120px] text-lg font-semibold flex flex-col gap-2"
          variant="outline"
          onClick={() => navigate("/tecnico?tab=tickets")}
        >
          <Pause className="h-10 w-10" />
          Pausa
        </Button>
        <Button
          className="h-full min-h-[120px] text-lg font-semibold flex flex-col gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          onClick={handleSOS}
        >
          <AlertTriangle className="h-10 w-10" />
          SOS
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground pb-4 px-4">
        Notifiche silenziate per la tua sicurezza. Si chiude automaticamente sotto i 5 km/h.
      </p>
    </div>
  );
}