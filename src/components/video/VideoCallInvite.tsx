import { useState } from 'react';
import { Video, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JitsiMeetRoom } from './JitsiMeetRoom';

interface VideoCallInviteProps {
  roomId: string;
  conversationId: string;
  onJoined?: () => void;
  onDeclined?: () => void;
  primaryColor?: string;
}

export function VideoCallInvite({
  roomId,
  conversationId,
  onJoined,
  onDeclined,
  primaryColor,
}: VideoCallInviteProps) {
  const [showVideoRoom, setShowVideoRoom] = useState(false);

  const handleJoin = () => {
    setShowVideoRoom(true);
    onJoined?.();
  };

  const handleClose = () => {
    setShowVideoRoom(false);
  };

  if (showVideoRoom) {
    return (
      <JitsiMeetRoom
        roomId={roomId}
        onClose={handleClose}
      />
    );
  }

  return (
    <div className="p-4 bg-warning/10 border-2 border-warning rounded-lg my-2 space-y-3 shadow-md">
      <div className="flex items-start gap-3">
        <div
          className="h-10 w-10 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: primaryColor || 'hsl(var(--primary))' }}
        >
          <Video className="h-5 w-5 text-primary-foreground" />
        </div>
        <div className="flex-1">
          <p className="font-medium text-sm mb-1">📹 Videochiamata in arrivo</p>
          <p className="text-xs text-muted-foreground mb-3">
            L'operatore desidera avviare una videochiamata per assisterti meglio
          </p>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleJoin}
              size="sm"
              className="gap-2"
              style={primaryColor ? { backgroundColor: primaryColor } : undefined}
            >
              <Video className="h-4 w-4" />
              Partecipa
            </Button>

            <Button variant="ghost" size="sm" onClick={onDeclined}>
              Non ora
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
