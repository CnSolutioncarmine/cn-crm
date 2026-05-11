import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

/**
 * Mostra un toast persistente quando una nuova versione del Service Worker è disponibile.
 * Quando il tecnico clicca "Aggiorna", scarica la nuova versione e ricarica.
 */
export function PWAUpdatePrompt() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (import.meta.env.DEV) return;

    const onUpdateFound = (reg: ServiceWorkerRegistration) => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener("statechange", () => {
        if (installing.state === "installed" && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting ?? installing);
          setUpdateAvailable(true);
        }
      });
    };

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setWaitingWorker(reg.waiting);
        setUpdateAvailable(true);
      }
      reg.addEventListener("updatefound", () => onUpdateFound(reg));
    });

    // Check for updates periodically (every 30 min)
    const interval = setInterval(() => {
      navigator.serviceWorker.getRegistration().then((reg) => reg?.update());
    }, 30 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!updateAvailable) return;
    toast("Nuova versione disponibile", {
      description: "Aggiorna per avere le ultime correzioni e funzionalità.",
      duration: Infinity,
      id: "pwa-update",
      action: (
        <Button
          size="sm"
          onClick={() => {
            try {
              waitingWorker?.postMessage({ type: "SKIP_WAITING" });
            } catch {
              // ignore
            }
            setTimeout(() => window.location.reload(), 300);
          }}
        >
          <RefreshCw className="h-3.5 w-3.5 mr-1" />
          Aggiorna
        </Button>
      ),
    });
  }, [updateAvailable, waitingWorker]);

  return null;
}
