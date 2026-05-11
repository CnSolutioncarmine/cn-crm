import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, X } from 'lucide-react';
import { usePWA } from '@/hooks/usePWA';

interface UpdatePromptProps {
  onDismiss?: () => void;
}

export const UpdatePrompt: React.FC<UpdatePromptProps> = ({ onDismiss }) => {
  const { isUpdateAvailable, update } = usePWA();

  if (!isUpdateAvailable) return null;

  return (
    <div className="fixed top-4 left-4 right-4 z-50 animate-in slide-in-from-top-4">
      <Card className="bg-blue-600 text-white shadow-lg">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <RefreshCw className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">Aggiornamento disponibile</p>
              <p className="text-xs opacity-90">Nuove funzionalità pronte</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={update}
                className="whitespace-nowrap"
              >
                <RefreshCw className="h-4 w-4 mr-1" />
                Aggiorna
              </Button>
              {onDismiss && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={onDismiss}
                  className="h-8 w-8 text-white/70 hover:text-white"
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
};
