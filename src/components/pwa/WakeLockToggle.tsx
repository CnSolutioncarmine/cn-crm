import { useState } from 'react';
import { Eye, EyeOff, Monitor, AlertCircle } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAdvancedPWA } from '@/hooks/useAdvancedPWA';

interface WakeLockToggleProps {
  className?: string;
  showDescription?: boolean;
}

export function WakeLockToggle({ className = '', showDescription = true }: WakeLockToggleProps) {
  const { wakeLockSupported, wakeLockActive, requestWakeLock, releaseWakeLock } = useAdvancedPWA();
  const [isToggling, setIsToggling] = useState(false);

  const handleToggle = async (enabled: boolean) => {
    setIsToggling(true);
    try {
      if (enabled) {
        await requestWakeLock();
      } else {
        await releaseWakeLock();
      }
    } finally {
      setIsToggling(false);
    }
  };

  if (!wakeLockSupported) {
    return (
      <Alert variant="default" className={className}>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          La funzione "Mantieni schermo acceso" non è supportata su questo dispositivo.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {wakeLockActive ? (
            <Eye className="h-5 w-5 text-primary" />
          ) : (
            <EyeOff className="h-5 w-5 text-muted-foreground" />
          )}
          <div>
            <Label htmlFor="wake-lock" className="text-sm font-medium">
              Mantieni schermo acceso
            </Label>
            {showDescription && (
              <p className="text-xs text-muted-foreground">
                Impedisce lo spegnimento automatico dello schermo
              </p>
            )}
          </div>
        </div>
        <Switch
          id="wake-lock"
          checked={wakeLockActive}
          onCheckedChange={handleToggle}
          disabled={isToggling}
        />
      </div>

      {wakeLockActive && (
        <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-2 rounded-lg">
          <Monitor className="h-4 w-4" />
          <span>Lo schermo rimarrà acceso. Disattiva quando non necessario per risparmiare batteria.</span>
        </div>
      )}
    </div>
  );
}
