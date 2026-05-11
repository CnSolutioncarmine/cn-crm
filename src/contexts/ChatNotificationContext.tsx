// Chat notification context - provides global notification state
import React, { createContext, useContext, ReactNode } from 'react';
import { useChatNotifications } from '@/hooks/useChatNotifications';

interface ChatNotificationContextValue {
  unreadCount: number;
  unreadByConversation: Map<string, number>;
  hasPermission: boolean;
  requestPermission: () => Promise<boolean>;
  markAsRead: (conversationId: string) => void;
  markAllAsRead: () => void;
  playNotificationSound: () => void;
}

const ChatNotificationContext = createContext<ChatNotificationContextValue | null>(null);

interface ChatNotificationProviderProps {
  children: ReactNode;
  enableSound?: boolean;
  enableBrowserNotifications?: boolean;
}

export function ChatNotificationProvider({ 
  children,
  enableSound = true,
  enableBrowserNotifications = true,
}: ChatNotificationProviderProps) {
  const notifications = useChatNotifications({
    enableSound,
    enableBrowserNotifications,
  });

  return (
    <ChatNotificationContext.Provider value={notifications}>
      {children}
    </ChatNotificationContext.Provider>
  );
}

export function useChatNotificationContext() {
  const context = useContext(ChatNotificationContext);
  if (!context) {
    throw new Error('useChatNotificationContext must be used within a ChatNotificationProvider');
  }
  return context;
}

// Optional: export a hook that doesn't throw if used outside provider
export function useChatNotificationContextOptional() {
  return useContext(ChatNotificationContext);
}
