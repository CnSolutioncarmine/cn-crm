import { useState, useEffect } from 'react';
import { 
  Settings, 
  Bell, 
  Eye, 
  Share2, 
  Vibrate, 
  HardDrive,
  Smartphone,
  CheckCircle,
  XCircle,
  RefreshCw
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAdvancedPWA } from '@/hooks/useAdvancedPWA';
import { usePWA } from '@/hooks/usePWA';
import { WakeLockToggle } from './WakeLockToggle';
import { DeviceStatusCard } from './DeviceStatusCard';
import { NotificationSettings } from './NotificationSettings';

interface AdvancedPWASettingsProps {
  className?: string;
}

export function AdvancedPWASettings({ className = '' }: AdvancedPWASettingsProps) {
  const advancedPWA = useAdvancedPWA();
  const pwa = usePWA();
  const [isRequestingStorage, setIsRequestingStorage] = useState(false);

  const handleRequestPersistentStorage = async () => {
    setIsRequestingStorage(true);
    try {
      const granted = await advancedPWA.requestPersistentStorage();
      if (granted) {
        toast.success('Storage persistente attivato');
        advancedPWA.vibrateSuccess();
      } else {
        toast.info('Richiesta storage persistente non concessa');
      }
    } catch (err) {
      toast.error('Errore nella richiesta storage');
    } finally {
      setIsRequestingStorage(false);
    }
  };

  const handleTestVibration = () => {
    advancedPWA.vibrateNotification();
    toast.success('Vibrazione inviata');
  };

  const FeatureSupport = ({ supported, label }: { supported: boolean; label: string }) => (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm">{label}</span>
      {supported ? (
        <Badge variant="default" className="gap-1 bg-green-500">
          <CheckCircle className="h-3 w-3" /> Supportato
        </Badge>
      ) : (
        <Badge variant="outline" className="gap-1 text-muted-foreground">
          <XCircle className="h-3 w-3" /> Non disponibile
        </Badge>
      )}
    </div>
  );

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Device Status */}
      <DeviceStatusCard />

      {/* Installation Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Smartphone className="h-5 w-5" />
            Stato App
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">App installata</span>
            {pwa.isInstalled ? (
              <Badge variant="default" className="gap-1 bg-green-500">
                <CheckCircle className="h-3 w-3" /> Installata
              </Badge>
            ) : (
              <Badge variant="outline">Non installata</Badge>
            )}
          </div>
          
          {pwa.isUpdateAvailable && (
            <div className="flex items-center justify-between p-2 bg-primary/10 rounded-lg">
              <span className="text-sm text-primary">Aggiornamento disponibile</span>
              <Button size="sm" onClick={pwa.update}>
                <RefreshCw className="h-4 w-4 mr-1" /> Aggiorna
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Wake Lock */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-5 w-5" />
            Schermo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <WakeLockToggle showDescription />
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-5 w-5" />
            Notifiche
          </CardTitle>
        </CardHeader>
        <CardContent>
          <NotificationSettings />
        </CardContent>
      </Card>

      {/* Vibration */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Vibrate className="h-5 w-5" />
            Feedback Tattile
          </CardTitle>
          <CardDescription>
            Vibrazione per azioni e notifiche
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <FeatureSupport supported={advancedPWA.vibrationSupported} label="Vibrazione" />
          {advancedPWA.vibrationSupported && (
            <Button variant="outline" onClick={handleTestVibration} className="w-full">
              Testa vibrazione
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Storage */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <HardDrive className="h-5 w-5" />
            Storage Persistente
          </CardTitle>
          <CardDescription>
            Impedisce la cancellazione automatica dei dati offline
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">Storage persistente</span>
            {advancedPWA.persistentStorageGranted ? (
              <Badge variant="default" className="gap-1 bg-green-500">
                <CheckCircle className="h-3 w-3" /> Attivo
              </Badge>
            ) : (
              <Badge variant="outline">Non attivo</Badge>
            )}
          </div>
          
          {!advancedPWA.persistentStorageGranted && (
            <Button 
              variant="outline" 
              onClick={handleRequestPersistentStorage}
              disabled={isRequestingStorage}
              className="w-full"
            >
              {isRequestingStorage ? 'Richiesta in corso...' : 'Richiedi storage persistente'}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* API Support */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-5 w-5" />
            Funzionalità Supportate
          </CardTitle>
          <CardDescription>
            Verifica le API disponibili su questo dispositivo
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y">
          <FeatureSupport supported={advancedPWA.wakeLockSupported} label="Wake Lock (schermo acceso)" />
          <FeatureSupport supported={advancedPWA.shareSupported} label="Web Share API" />
          <FeatureSupport supported={advancedPWA.badgeSupported} label="Badging API" />
          <FeatureSupport supported={advancedPWA.vibrationSupported} label="Vibration API" />
          <FeatureSupport supported={'Notification' in window} label="Notifications API" />
          <FeatureSupport supported={'serviceWorker' in navigator} label="Service Worker" />
        </CardContent>
      </Card>
    </div>
  );
}
