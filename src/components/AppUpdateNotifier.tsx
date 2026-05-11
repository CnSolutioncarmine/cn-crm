import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { usePWA } from "@/hooks/usePWA";

/**
 * Mostra un toast persistente quando il Service Worker rileva una nuova
 * versione dell'app, con un'azione "Ricarica" che applica l'aggiornamento
 * (skipWaiting + reload).
 *
 * Da montare una sola volta a livello root (App.tsx).
 */
export function AppUpdateNotifier() {
  const { isUpdateAvailable, update } = usePWA();
  const shownRef = useRef(false);

  useEffect(() => {
    if (!isUpdateAvailable || shownRef.current) return;
    shownRef.current = true;

    toast("Nuova versione disponibile", {
      id: "app-update-available",
      description: "Ricarica per scaricare gli ultimi aggiornamenti.",
      duration: Infinity,
      icon: <RefreshCw className="h-4 w-4" />,
      action: {
        label: "Ricarica",
        onClick: () => update(),
      },
    });
  }, [isUpdateAvailable, update]);

  return null;
}