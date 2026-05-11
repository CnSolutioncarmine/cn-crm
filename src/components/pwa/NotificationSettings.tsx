import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Bell, BellOff, AlertCircle, CheckCircle } from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';
import { useToast } from '@/hooks/use-toast';

const NOTIFICATION_PREFS_KEY = 'cn_notification_prefs';

interface NotificationPrefs {
  syncComplete: boolean;
  ticketUpdates: boolean;
  newAssignments: boolean;
}

const defaultPrefs: NotificationPrefs = {
  syncComplete: true,
  ticketUpdates: true,
  newAssignments: true,
};

export const NotificationSettings: React.FC = () => {
  const { requestNotificationPermission, getNotificationPermission, showNotification } = usePWA();
  const { toast } = useToast();
  
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs);
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    setPermission(getNotificationPermission());
    
    // Load saved preferences
    const saved = localStorage.getItem(NOTIFICATION_PREFS_KEY);
    if (saved) {
      try {
        setPrefs(JSON.parse(saved));
      } catch (e) {
        console.error('Error loading notification prefs:', e);
      }
    }
  }, [getNotificationPermission]);

  const handleRequestPermission = async () => {
    setIsRequesting(true);
    try {
      const result = await requestNotificationPermission();
      setPermission(result);
      
      if (result === 'granted') {
        toast({
          title: "Notifiche attivate",
          description: "Riceverai notifiche per aggiornamenti importanti",
        });
        
        // Send test notification
        await showNotification("Notifiche attive!", {
          body: "Riceverai aggiornamenti su sincronizzazioni e ticket",
          tag: "test-notification",
        });
      } else if (result === 'denied') {
        toast({
          title: "Notifiche bloccate",
          description: "Puoi abilitarle dalle impostazioni del browser",
          variant: "destructive",
        });
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const updatePref = (key: keyof NotificationPrefs, value: boolean) => {
    const newPrefs = { ...prefs, [key]: value };
    setPrefs(newPrefs);
    localStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(newPrefs));
  };

  const PermissionStatus = () => {
    if (permission === 'unsupported') {
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <AlertCircle className="h-4 w-4" />
          Browser non supporta le notifiche
        </div>
      );
    }

    if (permission === 'granted') {
      return (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle className="h-4 w-4" />
          Notifiche attive
        </div>
      );
    }

    if (permission === 'denied') {
      return (
        <div className="flex items-center gap-2 text-sm text-destructive">
          <BellOff className="h-4 w-4" />
          Notifiche bloccate
        </div>
      );
    }

    return (
      <Button onClick={handleRequestPermission} disabled={isRequesting}>
        <Bell className="h-4 w-4 mr-2" />
        {isRequesting ? 'Richiesta in corso...' : 'Attiva notifiche'}
      </Button>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Notifiche Push
          </CardTitle>
          <PermissionStatus />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {permission === 'granted' && (
          <>
            <div className="flex items-center justify-between">
              <Label htmlFor="sync-complete" className="flex-1">
                <span className="font-medium">Sincronizzazione completata</span>
                <p className="text-xs text-muted-foreground">
                  Notifica quando i dati offline vengono sincronizzati
                </p>
              </Label>
              <Switch
                id="sync-complete"
                checked={prefs.syncComplete}
                onCheckedChange={(v) => updatePref('syncComplete', v)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="ticket-updates" className="flex-1">
                <span className="font-medium">Aggiornamenti ticket</span>
                <p className="text-xs text-muted-foreground">
                  Notifica quando un ticket viene modificato
                </p>
              </Label>
              <Switch
                id="ticket-updates"
                checked={prefs.ticketUpdates}
                onCheckedChange={(v) => updatePref('ticketUpdates', v)}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="new-assignments" className="flex-1">
                <span className="font-medium">Nuove assegnazioni</span>
                <p className="text-xs text-muted-foreground">
                  Notifica quando ti viene assegnato un ticket
                </p>
              </Label>
              <Switch
                id="new-assignments"
                checked={prefs.newAssignments}
                onCheckedChange={(v) => updatePref('newAssignments', v)}
              />
            </div>
          </>
        )}

        {permission === 'denied' && (
          <div className="p-4 bg-muted rounded-lg text-sm">
            <p className="font-medium mb-2">Come abilitare le notifiche:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Clicca sull'icona lucchetto nella barra degli indirizzi</li>
              <li>Trova "Notifiche" nelle impostazioni del sito</li>
              <li>Cambia l'impostazione in "Consenti"</li>
              <li>Ricarica la pagina</li>
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
