import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface JitsiMeetRoomProps {
  roomId: string;
  displayName?: string;
  audioOnly?: boolean;
  onClose: () => void;
}

function buildJitsiUrl(roomId: string, displayName: string, audioOnly: boolean): string {
  const params = [
    'config.prejoinPageEnabled=false',
    'config.prejoinConfig.enabled=false',
    'config.prejoinConfig.preCallTestEnabled=false',
    'config.disablePrejoinExternalUrls=true',
    'config.lobbyModeEnabled=false',
    'config.enableLobbyChat=false',
    'config.requireDisplayName=false',
    'config.disableDeepLinking=true',
    'config.deeplinking.disabled=true',
    'config.hideConferenceSubject=true',
    'config.disableInviteFunctions=true',
    'config.enableInsecureRoomNameWarning=false',
    'config.disableThirdPartyRequests=true',
    'config.disableUnsupportedBrowser=true',
    'config.noticeMessage=',
    'config.startWithAudioMuted=false',
    `config.startWithVideoMuted=${audioOnly}`,
    'config.lang=it',
    'config.toolbarConfig.autoHideWhileChatIsOpen=false',
    'interfaceConfig.SHOW_JITSI_WATERMARK=false',
    'interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false',
    'interfaceConfig.SHOW_BRAND_WATERMARK=false',
    'interfaceConfig.SHOW_CHROME_EXTENSION_BANNER=false',
    'interfaceConfig.MOBILE_APP_PROMO=false',
    'interfaceConfig.HIDE_INVITE_MORE_HEADER=true',
    `interfaceConfig.TOOLBAR_BUTTONS=["microphone","camera","desktop","chat","raisehand","tileview","hangup","fullscreen","settings"]`,
    `userInfo.displayName=${encodeURIComponent(displayName)}`,
  ];

  return `https://meet.ffmuc.net/${encodeURIComponent(roomId)}#${params.join('&')}`;
}

export function JitsiMeetRoom({ roomId, displayName, audioOnly, onClose }: JitsiMeetRoomProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const [error, setError] = useState<string | null>(null);

  onCloseRef.current = onClose;

  useEffect(() => {
    let disposed = false;
    const container = containerRef.current;
    if (!container) return;

    // Request media permissions before iframe loads
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: !audioOnly,
        });
        stream.getTracks().forEach(t => t.stop());
      } catch (permErr) {
        console.warn('Media permission request failed:', permErr);
      }
    })();

    // Build iframe manually so `allow` is present from DOM insertion
    const iframe = document.createElement('iframe');
    iframe.src = buildJitsiUrl(roomId, displayName || 'Utente', !!audioOnly);
    iframe.allow = 'camera *; microphone *; display-capture *; autoplay; clipboard-write';
    iframe.setAttribute('allowfullscreen', 'true');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';

    container.appendChild(iframe);

    // Listen for Jitsi postMessage events
    const handleMessage = (event: MessageEvent) => {
      if (disposed) return;
      // Jitsi sends messages from its origin
      if (typeof event.data !== 'object' || !event.data) return;
      const eventName = event.data?.event || event.data?.type;
      if (
        eventName === 'video-conference-left' ||
        eventName === 'ready-to-close' ||
        eventName === 'videoConferenceLeft' ||
        eventName === 'readyToClose'
      ) {
        onCloseRef.current();
      }
    };

    window.addEventListener('message', handleMessage);

    return () => {
      disposed = true;
      window.removeEventListener('message', handleMessage);
      if (container.contains(iframe)) {
        container.removeChild(iframe);
      }
    };
  }, [roomId, audioOnly, displayName]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="absolute top-3 right-3 z-[60]">
        <Button
          variant="destructive"
          size="icon"
          className="rounded-full h-10 w-10 shadow-lg"
          onClick={onClose}
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      {error && (
        <div className="absolute inset-0 z-[55] flex items-center justify-center bg-black/80">
          <div className="text-center text-white space-y-3 max-w-sm px-4">
            <p className="text-destructive font-medium">{error}</p>
            <Button variant="secondary" onClick={onClose}>Chiudi</Button>
          </div>
        </div>
      )}

      <div ref={containerRef} className="flex-1 w-full" />
    </div>
  );
}
