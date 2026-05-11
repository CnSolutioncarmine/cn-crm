import React, { useEffect } from 'react';
import { Bell, BellOff, Loader2, AlertCircle } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface PushNotificationToggleProps {
  className?: string;
  showLabel?: boolean;
}

export function PushNotificationToggle({ className, showLabel = true }: PushNotificationToggleProps) {
  const { isSupported, isSubscribed, isLoading, permission, error, subscribe, unsubscribe } = usePushNotifications();

  // Surface errors to the user as toasts so they understand what went wrong
  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const handleToggle = async () => {
    if (isSubscribed) {
      const ok = await unsubscribe();
      if (ok) toast.success('Notifiche disattivate');
    } else {
      const ok = await subscribe();
      if (ok) toast.success('Notifiche attivate');
    }
  };

  if (!isSupported) {
    return (
      <div className={cn("flex items-center gap-2 text-muted-foreground text-sm", className)}>
        <AlertCircle className="w-4 h-4" />
        <span>Notifiche push non supportate</span>
      </div>
    );
  }

  if (permission === 'denied') {
    return (
      <div className={cn("flex items-center gap-2 text-destructive text-sm", className)}>
        <BellOff className="w-4 h-4" />
        <span>Notifiche bloccate dal browser</span>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {showLabel && (
        <Label htmlFor="push-toggle" className="flex items-center gap-2 cursor-pointer">
          {isSubscribed ? (
            <Bell className="w-4 h-4 text-primary" />
          ) : (
            <BellOff className="w-4 h-4 text-muted-foreground" />
          )}
          <span>Notifiche push</span>
        </Label>
      )}
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Switch
          id="push-toggle"
          checked={isSubscribed}
          onCheckedChange={handleToggle}
        />
      )}
    </div>
  );
}

export function PushNotificationButton({ className }: { className?: string }) {
  const { isSupported, isSubscribed, isLoading, permission, error, subscribe, unsubscribe } = usePushNotifications();

  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  const handleClick = async () => {
    if (isSubscribed) {
      const ok = await unsubscribe();
      if (ok) toast.success('Notifiche disattivate');
    } else {
      const ok = await subscribe();
      if (ok) toast.success('Notifiche attivate');
    }
  };

  if (!isSupported || permission === 'denied') {
    return null;
  }

  return (
    <Button
      variant={isSubscribed ? "secondary" : "outline"}
      size="sm"
      onClick={handleClick}
      disabled={isLoading}
      className={className}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
      ) : isSubscribed ? (
        <Bell className="w-4 h-4 mr-2" />
      ) : (
        <BellOff className="w-4 h-4 mr-2" />
      )}
      {isSubscribed ? 'Notifiche attive' : 'Attiva notifiche'}
    </Button>
  );
}
