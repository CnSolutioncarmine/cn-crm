import { Bell, BellOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCustomerPushNotifications } from '@/hooks/useCustomerPushNotifications';
import { cn } from '@/lib/utils';

interface CustomerNotificationSettingsProps {
  customerUserId: string;
  className?: string;
}

export function CustomerNotificationSettings({ 
  customerUserId, 
  className 
}: CustomerNotificationSettingsProps) {
  const { 
    isSupported, 
    isSubscribed, 
    isLoading, 
    permission,
    preferences,
    subscribe, 
    unsubscribe,
    updatePreferences,
  } = useCustomerPushNotifications(customerUserId);

  const handleToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe();
    }
  };

  if (!isSupported) {
    return (
      <Card className={cn("bg-muted/50", className)}>
        <CardContent className="py-4">
          <p className="text-sm text-muted-foreground">
            Le notifiche push non sono supportate su questo dispositivo.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (permission === 'denied') {
    return (
      <Card className={cn("bg-destructive/10 border-destructive/20", className)}>
        <CardContent className="py-4">
          <div className="flex items-center gap-3">
            <BellOff className="h-5 w-5 text-destructive" />
            <div>
              <p className="text-sm font-medium">Notifiche bloccate</p>
              <p className="text-xs text-muted-foreground">
                Abilita le notifiche nelle impostazioni del browser.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Notifiche Push</CardTitle>
          </div>
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Switch
              checked={isSubscribed}
              onCheckedChange={handleToggle}
              disabled={isLoading}
            />
          )}
        </div>
        <CardDescription>
          Ricevi aggiornamenti in tempo reale sul tuo dispositivo
        </CardDescription>
      </CardHeader>

      {isSubscribed && (
        <CardContent className="pt-0 space-y-3">
          <p className="text-xs font-medium text-muted-foreground mb-2">
            TIPI DI NOTIFICA
          </p>
          
          <div className="flex items-center justify-between">
            <Label htmlFor="ticket_updates" className="text-sm">
              Aggiornamenti ticket
            </Label>
            <Switch
              id="ticket_updates"
              checked={preferences.ticket_updates}
              onCheckedChange={(checked) => updatePreferences({ ticket_updates: checked })}
              disabled={isLoading}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="contract_expiry" className="text-sm">
              Scadenza contratti
            </Label>
            <Switch
              id="contract_expiry"
              checked={preferences.contract_expiry}
              onCheckedChange={(checked) => updatePreferences({ contract_expiry: checked })}
              disabled={isLoading}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="invoice_issued" className="text-sm">
              Nuove fatture
            </Label>
            <Switch
              id="invoice_issued"
              checked={preferences.invoice_issued}
              onCheckedChange={(checked) => updatePreferences({ invoice_issued: checked })}
              disabled={isLoading}
            />
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="ai_chat_response" className="text-sm">
              Risposte chat AI
            </Label>
            <Switch
              id="ai_chat_response"
              checked={preferences.ai_chat_response}
              onCheckedChange={(checked) => updatePreferences({ ai_chat_response: checked })}
              disabled={isLoading}
            />
          </div>
        </CardContent>
      )}
    </Card>
  );
}
