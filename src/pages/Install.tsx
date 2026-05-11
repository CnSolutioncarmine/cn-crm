import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Download, 
  Smartphone, 
  Share, 
  PlusSquare, 
  CheckCircle2,
  Monitor,
  Tablet,
  ArrowRight
} from "lucide-react";
import logoImage from "@/assets/logo-cn-solution.png";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function Install() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Detect platform
    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua));
    setIsAndroid(/Android/.test(ua));
    
    // Check if already installed
    setIsStandalone(window.matchMedia('(display-mode: standalone)').matches);

    // Listen for install prompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  if (isStandalone || isInstalled) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-bold mb-2">App Installata!</h2>
            <p className="text-muted-foreground">
              CN SOLUTION CRM è già installato sul tuo dispositivo.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      {/* Hero Card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-br from-primary to-primary/80 p-6 md:p-8 text-primary-foreground">
          <div className="flex items-center gap-4 mb-4">
            <img 
              src={logoImage} 
              alt="CN SOLUTION" 
              className="h-12 w-auto brightness-0 invert"
            />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold mb-2">Installa l'App</h1>
          <p className="text-primary-foreground/80">
            Accedi rapidamente al CRM direttamente dalla schermata home del tuo dispositivo
          </p>
        </div>
        
        <CardContent className="p-6">
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-muted flex items-center justify-center">
                <Smartphone className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">Mobile</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-muted flex items-center justify-center">
                <Tablet className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">Tablet</p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-muted flex items-center justify-center">
                <Monitor className="w-6 h-6 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">Desktop</p>
            </div>
          </div>

          {/* Install Button for supported browsers */}
          {deferredPrompt && (
            <Button 
              onClick={handleInstallClick} 
              size="lg" 
              className="w-full mb-4"
            >
              <Download className="w-5 h-5 mr-2" />
              Installa CN CRM
            </Button>
          )}
        </CardContent>
      </Card>

      {/* iOS Instructions */}
      {isIOS && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              Istruzioni per iPhone/iPad
            </CardTitle>
            <CardDescription>
              Segui questi passaggi per installare l'app
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                1
              </div>
              <div>
                <p className="font-medium">Tocca il pulsante Condividi</p>
                <p className="text-sm text-muted-foreground">
                  Premi l'icona <Share className="w-4 h-4 inline" /> nella barra di Safari
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                2
              </div>
              <div>
                <p className="font-medium">Scorri e seleziona "Aggiungi a Home"</p>
                <p className="text-sm text-muted-foreground">
                  Cerca <PlusSquare className="w-4 h-4 inline" /> "Aggiungi alla schermata Home"
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                3
              </div>
              <div>
                <p className="font-medium">Conferma l'installazione</p>
                <p className="text-sm text-muted-foreground">
                  Tocca "Aggiungi" in alto a destra
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Android Instructions */}
      {isAndroid && !deferredPrompt && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5" />
              Istruzioni per Android
            </CardTitle>
            <CardDescription>
              Segui questi passaggi per installare l'app
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                1
              </div>
              <div>
                <p className="font-medium">Apri il menu del browser</p>
                <p className="text-sm text-muted-foreground">
                  Tocca i tre puntini in alto a destra
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                2
              </div>
              <div>
                <p className="font-medium">Seleziona "Installa app" o "Aggiungi a Home"</p>
                <p className="text-sm text-muted-foreground">
                  L'opzione potrebbe variare in base al browser
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 p-4 bg-muted rounded-lg">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold">
                3
              </div>
              <div>
                <p className="font-medium">Conferma l'installazione</p>
                <p className="text-sm text-muted-foreground">
                  Tocca "Installa" nella finestra di dialogo
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Benefits */}
      <Card>
        <CardHeader>
          <CardTitle>Vantaggi dell'App</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3">
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Accesso rapido dalla schermata home</span>
            </li>
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Esperienza a schermo intero senza barra del browser</span>
            </li>
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Funziona anche offline con dati memorizzati</span>
            </li>
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Sincronizzazione automatica quando torni online</span>
            </li>
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Firma digitale ottimizzata per tablet</span>
            </li>
            <li className="flex items-center gap-3">
              <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              <span>Sempre aggiornato automaticamente</span>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}