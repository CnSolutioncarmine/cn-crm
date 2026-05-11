import React, { useState, useCallback } from 'react';
import { useConversation, Conversation } from '@/hooks/useChat';
import { useEmployees } from '@/hooks/useEmployees';
import { usePresenceForUser, PresenceStatus } from '@/hooks/useUserPresence';
import { useAuthContext } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, 
  Phone, 
  Video, 
  Info, 
  MoreVertical,
  Users,
  Hash,
  Headphones,
  Circle,
  Loader2
} from 'lucide-react';
import { JitsiMeetRoom } from '@/components/video/JitsiMeetRoom';
import { ActiveCallBanner } from '@/components/chat/ActiveCallBanner';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface ChatHeaderProps {
  conversationId: string;
  onBack?: () => void;
  onShowInfo?: () => void;
}

const getPresenceLabel = (status: PresenceStatus | undefined) => {
  switch (status) {
    case 'online': return 'Online';
    case 'busy': return 'Occupato';
    case 'away': return 'Assente';
    default: return 'Offline';
  }
};

const getPresenceColor = (status: PresenceStatus | undefined) => {
  switch (status) {
    case 'online': return 'text-green-500';
    case 'busy': return 'text-red-500';
    case 'away': return 'text-yellow-500';
    default: return 'text-gray-400';
  }
};

export function ChatHeader({ conversationId, onBack, onShowInfo }: ChatHeaderProps) {
  const { user, employee: currentEmployee } = useAuthContext();
  const { data: conversation } = useConversation(conversationId);
  const { data: employees } = useEmployees();
  const { toast } = useToast();

  const [showVideoRoom, setShowVideoRoom] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [isInitiatingCall, setIsInitiatingCall] = useState(false);
  const [isAudioOnly, setIsAudioOnly] = useState(false);

  const getOtherMember = () => {
    if (!conversation || conversation.conversation_type !== 'direct') return null;
    const otherMemberId = conversation.conversation_members?.find(
      m => m.user_id !== user?.id
    )?.user_id;
    return employees?.find(e => e.user_id === otherMemberId);
  };

  const otherMember = getOtherMember();
  const presence = usePresenceForUser(otherMember?.user_id || null);

  const getConversationName = () => {
    if (conversation?.name) return conversation.name;
    if (otherMember) return `${otherMember.first_name} ${otherMember.last_name}`;
    return 'Conversazione';
  };

  const getConversationSubtitle = () => {
    if (conversation?.conversation_type === 'direct') {
      return getPresenceLabel(presence?.status);
    }
    if (conversation?.conversation_type === 'group') {
      const memberCount = conversation.conversation_members?.length || 0;
      return `${memberCount} partecipanti`;
    }
    if (conversation?.conversation_type === 'channel') {
      return conversation.description || 'Canale';
    }
    if (conversation?.conversation_type === 'support_ticket') {
      return 'Ticket di supporto';
    }
    return '';
  };

  const getIcon = () => {
    switch (conversation?.conversation_type) {
      case 'group': return Users;
      case 'channel': return Hash;
      case 'support_ticket': return Headphones;
      default: return null;
    }
  };

  const Icon = getIcon();
  const isDirect = conversation?.conversation_type === 'direct';

  const initiateCall = async (audioOnly: boolean) => {
    if (isInitiatingCall) return;
    setIsInitiatingCall(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) throw new Error('Non autenticato.');

      const newRoomId = `LovableCall_${conversationId}_${crypto.randomUUID()}_${Date.now()}`;

      const { error: insertError } = await supabase
        .from('video_calls')
        .insert({
          conversation_id: conversationId,
          room_id: newRoomId,
          initiated_by: authUser.id,
          status: 'pending',
        });
      if (insertError) throw new Error(`Errore: ${insertError.message}`);

      const callLabel = audioOnly ? 'Chiamata audio' : 'Videochiamata';
      await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: authUser.id,
        content: `📹 **${callLabel}** avviata.\n\n[VIDEOCALL:${newRoomId}]`,
      });

      setRoomId(newRoomId);
      setIsAudioOnly(audioOnly);
      setShowVideoRoom(true);

      toast({ title: `${callLabel} avviata`, description: 'In attesa di connessione...' });
    } catch (error: any) {
      toast({ title: 'Errore', description: error.message, variant: 'destructive' });
    } finally {
      setIsInitiatingCall(false);
    }
  };

  const handleCloseCall = useCallback(async () => {
    if (roomId) {
      await supabase
        .from('video_calls')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('room_id', roomId);
    }
    setShowVideoRoom(false);
    setRoomId(null);
  }, [roomId]);

  const handleJoinCall = useCallback((callRoomId: string) => {
    setRoomId(callRoomId);
    setIsAudioOnly(false);
    setShowVideoRoom(true);
  }, []);

  if (!conversation) {
    return (
      <div className="h-14 sm:h-16 border-b px-3 sm:px-4 flex items-center">
        <div className="animate-pulse flex items-center gap-3">
          <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-muted" />
          <div className="h-4 w-32 bg-muted rounded" />
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Video Call Overlay */}
      {showVideoRoom && roomId && (
        <JitsiMeetRoom
          roomId={roomId}
          displayName={currentEmployee ? `${currentEmployee.first_name} ${currentEmployee.last_name}` : user?.email?.split('@')[0] || 'Utente'}
          audioOnly={isAudioOnly}
          onClose={handleCloseCall}
        />
      )}

      <div className="h-14 sm:h-16 border-b px-2 sm:px-4 flex items-center justify-between bg-background flex-shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {onBack && (
            <Button variant="ghost" size="icon" className="flex-shrink-0 h-9 w-9" onClick={onBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}

          <div className="relative flex-shrink-0">
            {conversation.conversation_type === 'direct' && otherMember ? (
              <Avatar className="h-9 w-9 sm:h-10 sm:w-10">
                <AvatarFallback className="text-sm">
                  {otherMember.first_name[0]}{otherMember.last_name[0]}
                </AvatarFallback>
              </Avatar>
            ) : Icon ? (
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
              </div>
            ) : (
              <Avatar className="h-9 w-9 sm:h-10 sm:w-10">
                <AvatarFallback>CH</AvatarFallback>
              </Avatar>
            )}
            
            {conversation.conversation_type === 'direct' && (
              <Circle 
                className={cn(
                  "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background fill-current",
                  getPresenceColor(presence?.status)
                )} 
              />
            )}
          </div>

          <div className="min-w-0">
            <h3 className="font-semibold text-sm sm:text-base truncate">{getConversationName()}</h3>
            <p className={cn(
              "text-xs truncate",
              conversation.conversation_type === 'direct' 
                ? getPresenceColor(presence?.status)
                : 'text-muted-foreground'
            )}>
              {getConversationSubtitle()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
          {isDirect && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:flex h-9 w-9"
                disabled={isInitiatingCall}
                onClick={() => initiateCall(true)}
              >
                {isInitiatingCall ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="hidden lg:flex h-9 w-9"
                disabled={isInitiatingCall}
                onClick={() => initiateCall(false)}
              >
                <Video className="h-4 w-4" />
              </Button>
            </>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isDirect && (
                <>
                  <DropdownMenuItem className="lg:hidden" onClick={() => initiateCall(true)} disabled={isInitiatingCall}>
                    <Phone className="h-4 w-4 mr-2" />
                    Chiama
                  </DropdownMenuItem>
                  <DropdownMenuItem className="lg:hidden" onClick={() => initiateCall(false)} disabled={isInitiatingCall}>
                    <Video className="h-4 w-4 mr-2" />
                    Videochiamata
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="lg:hidden" />
                </>
              )}
              <DropdownMenuItem>Cerca nella chat</DropdownMenuItem>
              <DropdownMenuItem>Messaggi fissati</DropdownMenuItem>
              <DropdownMenuItem>File condivisi</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Notifiche</DropdownMenuItem>
              <DropdownMenuItem>Archivia chat</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive">Elimina chat</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Active Call Banner */}
      <ActiveCallBanner
        conversationId={conversationId}
        currentRoomId={roomId}
        onJoinCall={handleJoinCall}
        onEndCall={handleCloseCall}
      />
    </>
  );
}
