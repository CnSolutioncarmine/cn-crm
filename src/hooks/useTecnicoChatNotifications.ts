import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNotificationSound } from './useNotificationSound';
import { useToast } from './use-toast';

interface UseTecnicoChatNotificationsReturn {
  unreadCount: number;
  markAsRead: () => void;
}

export function useTecnicoChatNotifications(): UseTecnicoChatNotificationsReturn {
  const [unreadCount, setUnreadCount] = useState(0);
  const { playNewMessageSound } = useNotificationSound({ volume: 0.5, enabled: true });
  const { toast } = useToast();
  const currentUserIdRef = useRef<string | null>(null);
  const conversationIdRef = useRef<string | null>(null);

  // Get current user and their back-office conversation
  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      currentUserIdRef.current = user.id;

      // Find the technician's back-office conversation
      const { data: member } = await supabase
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', user.id)
        .limit(1)
        .single();

      if (member) {
        conversationIdRef.current = member.conversation_id;
      }
    };
    init();
  }, []);

  // Listen for new internal messages
  useEffect(() => {
    const channel = supabase
      .channel('tecnico-chat-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        async (payload) => {
          const message = payload.new as any;
          if (!currentUserIdRef.current) return;
          if (message.sender_id === currentUserIdRef.current) return;

          // Check if this message belongs to the technician's conversation
          if (conversationIdRef.current && message.conversation_id === conversationIdRef.current) {
            setUnreadCount(c => c + 1);
            playNewMessageSound();

            // Get sender name
            const { data: sender } = await supabase
              .from('employees')
              .select('first_name, last_name')
              .eq('user_id', message.sender_id)
              .single();

            const name = sender ? `${sender.first_name} ${sender.last_name}` : 'Back-Office';

            toast({
              title: `💬 ${name}`,
              description: (message.content || 'Nuovo messaggio').substring(0, 80),
            });

            // Browser notification
            if ('Notification' in window && Notification.permission === 'granted') {
              const n = new Notification(`Messaggio da ${name}`, {
                body: (message.content || 'Nuovo messaggio').substring(0, 100),
                icon: '/favicon.ico',
                tag: 'tecnico-chat',
              });
              setTimeout(() => n.close(), 5000);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [playNewMessageSound, toast]);

  // Listen for customer AI messages assigned to technician
  useEffect(() => {
    let lastChecked = new Date().toISOString();

    const pollInterval = setInterval(async () => {
      if (!currentUserIdRef.current) return;

      const { data: newMessages } = await supabase
        .from('customer_ai_messages')
        .select('id, conversation_id, content, role, created_at')
        .gt('created_at', lastChecked)
        .eq('role', 'user')
        .order('created_at', { ascending: true });

      if (newMessages && newMessages.length > 0) {
        // Filter to only conversations assigned to this technician
        const convIds = [...new Set(newMessages.map(m => m.conversation_id))];
        const { data: assignedConvs } = await supabase
          .from('customer_ai_conversations')
          .select('id')
          .in('id', convIds)
          .eq('assigned_technician_id', currentUserIdRef.current!);

        const assignedIds = new Set(assignedConvs?.map(c => c.id) || []);
        const relevantMessages = newMessages.filter(m => assignedIds.has(m.conversation_id));

        if (relevantMessages.length > 0) {
          lastChecked = newMessages[newMessages.length - 1].created_at;
          setUnreadCount(c => c + relevantMessages.length);
          playNewMessageSound();

          toast({
            title: '💬 Messaggio cliente',
            description: relevantMessages[0].content?.substring(0, 80) || 'Nuovo messaggio',
          });
        } else {
          lastChecked = newMessages[newMessages.length - 1].created_at;
        }
      }
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [playNewMessageSound, toast]);

  const markAsRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  return { unreadCount, markAsRead };
}
