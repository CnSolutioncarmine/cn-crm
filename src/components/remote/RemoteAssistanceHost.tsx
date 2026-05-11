import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useRemoteAssistance } from '@/hooks/useRemoteAssistance';
import { RemotePointer } from './RemotePointer';
import { AnnotationCanvas } from './AnnotationCanvas';
import { Button } from '@/components/ui/button';
import { Monitor, X, Loader2, AlertTriangle, CheckCircle2, Smartphone } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RemoteAssistanceHostProps {
  sessionCode: string;
  operatorName?: string;
  onEnd?: () => void;
  className?: string;
}

// Detect iOS Safari
const isIOS = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

// Check if screen sharing is supported
const isScreenShareSupported = (): boolean => {
  return !!(navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices);
};

const CONNECTION_TIMEOUT_MS = 20000; // 20 seconds

export function RemoteAssistanceHost({
  sessionCode,
  operatorName = 'Operatore',
  onEnd,
  className,
}: RemoteAssistanceHostProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isIOSDevice] = useState(() => isIOS());
  const [canShareScreen] = useState(() => isScreenShareSupported());
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const {
    status,
    annotations,
    pointerPosition,
    isScreenSharing,
    startSession,
    endSession,
    shareScreen,
    stopScreenShare,
  } = useRemoteAssistance({
    sessionCode,
    role: 'customer',
    onDisconnect: onEnd,
    onError: (error) => {
      console.error('[RemoteAssistanceHost] Error:', error);
      setConnectionError(error.message || 'Errore di connessione');
    },
  });

  // Start session on mount with timeout
  useEffect(() => {
    console.log('[RemoteAssistanceHost] Starting session, iOS:', isIOSDevice, 'canShare:', canShareScreen);
    
    startSession();

    // Set connection timeout
    timeoutRef.current = setTimeout(() => {
      if (status === 'connecting') {
        console.warn('[RemoteAssistanceHost] Connection timeout');
        setConnectionError('Timeout connessione. Riprova o contatta l\'operatore via chat.');
      }
    }, CONNECTION_TIMEOUT_MS);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [startSession, isIOSDevice, canShareScreen]);

  // Clear timeout when connected
  useEffect(() => {
    if (status === 'connected' && timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      setConnectionError(null);
    }
  }, [status]);

  const handleEndSession = useCallback(() => {
    stopScreenShare();
    endSession();
    onEnd?.();
  }, [stopScreenShare, endSession, onEnd]);

  const handleRetry = useCallback(() => {
    setConnectionError(null);
    startSession();
  }, [startSession]);

  const isConnected = status === 'connected';
  const isConnecting = status === 'connecting';
  const hasError = status === 'error' || connectionError;

  if (!showOverlay) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setShowOverlay(true)}
        className="fixed bottom-4 right-4 z-[9999] gap-2 shadow-lg"
      >
        <div className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
        Assistenza remota
      </Button>
    );
  }

  return (
    <>
      {/* Full-screen overlay for pointer and annotations */}
      <div
        ref={containerRef}
        className={cn(
          'pointer-events-none fixed inset-0 z-[9997]',
          className
        )}
      >
        {/* Remote pointer */}
        {pointerPosition && isConnected && (
          <RemotePointer
            x={pointerPosition.x}
            y={pointerPosition.y}
            label={operatorName}
          />
        )}

        {/* Annotations */}
        <AnnotationCanvas
          annotations={annotations}
          containerRef={containerRef}
        />
      </div>

      {/* Control bar */}
      <div className="fixed left-1/2 top-4 z-[9999] -translate-x-1/2 transform">
        <div className="flex items-center gap-3 rounded-full border bg-background/95 px-4 py-2 shadow-lg backdrop-blur">
          {/* Status indicator */}
          <div className="flex items-center gap-2">
            <div className={cn(
              'h-2 w-2 rounded-full',
              isConnected ? 'bg-green-500' : isConnecting ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'
            )} />
            <span className="text-sm font-medium">
              {isConnecting && 'Connessione...'}
              {isConnected && !isScreenSharing && 'Connesso'}
              {isConnected && isScreenSharing && 'Schermo condiviso'}
            </span>
          </div>

          {/* Screen share button - only on supported browsers */}
          {isConnected && !isScreenSharing && canShareScreen && (
            <Button
              variant="default"
              size="sm"
              onClick={shareScreen}
              className="gap-2"
            >
              <Monitor className="h-4 w-4" />
              Condividi schermo
            </Button>
          )}

          {/* iOS/unsupported browser notice */}
          {isConnected && !canShareScreen && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Smartphone className="h-4 w-4" />
              <span>Modalità guidata attiva</span>
            </div>
          )}

          {isConnected && isScreenSharing && (
            <Button
              variant="outline"
              size="sm"
              onClick={stopScreenShare}
              className="gap-2"
            >
              <Monitor className="h-4 w-4" />
              Interrompi condivisione
            </Button>
          )}

          {/* Minimize button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowOverlay(false)}
            className="h-8 w-8 p-0"
            title="Riduci a icona"
          >
            <span className="text-lg">−</span>
          </Button>

          {/* End session button */}
          <Button
            variant="destructive"
            size="sm"
            onClick={handleEndSession}
            className="gap-2"
          >
            <X className="h-4 w-4" />
            Termina
          </Button>
        </div>
      </div>

      {/* Connecting overlay */}
      {isConnecting && !hasError && (
        <div className="fixed inset-0 z-[9996] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 rounded-lg bg-background p-8 shadow-xl max-w-sm mx-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <div className="text-center">
              <p className="font-medium">Connessione in corso...</p>
              <p className="text-sm text-muted-foreground">
                L'operatore sta avviando la sessione di assistenza
              </p>
              {isIOSDevice && (
                <p className="text-xs text-muted-foreground mt-2">
                  Su iPhone la condivisione schermo non è disponibile, ma l'operatore potrà guidarti tramite annotazioni
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {hasError && (
        <div className="fixed inset-0 z-[9996] flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4 rounded-lg bg-background p-8 shadow-xl max-w-sm mx-4">
            <AlertTriangle className="h-12 w-12 text-destructive" />
            <div className="text-center">
              <p className="font-medium text-destructive">Connessione fallita</p>
              <p className="text-sm text-muted-foreground mt-1">
                {connectionError || 'Si è verificato un errore. Riprova.'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleEndSession}>
                Chiudi
              </Button>
              <Button onClick={handleRetry}>
                Riprova
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Connected success toast (shows briefly) */}
      {isConnected && !canShareScreen && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[9998] animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-2 rounded-lg bg-green-500/90 px-4 py-2 text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-sm font-medium">
              Connesso! L'operatore può guidarti tramite indicazioni visive.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
