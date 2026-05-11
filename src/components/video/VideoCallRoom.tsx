import { useEffect, useRef, useState } from 'react';
import { X, Loader2, PhoneOff, Wifi, WifiOff, Phone, Copy, Check, AlertTriangle, ShieldAlert, Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { VideoCallControls } from './VideoCallControls';
import { useTwilioVideoCall, VideoCallStatus, IceState, VideoCallError } from '@/hooks/useTwilioVideoCall';
import { cn } from '@/lib/utils';

interface VideoCallRoomProps {
  roomId: string;
  conversationId: string;
  isInitiator: boolean;
  onClose: () => void;
  onCallEnded?: () => void;
}

// Progressive connection status messages
const getConnectionProgress = (elapsed: number): string => {
  if (elapsed < 5) return 'Connessione in corso...';
  if (elapsed < 10) return 'Verifica rete...';
  if (elapsed < 15) return 'Tentativo relay TURN...';
  if (elapsed < 20) return 'Ultimo tentativo...';
  return 'Connessione lenta...';
};

export function VideoCallRoom({
  roomId,
  conversationId,
  isInitiator,
  onClose,
  onCallEnded,
}: VideoCallRoomProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [connectionElapsed, setConnectionElapsed] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const {
    status,
    iceState,
    localStream,
    remoteStream,
    isAudioEnabled,
    isVideoEnabled,
    errorDetails,
    toggleAudio,
    toggleVideo,
    startCall,
    endCall,
    retryWithAudioOnly,
  } = useTwilioVideoCall({
    roomId,
    isInitiator,
    onDisconnect: () => {
      onCallEnded?.();
    },
    onError: (error) => {
      console.error('Video call error:', error);
    },
  });

  // Start call on mount
  useEffect(() => {
    if (!hasStarted) {
      setHasStarted(true);
      startCall();
    }
  }, [hasStarted, startCall]);

  // Track connection time for progressive messages
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    
    if (status === 'connecting' || status === 'waiting') {
      setConnectionElapsed(0);
      interval = setInterval(() => {
        setConnectionElapsed(prev => prev + 1);
      }, 1000);
    } else {
      setConnectionElapsed(0);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status]);

  // Set local video stream
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Set remote video stream
  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const handleEndCall = () => {
    endCall();
    onClose();
  };

  const handleCopyLink = async () => {
    const link = window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback
      const el = document.createElement('input');
      el.value = link;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const getStatusMessage = (status: VideoCallStatus, iceState: IceState, elapsed: number) => {
    switch (status) {
      case 'connecting':
        return getConnectionProgress(elapsed);
      case 'waiting':
        return 'In attesa del cliente...';
      case 'connected':
        return 'Connesso';
      case 'disconnected':
        return 'Chiamata terminata';
      case 'network_blocked':
        return 'Rete non compatibile';
      case 'codec_error':
        return 'Errore codec video';
      case 'permission_denied':
        return 'Permessi negati';
      case 'error':
        return errorDetails?.message || 'Errore di connessione';
      default:
        return 'Inizializzazione...';
    }
  };

  const getIceIndicator = (iceState: IceState) => {
    switch (iceState) {
      case 'checking':
        return <Loader2 className="h-4 w-4 animate-spin text-yellow-400" />;
      case 'connected':
        return <Wifi className="h-4 w-4 text-green-400" />;
      case 'failed':
      case 'disconnected':
        return <WifiOff className="h-4 w-4 text-red-400" />;
      default:
        return <Loader2 className="h-4 w-4 animate-spin" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/60 to-transparent">
        <div className="flex items-center gap-2 text-white">
          {status === 'connected' ? (
            <Wifi className="h-4 w-4 text-green-400" />
          ) : status === 'error' || status === 'network_blocked' ? (
            <WifiOff className="h-4 w-4 text-red-400" />
          ) : (
            getIceIndicator(iceState)
          )}
          <span className="text-sm font-medium">
            {getStatusMessage(status, iceState, connectionElapsed)}
          </span>
          {/* ICE state debug info */}
          {(status === 'connecting' || status === 'waiting') && iceState !== 'new' && (
            <span className="text-xs opacity-60 ml-2">
              (ICE: {iceState})
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleEndCall}
          className="text-white hover:bg-white/20"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Remote Video (Full Screen) */}
      <div className="flex-1 relative">
        {remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center text-white max-w-md px-4">
              {/* Network Blocked State */}
              {status === 'network_blocked' && (
                <>
                  <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-warning" />
                  <p className="text-lg font-medium mb-2">Rete non compatibile</p>
                  <p className="text-sm opacity-80 mb-6">
                    La tua rete aziendale blocca le videochiamate WebRTC. 
                    Puoi provare queste alternative:
                  </p>
                  <div className="flex flex-col gap-3">
                    <Button
                      onClick={retryWithAudioOnly}
                      className="gap-2"
                      variant="secondary"
                    >
                      <Phone className="h-4 w-4" />
                      Prova solo audio
                    </Button>
                    <Button
                      onClick={handleCopyLink}
                      variant="outline"
                      className="gap-2 bg-white/10 border-white/20 text-white hover:bg-white/20"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-4 w-4" />
                          Copiato!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          Copia link per 4G/altra rete
                        </>
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={handleEndCall}
                      className="text-white/70 hover:text-white"
                    >
                      Torna alla chat
                    </Button>
                  </div>
                  <p className="text-xs opacity-60 mt-4">
                    Consiglio: Disattiva il WiFi e usa la connessione dati (4G/5G)
                  </p>
                </>
              )}

              {/* Connecting/Waiting State */}
              {(status === 'connecting' || status === 'waiting') && (
                <>
                  <Loader2 className="h-12 w-12 animate-spin mx-auto mb-4 opacity-60" />
                  <p className="text-lg opacity-80">
                    {status === 'waiting'
                      ? 'In attesa che il cliente si connetta...' 
                      : getConnectionProgress(connectionElapsed)}
                  </p>
                  {status === 'waiting' && (
                    <p className="text-sm opacity-60 mt-2">
                      L'invito è stato inviato nella chat
                    </p>
                  )}
                  {/* Show TURN info if taking long */}
                  {connectionElapsed >= 10 && (
                    <p className="text-xs opacity-50 mt-4">
                      Utilizzo server relay TURN per aggirare firewall...
                    </p>
                  )}
                </>
              )}

              {/* Permission Denied State */}
              {status === 'permission_denied' && (
                <>
                  <ShieldAlert className="h-12 w-12 mx-auto mb-4 text-warning" />
                  <p className="text-lg font-medium mb-2">Permessi negati</p>
                  <p className="text-sm opacity-80 mb-4">
                    Abilita l'accesso a fotocamera e microfono nelle impostazioni del browser.
                  </p>
                  <div className="flex flex-col gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => setHasStarted(false)}
                    >
                      Riprova
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={handleEndCall}
                      className="text-white/70 hover:text-white"
                    >
                      Torna alla chat
                    </Button>
                  </div>
                </>
              )}

              {/* Codec Error State */}
              {status === 'codec_error' && (
                <>
                  <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-warning" />
                  <p className="text-lg font-medium mb-2">Incompatibilità browser</p>
                  <p className="text-sm opacity-80 mb-4">
                    Il tuo browser potrebbe non supportare la videochiamata. Prova:
                  </p>
                  <div className="flex flex-col gap-3">
                    <Button
                      onClick={retryWithAudioOnly}
                      className="gap-2"
                      variant="secondary"
                    >
                      <Mic className="h-4 w-4" />
                      Solo audio
                    </Button>
                    <Button
                      onClick={handleCopyLink}
                      variant="outline"
                      className="gap-2 bg-white/10 border-white/20 text-white hover:bg-white/20"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="h-4 w-4" />
                          Copiato!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          Apri in altro browser
                        </>
                      )}
                    </Button>
                  </div>
                  {errorDetails?.code && (
                    <p className="text-xs opacity-50 mt-4">
                      Codice: {errorDetails.code}
                    </p>
                  )}
                </>
              )}

              {/* Generic Error State */}
              {status === 'error' && (
                <>
                  <PhoneOff className="h-12 w-12 mx-auto mb-4 text-destructive" />
                  <p className="text-lg opacity-80 mb-2">
                    {errorDetails?.message || 'Errore di connessione'}
                  </p>
                  {errorDetails?.code && (
                    <p className="text-xs opacity-50 mb-4">
                      Codice: {errorDetails.code}
                    </p>
                  )}
                  <div className="flex flex-col gap-3">
                    <Button
                      variant="secondary"
                      onClick={() => setHasStarted(false)}
                    >
                      Riprova
                    </Button>
                    <Button
                      onClick={retryWithAudioOnly}
                      variant="outline"
                      className="gap-2 bg-white/10 border-white/20 text-white hover:bg-white/20"
                    >
                      <Mic className="h-4 w-4" />
                      Prova solo audio
                    </Button>
                  </div>
                </>
              )}

              {/* Disconnected State */}
              {status === 'disconnected' && (
                <>
                  <PhoneOff className="h-12 w-12 mx-auto mb-4 opacity-60" />
                  <p className="text-lg opacity-80">
                    Chiamata terminata
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        {/* Local Video (Picture-in-Picture) */}
        {localStream && (
          <div className={cn(
            "absolute bottom-24 right-4 w-32 h-44 rounded-lg overflow-hidden shadow-lg border-2 border-white/20",
            "sm:w-40 sm:h-56"
          )}>
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {!isVideoEnabled && (
              <div className="absolute inset-0 bg-gray-800 flex items-center justify-center">
                <span className="text-white text-xs">Video disattivato</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="absolute bottom-0 left-0 right-0 pb-8 pt-4 bg-gradient-to-t from-black/60 to-transparent">
        <VideoCallControls
          isAudioEnabled={isAudioEnabled}
          isVideoEnabled={isVideoEnabled}
          onToggleAudio={toggleAudio}
          onToggleVideo={toggleVideo}
          onEndCall={handleEndCall}
        />
      </div>
    </div>
  );
}
