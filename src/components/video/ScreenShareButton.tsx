import React, { useState, useCallback } from 'react';
import { Monitor, MonitorOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ScreenShareButtonProps {
  onStreamStart: (stream: MediaStream) => void;
  onStreamEnd: () => void;
  disabled?: boolean;
  className?: string;
}

export function ScreenShareButton({
  onStreamStart,
  onStreamEnd,
  disabled,
  className,
}: ScreenShareButtonProps) {
  const [isSharing, setIsSharing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const { toast } = useToast();

  const startScreenShare = useCallback(async () => {
    setIsLoading(true);
    
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      // Handle when user stops sharing via browser UI
      displayStream.getVideoTracks()[0].onended = () => {
        setIsSharing(false);
        setStream(null);
        onStreamEnd();
      };

      setStream(displayStream);
      setIsSharing(true);
      onStreamStart(displayStream);

      toast({
        title: 'Condivisione schermo attiva',
        description: 'L\'operatore può ora vedere il tuo schermo',
      });
    } catch (error: any) {
      console.error('Screen share error:', error);
      
      // Don't show error if user cancelled
      if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
        toast({
          title: 'Errore condivisione',
          description: 'Impossibile avviare la condivisione schermo',
          variant: 'destructive',
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [onStreamStart, onStreamEnd, toast]);

  const stopScreenShare = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsSharing(false);
    onStreamEnd();
    
    toast({
      title: 'Condivisione terminata',
      description: 'La condivisione dello schermo è stata interrotta',
    });
  }, [stream, onStreamEnd, toast]);

  const handleClick = () => {
    if (isSharing) {
      stopScreenShare();
    } else {
      startScreenShare();
    }
  };

  // Check if screen sharing is supported
  const isSupported = 'getDisplayMedia' in navigator.mediaDevices;

  if (!isSupported) {
    return null;
  }

  return (
    <Button
      variant={isSharing ? 'destructive' : 'outline'}
      size="sm"
      onClick={handleClick}
      disabled={disabled || isLoading}
      className={cn("gap-2", className)}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isSharing ? (
        <MonitorOff className="h-4 w-4" />
      ) : (
        <Monitor className="h-4 w-4" />
      )}
      {isSharing ? 'Interrompi condivisione' : 'Condividi schermo'}
    </Button>
  );
}

// Component for requesting screen share from customer (displayed as a message)
interface ScreenShareRequestProps {
  onAccept: () => void;
  onDecline: () => void;
}

export function ScreenShareRequest({ onAccept, onDecline }: ScreenShareRequestProps) {
  return (
    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <Monitor className="h-5 w-5 text-blue-600" />
        <span className="font-medium">Richiesta condivisione schermo</span>
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        L'operatore ha richiesto di vedere il tuo schermo per aiutarti meglio.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onAccept}>
          <Monitor className="h-4 w-4 mr-1" />
          Condividi schermo
        </Button>
        <Button size="sm" variant="outline" onClick={onDecline}>
          Rifiuta
        </Button>
      </div>
    </div>
  );
}
