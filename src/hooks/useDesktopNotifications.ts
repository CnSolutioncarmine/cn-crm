import { useCallback, useEffect, useState } from 'react';

interface NotificationOptions {
  body: string;
  icon?: string;
  tag?: string;
  requireInteraction?: boolean;
  data?: Record<string, any>;
}

export function useDesktopNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (!('Notification' in window)) {
      console.warn('This browser does not support desktop notifications');
      return 'denied';
    }

    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const notify = useCallback((
    title: string, 
    options?: NotificationOptions,
    onClick?: () => void
  ) => {
    if (!('Notification' in window)) {
      console.warn('This browser does not support desktop notifications');
      return null;
    }

    if (Notification.permission !== 'granted') {
      console.warn('Notification permission not granted');
      return null;
    }

    try {
      const notification = new Notification(title, {
        body: options?.body || '',
        icon: options?.icon || '/favicon.ico',
        tag: options?.tag || 'default',
        requireInteraction: options?.requireInteraction || false,
        data: options?.data,
      });

      if (onClick) {
        notification.onclick = (event) => {
          event.preventDefault();
          window.focus();
          onClick();
          notification.close();
        };
      }

      // Auto-close after 10 seconds
      setTimeout(() => notification.close(), 10000);

      return notification;
    } catch (error) {
      console.error('Error creating notification:', error);
      return null;
    }
  }, []);

  const notifyNewChat = useCallback((
    customerName: string,
    preview: string,
    conversationId: string,
    onNavigate?: (id: string) => void
  ) => {
    notify(
      `💬 Nuova chat da ${customerName}`,
      {
        body: preview.slice(0, 100) + (preview.length > 100 ? '...' : ''),
        tag: `chat-${conversationId}`,
        requireInteraction: true,
        data: { conversationId },
      },
      () => onNavigate?.(conversationId)
    );
  }, [notify]);

  const notifyEscalation = useCallback((
    customerName: string,
    reason: string,
    conversationId: string,
    onNavigate?: (id: string) => void
  ) => {
    notify(
      `🚨 Escalation: ${customerName}`,
      {
        body: reason,
        tag: `escalation-${conversationId}`,
        requireInteraction: true,
        data: { conversationId, type: 'escalation' },
      },
      () => onNavigate?.(conversationId)
    );
  }, [notify]);

  return {
    permission,
    isSupported: 'Notification' in window,
    requestPermission,
    notify,
    notifyNewChat,
    notifyEscalation,
  };
}
