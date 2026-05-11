import { Button } from '@/components/ui/button';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VideoCallControlsProps {
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onEndCall: () => void;
  className?: string;
}

export function VideoCallControls({
  isAudioEnabled,
  isVideoEnabled,
  onToggleAudio,
  onToggleVideo,
  onEndCall,
  className,
}: VideoCallControlsProps) {
  return (
    <div className={cn('flex items-center justify-center gap-4', className)}>
      {/* Mute/Unmute Audio */}
      <Button
        variant={isAudioEnabled ? 'secondary' : 'destructive'}
        size="icon"
        className="h-12 w-12 rounded-full"
        onClick={onToggleAudio}
      >
        {isAudioEnabled ? (
          <Mic className="h-5 w-5" />
        ) : (
          <MicOff className="h-5 w-5" />
        )}
      </Button>

      {/* End Call */}
      <Button
        variant="destructive"
        size="icon"
        className="h-14 w-14 rounded-full"
        onClick={onEndCall}
      >
        <PhoneOff className="h-6 w-6" />
      </Button>

      {/* Toggle Video */}
      <Button
        variant={isVideoEnabled ? 'secondary' : 'destructive'}
        size="icon"
        className="h-12 w-12 rounded-full"
        onClick={onToggleVideo}
      >
        {isVideoEnabled ? (
          <Video className="h-5 w-5" />
        ) : (
          <VideoOff className="h-5 w-5" />
        )}
      </Button>
    </div>
  );
}
