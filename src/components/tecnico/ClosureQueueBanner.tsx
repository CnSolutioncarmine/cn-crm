import { CloudOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useClosureQueueReplay } from "@/hooks/useClosureQueueReplay";

/**
 * Banner che appare quando ci sono chiusure di intervento non sincronizzate
 * (network drop a metà chiusura). Replay automatico al ritorno online + CTA
 * manuale per "Riprova ora".
 */
export function ClosureQueueBanner() {
  const { pending, replaying, replay } = useClosureQueueReplay();
  if (pending <= 0) return null;
  return (
    <div className="sticky top-0 z-20 bg-amber-500 text-white shadow-md">
      <div className="px-3 py-2 flex items-center gap-2">
        <CloudOff className="h-4 w-4" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold">
            {pending} chiusura/e in attesa di sync
          </p>
          <p className="text-[11px] opacity-90">
            Verranno sincronizzate automaticamente quando torni online.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={replaying}
          onClick={() => replay()}
          className="h-7 px-2 bg-white/15 hover:bg-white/25 text-white border-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1 ${replaying ? "animate-spin" : ""}`} />
          Riprova
        </Button>
      </div>
    </div>
  );
}