import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

interface TypingState {
  isTyping: boolean;
  name?: string;
  role: 'customer' | 'operator';
}

interface UseCustomerTypingIndicatorOptions {
  conversationId: string | null;
  role: 'customer' | 'operator';
  userName?: string;
}

export function useCustomerTypingIndicator({
  conversationId,
  role,
  userName = 'Utente',
}: UseCustomerTypingIndicatorOptions) {
  const [remoteTyping, setRemoteTyping] = useState<TypingState | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const remoteTypingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!conversationId) return;

    const channelName = `typing:customer-chat:${conversationId}`;
    const channel = supabase.channel(channelName);

    channel
      .on('broadcast', { event: 'typing' }, (payload) => {
        const data = payload.payload as TypingState;
        
        // Only show typing from the other party
        if (data.role !== role) {
          if (data.isTyping) {
            setRemoteTyping(data);
            
            // Clear previous timeout
            if (remoteTypingTimeoutRef.current) {
              clearTimeout(remoteTypingTimeoutRef.current);
            }
            
            // Auto-clear after 5 seconds if no update
            remoteTypingTimeoutRef.current = setTimeout(() => {
              setRemoteTyping(null);
            }, 5000);
          } else {
            setRemoteTyping(null);
          }
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (remoteTypingTimeoutRef.current) {
        clearTimeout(remoteTypingTimeoutRef.current);
      }
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [conversationId, role]);

  const sendTyping = useCallback((isTyping: boolean) => {
    if (!channelRef.current) return;

    channelRef.current.send({
      type: 'broadcast',
      event: 'typing',
      payload: {
        isTyping,
        name: userName,
        role,
      },
    });
  }, [userName, role]);

  const startTyping = useCallback(() => {
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    sendTyping(true);

    // Auto-stop typing after 3 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      sendTyping(false);
    }, 3000);
  }, [sendTyping]);

  const stopTyping = useCallback(() => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    sendTyping(false);
  }, [sendTyping]);

  return {
    remoteTyping,
    startTyping,
    stopTyping,
  };
}
