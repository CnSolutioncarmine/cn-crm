import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, X, Smartphone, Zap, WifiOff, Bell } from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';

interface InstallPromptProps {
  onDismiss?: () => void;
  variant?: 'banner' | 'card' | 'modal';
}

export const InstallPrompt: React.FC<InstallPromptProps> = ({ 
  onDismiss,
  variant = 'banner' 
}) => {
  const { isInstallable, isInstalled, install } = usePWA();

  const handleInstall = async () => {
    const success = await install();
    if (success) {
      onDismiss?.();
    }
  };

  // Don't show if already installed or not installable
  if (isInstalled || !isInstallable) return null;

  if (variant === 'banner') {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-50 animate-in slide-in-from-bottom-4">
        <Card className="bg-primary text-primary-foreground shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <Smartphone className="h-8 w-8" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">Installa CN CRM</p>
                <p className="text-xs opacity-90">Accesso rapido dalla home</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleInstall}
                  className="whitespace-nowrap"
                >
                  <Download className="h-4 w-4 mr-1" />
                  Installa
                </Button>
                {onDismiss && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={onDismiss}
                    className="h-8 w-8 text-primary-foreground/70 hover:text-primary-foreground"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-primary/10">
              <Smartphone className="h-8 w-8 text-primary" />
            </div>
            
            <div>
              <h3 className="font-semibold text-lg">Installa l'App</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Aggiungi CN CRM alla schermata home per un accesso più veloce
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4">
              <div className="text-center">
                <Zap className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-xs text-muted-foreground">Più veloce</p>
              </div>
              <div className="text-center">
                <WifiOff className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-xs text-muted-foreground">Offline</p>
              </div>
              <div className="text-center">
                <Bell className="h-5 w-5 mx-auto text-primary mb-1" />
                <p className="text-xs text-muted-foreground">Notifiche</p>
              </div>
            </div>

            <Button onClick={handleInstall} className="w-full">
              <Download className="h-4 w-4 mr-2" />
              Installa App
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
};
