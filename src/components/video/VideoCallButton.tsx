import { useState } from 'react';
import { Video, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JitsiMeetRoom } from './JitsiMeetRoom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface VideoCallButtonProps {
  conversationId: string;
  disabled?: boolean;
  onCallInitiated?: (roomId: string) => void;
}

export function VideoCallButton({
  conversationId,
  disabled,
  onCallInitiated,
}: VideoCallButtonProps) {
  const [isInitiating, setIsInitiating] = useState(false);
  const [showVideoRoom, setShowVideoRoom] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const { toast } = useToast();

  const initiateVideoCall = async () => {
    setIsInitiating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato. Effettua il login e riprova.');

      const newRoomId = `LovableCall_${conversationId}_${crypto.randomUUID()}_${Date.now()}`;

      const { error: insertError } = await supabase
        .from('customer_ai_video_calls')
        .insert({
          conversation_id: conversationId,
          room_id: newRoomId,
          initiated_by: user.id,
          status: 'pending',
        });

      if (insertError) throw new Error(`Errore database: ${insertError.message}`);

      await supabase
        .from('customer_ai_messages')
        .insert({
          conversation_id: conversationId,
          role: 'assistant',
          content: `📹 **Videochiamata**\n\nL'operatore ti sta invitando a una videochiamata per assisterti meglio.\n\n[VIDEOCALL:${newRoomId}]`,
          sent_by_user_id: user.id,
          sender_name: 'Sistema',
        });

      setRoomId(newRoomId);
      setShowVideoRoom(true);
      onCallInitiated?.(newRoomId);

      toast({
        title: 'Videochiamata avviata',
        description: 'In attesa che il cliente si connetta...',
      });
    } catch (error: any) {
      console.error('Error initiating video call:', error);
      toast({
        title: 'Errore',
        description: error.message || 'Impossibile avviare la videochiamata.',
        variant: 'destructive',
      });
    } finally {
      setIsInitiating(false);
    }
  };

  const handleClose = async () => {
    if (roomId) {
      await supabase
        .from('customer_ai_video_calls')
        .update({
          status: 'ended',
          ended_at: new Date().toISOString(),
        })
        .eq('room_id', roomId);
    }
    setShowVideoRoom(false);
    setRoomId(null);
  };

  if (showVideoRoom && roomId) {
    return (
      <JitsiMeetRoom
        roomId={roomId}
        onClose={handleClose}
      />
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={initiateVideoCall}
      disabled={disabled || isInitiating}
      className="gap-2"
    >
      {isInitiating ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Video className="h-4 w-4" />
      )}
      Videochiamata
    </Button>
  );
}
