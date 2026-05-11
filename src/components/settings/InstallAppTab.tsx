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

export function InstallAppTab() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua));
    setIsAndroid(/Android/.test(ua));
    setIsStandalone(window.matchMedia('(display-mode: standalone)').matches);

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
      <Card className="max-w-md">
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
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            Installa App
          </CardTitle>
          <CardDescription>
            Installa l'app per un accesso più rapido
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* App Preview */}
          <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
            <img 
              src={logoImage} 
              alt="CN Solution CRM" 
              className="w-16 h-16 rounded-xl object-contain bg-white p-2"
            />
            <div>
              <h3 className="font-semibold">CN SOLUTION CRM</h3>
              <p className="text-sm text-muted-foreground">Gestionale completo</p>
            </div>
          </div>

          {/* Install Button for supported browsers */}
          {deferredPrompt && (
            <div className="space-y-4">
              <Button size="lg" onClick={handleInstallClick} className="w-full h-14 text-lg">
                <Download className="h-5 w-5 mr-2" />
                Installa App
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                L'app verrà installata sul tuo dispositivo
              </p>
            </div>
          )}

          {/* iOS Instructions */}
          {isIOS && !deferredPrompt && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-amber-600 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg">
                <Smartphone className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm">Su iOS, segui questi passaggi per installare l'app</p>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">1</div>
                  <div>
                    <p className="font-medium">Tocca l'icona Condividi</p>
                    <p className="text-sm text-muted-foreground">
                      <Share className="inline w-4 h-4 mr-1" />
                      In basso sulla barra di Safari
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">2</div>
                  <div>
                    <p className="font-medium">Seleziona "Aggiungi a Home"</p>
                    <p className="text-sm text-muted-foreground">
                      <PlusSquare className="inline w-4 h-4 mr-1" />
                      Scorri e tocca questa opzione
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">3</div>
                  <div>
                    <p className="font-medium">Tocca "Aggiungi"</p>
                    <p className="text-sm text-muted-foreground">
                      L'app apparirà nella schermata Home
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Android without prompt */}
          {isAndroid && !deferredPrompt && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-amber-600 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg">
                <Smartphone className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm">Usa il menu del browser per installare l'app</p>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">1</div>
                  <div>
                    <p className="font-medium">Apri il menu del browser</p>
                    <p className="text-sm text-muted-foreground">
                      Tocca i tre puntini in alto a destra
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">2</div>
                  <div>
                    <p className="font-medium">Seleziona "Installa app" o "Aggiungi a Home"</p>
                    <p className="text-sm text-muted-foreground">
                      L'opzione potrebbe variare in base al browser
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Desktop without prompt */}
          {!isIOS && !isAndroid && !deferredPrompt && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 text-blue-600 bg-blue-50 dark:bg-blue-950/30 p-3 rounded-lg">
                <Monitor className="w-5 h-5 flex-shrink-0" />
                <p className="text-sm">Su desktop, cerca l'icona di installazione nella barra degli indirizzi</p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4">
                  <Monitor className="w-8 h-8 mb-2 text-muted-foreground" />
                  <h4 className="font-medium">Desktop</h4>
                  <p className="text-xs text-muted-foreground">Esperienza completa con tutte le funzionalità</p>
                </Card>
                <Card className="p-4">
                  <Tablet className="w-8 h-8 mb-2 text-muted-foreground" />
                  <h4 className="font-medium">Tablet</h4>
                  <p className="text-xs text-muted-foreground">Ottimizzato per schermi touch</p>
                </Card>
                <Card className="p-4">
                  <Smartphone className="w-8 h-8 mb-2 text-muted-foreground" />
                  <h4 className="font-medium">Mobile</h4>
                  <p className="text-xs text-muted-foreground">Accesso rapido ovunque ti trovi</p>
                </Card>
              </div>
            </div>
          )}

          {/* Features */}
          <div className="border-t pt-6">
            <h3 className="font-semibold mb-4">Vantaggi dell'app installata</h3>
            <div className="grid gap-3">
              <div className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-primary" />
                <span className="text-sm">Accesso immediato dalla schermata Home</span>
              </div>
              <div className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-primary" />
                <span className="text-sm">Notifiche push in tempo reale</span>
              </div>
              <div className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-primary" />
                <span className="text-sm">Esperienza a schermo intero</span>
              </div>
              <div className="flex items-center gap-3">
                <ArrowRight className="w-4 h-4 text-primary" />
                <span className="text-sm">Funzionamento offline per alcune funzioni</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
