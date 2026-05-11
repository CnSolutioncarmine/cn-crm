import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useEmployees } from '@/hooks/useEmployees';
import { useAuthContext } from '@/contexts/AuthContext';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ActiveCall {
  id: string;
  room_id: string;
  initiated_by: string;
  status: string | null;
  created_at: string | null;
  started_at: string | null;
}

interface ActiveCallBannerProps {
  conversationId: string;
  currentRoomId: string | null;
  onJoinCall: (roomId: string) => void;
  onEndCall: () => void;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ActiveCallBanner({ conversationId, currentRoomId, onJoinCall, onEndCall }: ActiveCallBannerProps) {
  const { user } = useAuthContext();
  const { data: employees } = useEmployees();
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll for active call on this conversation
  useEffect(() => {
    const fetchActiveCall = async () => {
      const { data } = await supabase
        .from('video_calls')
        .select('id, room_id, initiated_by, status, created_at, started_at')
        .eq('conversation_id', conversationId)
        .in('status', ['pending', 'active'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      setActiveCall(data as ActiveCall | null);
    };

    fetchActiveCall();
    const interval = setInterval(fetchActiveCall, 5000);

    // Realtime subscription for call status changes
    const channel = supabase
      .channel(`call-status-${conversationId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'video_calls', filter: `conversation_id=eq.${conversationId}` },
        () => { fetchActiveCall(); }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [conversationId]);

  // Timer
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (activeCall) {
      const startTime = activeCall.started_at || activeCall.created_at;
      if (startTime) {
        const updateElapsed = () => {
          const diff = Math.floor((Date.now() - new Date(startTime).getTime()) / 1000);
          setElapsed(Math.max(0, diff));
        };
        updateElapsed();
        timerRef.current = setInterval(updateElapsed, 1000);
      }
    } else {
      setElapsed(0);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeCall?.id, activeCall?.started_at, activeCall?.created_at]);

  if (!activeCall) return null;

  const initiator = employees?.find(e => e.user_id === activeCall.initiated_by);
  const initiatorName = initiator
    ? `${initiator.first_name} ${initiator.last_name}`
    : 'Utente';
  const isMyCall = activeCall.initiated_by === user?.id;
  const isInCall = currentRoomId === activeCall.room_id;
  const isAudioOnly = activeCall.room_id.includes('audio');

  return (
    <div className={cn(
      "flex items-center justify-between gap-2 px-3 py-1.5 text-xs font-medium border-b",
      isInCall
        ? "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/20"
        : "bg-primary/10 text-primary border-primary/20"
    )}>
      <div className="flex items-center gap-2 min-w-0">
        <div className="relative flex-shrink-0">
          {isAudioOnly ? (
            <Phone className="h-3.5 w-3.5" />
          ) : (
            <Video className="h-3.5 w-3.5" />
          )}
          {/* Pulsating dot */}
          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-500 animate-pulse" />
        </div>

        <span className="truncate">
          {isInCall
            ? 'Chiamata in corso'
            : isMyCall
              ? 'Chiamata avviata'
              : `${initiatorName} sta chiamando`
          }
        </span>

        <span className="font-mono text-[11px] opacity-80 flex-shrink-0">
          {formatDuration(elapsed)}
        </span>
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        {!isInCall && (
          <>
            <Button
              size="sm"
              variant="default"
              className="h-6 px-2 text-xs"
              onClick={() => onJoinCall(activeCall.room_id)}
            >
              Partecipa
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-6 px-2 text-xs"
              onClick={async () => {
                await supabase
                  .from('video_calls')
                  .update({ status: 'ended', ended_at: new Date().toISOString() })
                  .eq('id', activeCall.id);
                setActiveCall(null);
                onEndCall();
              }}
            >
              <PhoneOff className="h-3 w-3" />
            </Button>
          </>
        )}
        {isInCall && (
          <Button
            size="sm"
            variant="destructive"
            className="h-6 px-2 text-xs"
            onClick={onEndCall}
          >
            <PhoneOff className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}
