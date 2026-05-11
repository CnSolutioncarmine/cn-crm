import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Ticket, Camera, PenLine, AlertTriangle, MapPin, CheckCircle2, ArrowRight, ArrowLeft, X } from "lucide-react";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";

const STORAGE_KEY = "tecnico_onboarding_completed_v1";

interface Step {
  icon: typeof Ticket;
  title: string;
  description: string;
  hint: string;
}

const STEPS: Step[] = [
  {
    icon: Ticket,
    title: "Benvenuto nell'App Tecnico",
    description: "In pochi step ti mostriamo le funzioni principali. Ci vorranno meno di 60 secondi.",
    hint: "Puoi rivedere questo tour in qualsiasi momento dalla sezione Profilo → Tutorial.",
  },
  {
    icon: MapPin,
    title: "Tab 'Ticket' — La tua giornata",
    description: "Qui trovi tutti i ticket assegnati. Tap su uno per aprirlo e avviare l'intervento. Trascina giù per aggiornare.",
    hint: "I ticket sono ordinati per priorità e SLA. Quelli urgenti hanno il bordo rosso.",
  },
  {
    icon: Camera,
    title: "Foto, note vocali, scanner",
    description: "Durante l'intervento puoi: scattare foto guidate (prima/dopo), registrare note vocali, scansionare seriali con QR/Barcode.",
    hint: "Funziona anche offline — i dati si sincronizzano quando torni online.",
  },
  {
    icon: PenLine,
    title: "Chiudi il ticket",
    description: "Tab 'Chiudi' nel ticket: compila la risoluzione, fai firmare il cliente sullo schermo, conferma. Il rapportino è generato in automatico.",
    hint: "Ricorda di indicare il tempo di viaggio e i materiali consumati.",
  },
  {
    icon: AlertTriangle,
    title: "Pulsante SOS",
    description: "In alto a destra. Premilo se hai bisogno di supporto urgente: il dispatcher viene notificato immediatamente.",
    hint: "Usalo per problemi di sicurezza o emergenze tecniche, non per richieste ordinarie.",
  },
  {
    icon: CheckCircle2,
    title: "Sei pronto!",
    description: "Buon lavoro. Per qualsiasi dubbio: tab Profilo → 'Quick-Start PDF' per la guida cartacea, o chiedi sulla chat tecnici.",
    hint: "Ti consigliamo di provare subito il primo ticket della giornata.",
  },
];

export function TecnicoOnboarding() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    try {
      const done = localStorage.getItem(STORAGE_KEY);
      if (!done) {
        // small delay to let the layout settle
        const t = setTimeout(() => setOpen(true), 600);
        return () => clearTimeout(t);
      }
    } catch {
      // ignore
    }
  }, []);

  const finish = (skipped: boolean) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), skipped }));
    } catch {
      // ignore
    }
    void logTecnicoEvent({
      event_name: skipped ? "onboarding.skipped" : "onboarding.completed",
      event_category: "navigation",
      metadata: { last_step: step },
    });
    setOpen(false);
  };

  const next = () => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
      void logTecnicoEvent({
        event_name: "onboarding.step",
        event_category: "navigation",
        metadata: { step: step + 1 },
      });
    } else {
      finish(false);
    }
  };

  const prev = () => setStep((s) => Math.max(0, s - 1));

  const current = STEPS[step];
  const Icon = current.icon;
  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && finish(true)}>
      <DialogContent className="max-w-md p-0 gap-0 overflow-hidden">
        <button
          onClick={() => finish(true)}
          className="absolute top-3 right-3 z-10 rounded-full p-1.5 hover:bg-muted transition-colors"
          aria-label="Salta tour"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-gradient-to-br from-primary to-primary/80 p-8 flex flex-col items-center text-primary-foreground">
          <div className="rounded-full bg-primary-foreground/20 p-4 mb-4">
            <Icon className="h-10 w-10" />
          </div>
          <h2 className="text-xl font-bold text-center">{current.title}</h2>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-foreground leading-relaxed">{current.description}</p>
          <div className="bg-muted rounded-lg p-3 border border-border">
            <p className="text-xs text-muted-foreground">
              💡 <span className="font-medium">Suggerimento:</span> {current.hint}
            </p>
          </div>

          <div className="space-y-1.5 pt-2">
            <Progress value={progress} className="h-1.5" />
            <p className="text-xs text-muted-foreground text-center">
              Passo {step + 1} di {STEPS.length}
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            {step > 0 && (
              <Button variant="outline" onClick={prev} className="flex-1">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Indietro
              </Button>
            )}
            <Button onClick={next} className="flex-1">
              {step === STEPS.length - 1 ? "Inizia" : "Avanti"}
              {step < STEPS.length - 1 && <ArrowRight className="h-4 w-4 ml-1.5" />}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
