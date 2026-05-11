import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { 
  Home, 
  Printer, 
  Wrench, 
  FileText, 
  Receipt, 
  MessageCircle, 
  GraduationCap,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  CheckCircle2,
  BookOpen
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TourStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  image?: string;
  tips?: string[];
}

const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Benvenuto nel tuo Portale Cliente!',
    description: 'Questo breve tutorial ti guiderà attraverso le funzionalità principali del portale. In pochi minuti sarai in grado di gestire autonomamente le tue macchine, i ticket di assistenza e molto altro.',
    icon: <Sparkles className="h-8 w-8 text-primary" />,
    tips: [
      'Il tutorial dura circa 2 minuti',
      'Puoi rivederlo in qualsiasi momento dalla sezione Guide',
      'Ogni sezione ha la sua guida dettagliata'
    ]
  },
  {
    id: 'dashboard',
    title: 'Dashboard - La tua Home',
    description: 'La dashboard è il punto di partenza. Qui trovi una panoramica rapida di tutto: KPI importanti, scadenze imminenti, comunicazioni aziendali e azioni rapide per le operazioni più comuni.',
    icon: <Home className="h-8 w-8 text-primary" />,
    tips: [
      'Controlla le scadenze dei contratti nella timeline',
      'Visualizza lo stato dei toner delle tue macchine',
      'Accedi rapidamente alle azioni più frequenti'
    ]
  },
  {
    id: 'machines',
    title: 'Le Tue Macchine',
    description: 'Nella sezione Macchine puoi vedere tutte le stampanti associate alla tua azienda. Per ogni macchina puoi controllare i livelli dei consumabili in tempo reale, richiedere toner o aprire ticket di assistenza.',
    icon: <Printer className="h-8 w-8 text-primary" />,
    tips: [
      'Clicca su una macchina per vedere i dettagli completi',
      'Richiedi toner direttamente con un click',
      'Inserisci le letture dei contatori quando richiesto'
    ]
  },
  {
    id: 'tickets',
    title: 'Ticket di Assistenza',
    description: 'Hai un problema con una macchina? Dalla sezione Ticket puoi aprire una nuova richiesta di assistenza e seguire lo stato di avanzamento di tutte le tue segnalazioni.',
    icon: <Wrench className="h-8 w-8 text-primary" />,
    tips: [
      'Descrivi il problema in modo dettagliato',
      'Allega foto se necessario',
      'Riceverai notifiche sugli aggiornamenti'
    ]
  },
  {
    id: 'contracts',
    title: 'I Tuoi Contratti',
    description: 'Nella sezione Contratti trovi tutti i dettagli dei tuoi accordi attivi: durata, copie incluse, servizi compresi e scadenze. Tutto sempre a portata di mano.',
    icon: <FileText className="h-8 w-8 text-primary" />,
    tips: [
      'Verifica le copie incluse nel tuo contratto',
      'Controlla la data di scadenza',
      'Visualizza i servizi inclusi (toner, assistenza, ricambi)'
    ]
  },
  {
    id: 'invoices',
    title: 'Fatture e Pagamenti',
    description: 'Accedi alla sezione Fatture per consultare lo storico delle fatture emesse, verificare lo stato dei pagamenti e scaricare i documenti in formato PDF.',
    icon: <Receipt className="h-8 w-8 text-primary" />,
    tips: [
      'Scarica le fatture in PDF',
      'Verifica lo stato di pagamento',
      'Consulta lo storico completo'
    ]
  },
  {
    id: 'chat',
    title: 'Assistente AI Sara',
    description: 'Hai bisogno di aiuto? L\'assistente AI Sara è sempre disponibile in basso a destra. Può aiutarti a risolvere problemi, richiedere materiali o rispondere alle tue domande.',
    icon: <MessageCircle className="h-8 w-8 text-primary" />,
    tips: [
      'Disponibile 24/7 per le tue domande',
      'Può aprire ticket e richiedere materiali',
      'Conosce i tuoi contratti e le tue macchine'
    ]
  },
  {
    id: 'guide',
    title: 'Guide e Tutorial',
    description: 'Nella sezione Guide trovi video tutorial e documentazione dettagliata su come utilizzare al meglio le tue macchine e il portale. Puoi anche rivedere questo tutorial quando vuoi!',
    icon: <GraduationCap className="h-8 w-8 text-primary" />,
    tips: [
      'Video tutorial su risoluzione problemi',
      'Guide per ogni funzionalità del portale',
      'FAQ e risposte alle domande comuni'
    ]
  }
];

interface CustomerOnboardingTourProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: () => void;
}

export function CustomerOnboardingTour({ open, onOpenChange, onComplete }: CustomerOnboardingTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  
  const step = tourSteps[currentStep];
  const progress = ((currentStep + 1) / tourSteps.length) * 100;
  const isLastStep = currentStep === tourSteps.length - 1;
  const isFirstStep = currentStep === 0;

  const handleNext = () => {
    if (isLastStep) {
      onComplete();
      onOpenChange(false);
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (!isFirstStep) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSkip = () => {
    onComplete();
    onOpenChange(false);
  };

  // Reset step when dialog opens
  useEffect(() => {
    if (open) {
      setCurrentStep(0);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-4">
          {/* Progress indicator */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Passo {currentStep + 1} di {tourSteps.length}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-1.5" />
          </div>

          {/* Step indicator dots */}
          <div className="flex justify-center gap-1.5">
            {tourSteps.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentStep(index)}
                className={cn(
                  "w-2 h-2 rounded-full transition-all",
                  index === currentStep 
                    ? "bg-primary w-6" 
                    : index < currentStep 
                      ? "bg-primary/60" 
                      : "bg-muted"
                )}
              />
            ))}
          </div>
        </DialogHeader>

        {/* Step content */}
        <div className="py-6 space-y-6">
          {/* Icon and title */}
          <div className="text-center space-y-3">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              {step.icon}
            </div>
            <DialogTitle className="text-xl">{step.title}</DialogTitle>
          </div>

          {/* Description */}
          <DialogDescription className="text-center text-base leading-relaxed">
            {step.description}
          </DialogDescription>

          {/* Tips */}
          {step.tips && step.tips.length > 0 && (
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <p className="text-sm font-medium flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Suggerimenti
              </p>
              <ul className="space-y-2">
                {step.tips.map((tip, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <div className="flex gap-2 w-full sm:w-auto">
            {!isFirstStep && (
              <Button 
                variant="outline" 
                onClick={handlePrevious}
                className="flex-1 sm:flex-none"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Indietro
              </Button>
            )}
            {isFirstStep && (
              <Button 
                variant="ghost" 
                onClick={handleSkip}
                className="flex-1 sm:flex-none text-muted-foreground"
              >
                Salta tutorial
              </Button>
            )}
          </div>
          <Button 
            onClick={handleNext}
            className="flex-1 sm:flex-none"
          >
            {isLastStep ? (
              <>
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Inizia ad usare il portale
              </>
            ) : (
              <>
                Avanti
                <ChevronRight className="h-4 w-4 ml-1" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
