import React from 'react';
import { Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useChatNotificationContextOptional } from '@/contexts/ChatNotificationContext';
import { cn } from '@/lib/utils';

interface ChatNotificationBadgeProps {
  className?: string;
  showSettings?: boolean;
}

export function ChatNotificationBadge({ 
  className,
  showSettings = true,
}: ChatNotificationBadgeProps) {
  const notifications = useChatNotificationContextOptional();
  const [soundEnabled, setSoundEnabled] = React.useState(true);
  const [browserEnabled, setBrowserEnabled] = React.useState(true);

  if (!notifications) {
    return null;
  }

  const { unreadCount, hasPermission, requestPermission, markAllAsRead } = notifications;

  const handleEnableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      return;
    }
    if (Notification.permission === 'denied') {
      // Browser blocked — user must manually re-enable in browser settings
      alert('Le notifiche sono state bloccate dal browser. Per riattivarle, clicca sull\'icona del lucchetto nella barra degli indirizzi e consenti le notifiche.');
      return;
    }
    if (!hasPermission) {
      try {
        const granted = await requestPermission();
        if (granted) {
          setBrowserEnabled(true);
        }
      } catch {
        alert('Impossibile richiedere i permessi di notifica. Verifica che il sito non sia in un iframe o che il browser supporti le notifiche.');
      }
    } else {
      setBrowserEnabled(!browserEnabled);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative", className)}
        >
          {hasPermission && browserEnabled ? (
            <Bell className="h-5 w-5" />
          ) : (
            <BellOff className="h-5 w-5 text-muted-foreground" />
          )}
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 min-w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      {showSettings && (
        <PopoverContent className="w-72" align="end">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium">Notifiche Chat</h4>
              {unreadCount > 0 && (
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={markAllAsRead}
                >
                  Segna tutte lette
                </Button>
              )}
            </div>

            <div className="space-y-3">
              {/* Browser notifications */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="browser-notif" className="text-sm">
                    Notifiche browser
                  </Label>
                </div>
                <Switch
                  id="browser-notif"
                  checked={hasPermission && browserEnabled}
                  onCheckedChange={handleEnableBrowserNotifications}
                />
              </div>
              
              {!hasPermission && (
                <p className="text-xs text-muted-foreground">
                  Clicca per abilitare le notifiche del browser
                </p>
              )}

              {/* Sound notifications */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-muted-foreground" />
                  )}
                  <Label htmlFor="sound-notif" className="text-sm">
                    Suono notifica
                  </Label>
                </div>
                <Switch
                  id="sound-notif"
                  checked={soundEnabled}
                  onCheckedChange={setSoundEnabled}
                />
              </div>
            </div>

            {unreadCount > 0 && (
              <div className="pt-2 border-t">
                <p className="text-sm text-muted-foreground">
                  {unreadCount} messaggi non letti
                </p>
              </div>
            )}
          </div>
        </PopoverContent>
      )}
    </Popover>
  );
}
