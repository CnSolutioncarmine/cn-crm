import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNotificationSound } from './useNotificationSound';

interface ChatNotificationOptions {
  enableSound?: boolean;
  enableBrowserNotifications?: boolean;
}

interface UseChatNotificationsReturn {
  unreadCount: number;
  unreadByConversation: Map<string, number>;
  hasPermission: boolean;
  requestPermission: () => Promise<boolean>;
  markAsRead: (conversationId: string) => void;
  markAllAsRead: () => void;
  playNotificationSound: () => void;
}

const ORIGINAL_TITLE = 'CRM CN Solution';

export function useChatNotifications({
  enableSound = true,
  enableBrowserNotifications = true,
}: ChatNotificationOptions = {}): UseChatNotificationsReturn {
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadByConversation, setUnreadByConversation] = useState<Map<string, number>>(new Map());
  const [hasPermission, setHasPermission] = useState(false);
  const { toast } = useToast();
  const { playNewMessageSound, playCallRingtone } = useNotificationSound({ volume: 0.5, enabled: enableSound });

  // --- Tab title & PWA badge ---
  useEffect(() => {
    if (unreadCount > 0) {
      document.title = `(${unreadCount}) ${ORIGINAL_TITLE}`;
      if ('setAppBadge' in navigator) {
        (navigator as any).setAppBadge(unreadCount).catch(() => {});
      }
    } else {
      document.title = ORIGINAL_TITLE;
      if ('clearAppBadge' in navigator) {
        (navigator as any).clearAppBadge().catch(() => {});
      }
    }
    return () => {
      document.title = ORIGINAL_TITLE;
    };
  }, [unreadCount]);

  // Check initial notification permission
  useEffect(() => {
    if ('Notification' in window) {
      setHasPermission(Notification.permission === 'granted');
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') {
      setHasPermission(true);
      return true;
    }
    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';
      setHasPermission(granted);
      return granted;
    }
    return false;
  }, []);

  const playNotificationSound = useCallback(() => {
    playNewMessageSound();
  }, [playNewMessageSound]);

  // Show browser notification
  const showBrowserNotification = useCallback((title: string, body: string, conversationId?: string) => {
    if (!enableBrowserNotifications || !hasPermission) return;
    const notification = new Notification(title, {
      body,
      icon: '/favicon.ico',
      tag: conversationId || 'chat-notification',
      requireInteraction: false,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    setTimeout(() => notification.close(), 5000);
  }, [enableBrowserNotifications, hasPermission]);

  // Mark conversation as read
  const markAsRead = useCallback((conversationId: string) => {
    setUnreadByConversation(prev => {
      const updated = new Map(prev);
      const count = updated.get(conversationId) || 0;
      updated.delete(conversationId);
      setUnreadCount(c => Math.max(0, c - count));
      return updated;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    setUnreadByConversation(new Map());
    setUnreadCount(0);
  }, []);

  // --- Visibility-aware notification handler ---
  const handleNewMessage = useCallback((
    conversationId: string,
    senderName: string,
    preview: string,
    isCallMessage = false
  ) => {
    setUnreadByConversation(prev => {
      const updated = new Map(prev);
      updated.set(conversationId, (updated.get(conversationId) || 0) + 1);
      return updated;
    });
    setUnreadCount(c => c + 1);

    const isTabHidden = document.visibilityState === 'hidden';

    if (isCallMessage) {
      // Always play ringtone for incoming calls, regardless of tab visibility
      playCallRingtone();

      const callType = preview.includes('audio') ? 'audio' : 'video';
      const emoji = callType === 'audio' ? '📞' : '📹';

      showBrowserNotification(
        `${emoji} Chiamata in arrivo da ${senderName}`,
        callType === 'audio' ? 'Chiamata audio in arrivo' : 'Videochiamata in arrivo',
        conversationId
      );

      toast({
        title: `${emoji} Chiamata in arrivo`,
        description: `${senderName} sta avviando una ${callType === 'audio' ? 'chiamata audio' : 'videochiamata'}`,
      });
    } else {
      if (isTabHidden) {
        playNotificationSound();
        showBrowserNotification(
          `Nuovo messaggio da ${senderName}`,
          preview.substring(0, 100),
          conversationId
        );
      } else {
        playNotificationSound();
      }

      toast({
        title: `💬 ${senderName}`,
        description: preview.substring(0, 80) + (preview.length > 80 ? '...' : ''),
      });
    }
  }, [playNotificationSound, playCallRingtone, showBrowserNotification, toast]);

  // Subscribe to new internal messages
  useEffect(() => {
    const channel = supabase
      .channel('chat-notifications-internal')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const message = payload.new as any;
          const { data: { user } } = await supabase.auth.getUser();
          if (message.sender_id === user?.id) return;

          const { data: sender } = await supabase
            .from('employees')
            .select('first_name, last_name')
            .eq('user_id', message.sender_id)
            .single();

          const senderName = sender
            ? `${sender.first_name} ${sender.last_name}`
            : 'Utente';

          const isCallMessage = /\[VIDEOCALL:[^\]]+\]/.test(message.content || '');

          handleNewMessage(
            message.conversation_id,
            senderName,
            message.content || 'Nuovo messaggio',
            isCallMessage
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [handleNewMessage]);

  // Poll for customer AI messages
  useEffect(() => {
    let lastChecked = new Date().toISOString();

    const pollInterval = setInterval(async () => {
      const { data: newMessages } = await supabase
        .from('customer_ai_messages')
        .select('id, conversation_id, content, role, created_at')
        .gt('created_at', lastChecked)
        .eq('role', 'user')
        .order('created_at', { ascending: true });

      if (newMessages && newMessages.length > 0) {
        lastChecked = newMessages[newMessages.length - 1].created_at;

        for (const message of newMessages) {
          const { data: conv } = await supabase
            .from('customer_ai_conversations')
            .select('customer_name, is_anonymous')
            .eq('id', message.conversation_id)
            .single();

          const senderName = conv?.customer_name || 'Cliente Anonimo';

          handleNewMessage(
            message.conversation_id,
            senderName,
            message.content || 'Nuovo messaggio'
          );
        }
      }
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [handleNewMessage]);

  return {
    unreadCount,
    unreadByConversation,
    hasPermission,
    requestPermission,
    markAsRead,
    markAllAsRead,
    playNotificationSound,
  };
}
