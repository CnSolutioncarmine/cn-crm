import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Download,
  Smartphone,
  Zap,
  WifiOff,
  Bell,
  CheckCircle,
  Share,
  Plus,
  ArrowLeft,
  MapPin,
  Apple,
} from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';
import { NotificationSettings } from '@/components/pwa/NotificationSettings';

const InstallApp: React.FC = () => {
  const navigate = useNavigate();
  const { isInstallable, isInstalled, install } = usePWA();

  const handleInstall = async () => {
    await install();
  };

  // Detect iOS for manual install instructions
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
      <div className="container max-w-lg mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-xl font-semibold">Installa App</h1>
        </div>

        {/* App Info */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-24 w-24 rounded-3xl bg-primary mb-4">
            <img src="/pwa-192x192.svg" alt="CN CRM" className="h-16 w-16" />
          </div>
          <h2 className="text-2xl font-bold">CN CRM</h2>
          <p className="text-muted-foreground">CN SOLUTION SRL</p>
        </div>

        {/* Installation Status */}
        {isInstalled ? (
          <Card className="mb-6 border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800">
            <CardContent className="p-6 text-center">
              <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-3" />
              <h3 className="font-semibold text-lg text-green-800 dark:text-green-200">
                App Installata!
              </h3>
              <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                Puoi aprire CN CRM dalla schermata home
              </p>
            </CardContent>
          </Card>
        ) : isInstallable ? (
          <Card className="mb-6">
            <CardContent className="p-6 text-center">
              <Button size="lg" onClick={handleInstall} className="w-full h-14 text-lg">
                <Download className="h-5 w-5 mr-2" />
                Installa App
              </Button>
              <p className="text-xs text-muted-foreground mt-3">
                L'app verrà aggiunta alla schermata home
              </p>
            </CardContent>
          </Card>
        ) : isIOS && isSafari ? (
          // iOS Safari manual install instructions
          <Card className="mb-6">
            <CardContent className="p-6">
              <h3 className="font-semibold mb-4">Come installare su iPhone/iPad:</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                    1
                  </div>
                  <div>
                    <p className="font-medium">Tocca il pulsante Condividi</p>
                    <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                      <Share className="h-5 w-5" />
                      <span className="text-sm">in basso nella barra di Safari</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                    2
                  </div>
                  <div>
                    <p className="font-medium">Scorri e tocca "Aggiungi a Home"</p>
                    <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                      <Plus className="h-5 w-5" />
                      <span className="text-sm">Add to Home Screen</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                    3
                  </div>
                  <div>
                    <p className="font-medium">Tocca "Aggiungi"</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      L'app apparirà sulla schermata home
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-6">
            <CardContent className="p-6 text-center">
              <Smartphone className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                Apri questa pagina nel browser del tuo dispositivo mobile per installare l'app
              </p>
            </CardContent>
          </Card>
        )}

        {/* Features */}
        <div className="grid grid-cols-1 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Zap className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h4 className="font-medium">Accesso Veloce</h4>
                <p className="text-sm text-muted-foreground">
                  Apri l'app direttamente dalla home screen
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <WifiOff className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <h4 className="font-medium">Funziona Offline</h4>
                <p className="text-sm text-muted-foreground">
                  Continua a lavorare anche senza connessione
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center gap-4">
              <div className="flex-shrink-0 h-12 w-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <Bell className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h4 className="font-medium">Notifiche Push</h4>
                <p className="text-sm text-muted-foreground">
                  Ricevi aggiornamenti in tempo reale
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Notification Settings */}
        <NotificationSettings />

        {/* App nativa (Capacitor) — distribuzione interna */}
        <Card className="mt-6 border-primary/30">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <MapPin className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Versione nativa CN Tecnico</h3>
                <p className="text-sm text-muted-foreground">
                  GPS in background + apertura automatica intervento a 50m dal cliente
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-muted p-3 text-sm space-y-2">
              <p className="font-medium">Cosa offre in più rispetto alla web app:</p>
              <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                <li>Geofence 50m con app chiusa o schermo bloccato</li>
                <li>Notifica all'arrivo dal cliente con apertura automatica del ticket</li>
                <li>Notifiche push native (FCM / APNs) anche con app non in primo piano</li>
                <li>Accesso pieno a fotocamera, sensori, file</li>
              </ul>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Smartphone className="h-4 w-4 text-green-600" />
                  <span className="font-medium text-sm">Android</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Scarica l'APK firmato e installalo (richiede l'attivazione di
                  "Origini sconosciute" per CN Solution). Ti chiederemo i permessi
                  GPS sempre attivi e notifiche al primo avvio.
                </p>
                <Button variant="outline" size="sm" className="mt-2 w-full" disabled>
                  <Download className="h-4 w-4 mr-2" />
                  APK in arrivo (richiedi al responsabile)
                </Button>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <Apple className="h-4 w-4" />
                  <span className="font-medium text-sm">iPhone / iPad</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Distribuzione tramite TestFlight (invito via email aziendale).
                  Richiede iOS 14+ e accettazione dei permessi "Posizione: sempre".
                </p>
                <Button variant="outline" size="sm" className="mt-2 w-full" disabled>
                  <Apple className="h-4 w-4 mr-2" />
                  Invito TestFlight su richiesta
                </Button>
              </div>
            </div>

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              L'app non è pubblicata su Google Play / App Store: è uso interno
              CN Solution. Per ricevere il link di installazione contatta il
              responsabile tecnico.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default InstallApp;
