import React, { useState } from 'react';
import { useUnifiedConversations, UnifiedChatTab, UnifiedConversation } from '@/hooks/useUnifiedChat';
import { useEmployees } from '@/hooks/useEmployees';
import { useUserPresence, PresenceStatus } from '@/hooks/useUserPresence';
import { useAuthContext } from '@/contexts/AuthContext';
import { useChatNotificationContextOptional } from '@/contexts/ChatNotificationContext';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ChatNotificationBadge } from './ChatNotificationBadge';
import { 
  Search, 
  Plus, 
  MessageSquare, 
  Users, 
  Hash,
  Headphones,
  Circle,
  Bot,
  Sparkles
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { CustomerConversationItem } from './CustomerConversationItem';

interface ChatSidebarProps {
  selectedConversation: string | null;
  onSelectConversation: (id: string, sourceType: 'internal' | 'customer_ai' | 'ai_assistant') => void;
  onNewConversation: () => void;
  currentTab: UnifiedChatTab;
  onTabChange: (tab: UnifiedChatTab) => void;
}

const getPresenceColor = (status: PresenceStatus | undefined) => {
  switch (status) {
    case 'online': return 'bg-green-500';
    case 'busy': return 'bg-red-500';
    case 'away': return 'bg-yellow-500';
    default: return 'bg-gray-400';
  }
};

const getConversationIcon = (type: string) => {
  switch (type) {
    case 'group': return Users;
    case 'channel': return Hash;
    case 'support_ticket': return Headphones;
    case 'customer_ai': return Bot;
    default: return MessageSquare;
  }
};

export function ChatSidebar({
  selectedConversation,
  onSelectConversation,
  onNewConversation,
  currentTab,
  onTabChange,
}: ChatSidebarProps) {
  const [search, setSearch] = useState('');
  const { user, isAdmin, employee } = useAuthContext();
  const canSeeCustomerChats =
    isAdmin ||
    employee?.company_role === 'responsabile_tecnico' ||
    (employee as any)?.is_technician === true ||
    employee?.company_role === 'tecnico';
  const notifications = useChatNotificationContextOptional();
  const { conversations, isLoading } = useUnifiedConversations(currentTab);
  const { data: employees } = useEmployees();
  const { data: presenceList } = useUserPresence();

  // Mark conversation as read when selected
  const handleSelectConversation = (conv: UnifiedConversation) => {
    notifications?.markAsRead(conv.id);
    onSelectConversation(conv.id, conv.sourceType);
  };

  const getOtherMember = (conversation: UnifiedConversation) => {
    if (conversation.type !== 'direct') return null;
    const otherMemberId = conversation.members?.find(
      m => m.user_id !== user?.id
    )?.user_id;
    return employees?.find(e => e.user_id === otherMemberId);
  };

  const getConversationName = (conversation: UnifiedConversation) => {
    if (conversation.name) return conversation.name;
    
    const otherMember = getOtherMember(conversation);
    if (otherMember) {
      return `${otherMember.first_name} ${otherMember.last_name}`;
    }
    
    return 'Conversazione';
  };

  const getPresenceStatus = (userId: string | undefined): PresenceStatus | undefined => {
    if (!userId || !presenceList) return undefined;
    return presenceList.find(p => p.user_id === userId)?.status;
  };

  const formatMessageTime = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isToday(date)) return format(date, 'HH:mm');
    if (isYesterday(date)) return 'ieri';
    const now = new Date();
    if (date.getFullYear() === now.getFullYear()) return format(date, 'd MMM', { locale: it });
    return format(date, 'dd/MM/yy');
  };

  const stripMarkdown = (text: string | undefined) => {
    if (!text) return 'Nessun messaggio';
    // Remove VIDEOCALL tags, markdown bold/italic, and trim
    return text
      .replace(/\[VIDEOCALL:[^\]]*\]/g, '')
      .replace(/\*\*/g, '')
      .replace(/\*/g, '')
      .replace(/#+\s/g, '')
      .replace(/\n/g, ' ')
      .trim() || 'Nessun messaggio';
  };

  const filteredConversations = conversations?.filter(conv => {
    if (!search) return true;
    const name = getConversationName(conv).toLowerCase();
    return name.includes(search.toLowerCase());
  });


  return (
    <div className={cn(
      "w-full md:w-80 lg:w-96 border-r flex flex-col bg-background h-full",
      "md:max-w-[320px] lg:max-w-[384px]"
    )}>
      {/* Header */}
      <div className="p-3 sm:p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-lg">Chat</h2>
          <div className="flex items-center gap-1">
            <ChatNotificationBadge />
            <Button size="icon" variant="ghost" onClick={onNewConversation}>
              <Plus className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Chat Type Tabs */}
        <Tabs value={currentTab} onValueChange={(v) => onTabChange(v as UnifiedChatTab)}>
          <TabsList className="w-full h-9">
            <TabsTrigger value="team" className="flex-1 text-xs px-2 gap-1">
              <Users className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Team</span>
            </TabsTrigger>
            {canSeeCustomerChats && (
              <TabsTrigger value="customers" className="flex-1 text-xs px-2 gap-1">
                <Headphones className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clienti</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="ai_assistant" className="flex-1 text-xs px-2 gap-1">
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">AI</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Search (not for AI assistant tab) */}
        {currentTab !== 'ai_assistant' && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca conversazioni..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        )}
      </div>

      {/* AI Assistant Tab */}
      {currentTab === 'ai_assistant' && (
        <div className="p-3 sm:p-4">
          <button
            onClick={() => onSelectConversation('ai-assistant', 'ai_assistant')}
            className={cn(
              "w-full p-3 sm:p-4 rounded-lg border-2 transition-all hover:border-primary/50 active:scale-[0.98]",
              selectedConversation === 'ai-assistant' 
                ? "border-primary bg-primary/5" 
                : "border-border"
            )}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center flex-shrink-0">
                <Bot className="h-5 w-5 sm:h-6 sm:w-6 text-primary-foreground" />
              </div>
              <div className="text-left min-w-0">
                <h3 className="font-semibold text-sm sm:text-base">Assistente AI</h3>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">
                  Chiedi aiuto su procedure, errori e soluzioni
                </p>
              </div>
            </div>
          </button>
          
          <div className="mt-4 sm:mt-6 text-center text-sm text-muted-foreground">
            <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>L'assistente può aiutarti con:</p>
            <ul className="mt-2 space-y-1 text-xs sm:text-sm">
              <li>• Procedure tecniche</li>
              <li>• Codici errore stampanti</li>
              <li>• Suggerimenti dalla Knowledge Base</li>
              <li>• Domande sui manuali</li>
            </ul>
          </div>
        </div>
      )}

      {/* Conversations List */}
      {currentTab !== 'ai_assistant' && (
        <ScrollArea className="flex-1">
          {isLoading ? (
            <div className="p-4 text-center text-muted-foreground">
              Caricamento...
            </div>
          ) : filteredConversations?.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-20" />
              <p>Nessuna conversazione</p>
              {currentTab === 'team' && (
                <Button variant="link" onClick={onNewConversation} className="mt-2">
                  Inizia una nuova chat
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {filteredConversations?.map((conversation) => {
                const isSelected = selectedConversation === conversation.id;

                // Customer AI conversations
                if (conversation.sourceType === 'customer_ai') {
                  return (
                    <CustomerConversationItem
                      key={conversation.id}
                      conversation={conversation}
                      isSelected={isSelected}
                      onClick={() => handleSelectConversation(conversation)}
                    />
                  );
                }

                // Internal conversations
                const otherMember = getOtherMember(conversation);
                const Icon = getConversationIcon(conversation.type);
                const presenceStatus = getPresenceStatus(otherMember?.user_id || undefined);
                const hasUnread = (conversation.unreadCount || 0) > 0;

                return (
                  <button
                    key={conversation.id}
                    onClick={() => handleSelectConversation(conversation)}
                    className={cn(
                      "w-full px-3 py-2.5 flex items-center gap-3 hover:bg-muted/50 active:bg-muted transition-colors text-left touch-pan-y",
                      isSelected && "bg-muted"
                    )}
                  >
                    {/* Avatar */}
                    <div className="relative flex-shrink-0">
                      {conversation.type === 'direct' && otherMember ? (
                        <Avatar className="h-12 w-12">
                          <AvatarFallback className="text-sm font-medium">
                            {otherMember.first_name[0]}{otherMember.last_name[0]}
                          </AvatarFallback>
                        </Avatar>
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                          <Icon className="h-5 w-5 text-primary" />
                        </div>
                      )}
                      {conversation.type === 'direct' && (
                        <Circle 
                          className={cn(
                            "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-background",
                            getPresenceColor(presenceStatus)
                          )} 
                          fill="currentColor"
                        />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn(
                          "truncate text-sm",
                          hasUnread ? "font-bold text-foreground" : "font-medium text-foreground"
                        )}>
                          {getConversationName(conversation)}
                        </span>
                        <span className={cn(
                          "text-[11px] flex-shrink-0",
                          hasUnread ? "text-primary font-semibold" : "text-muted-foreground"
                        )}>
                          {formatMessageTime(conversation.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className={cn(
                          "text-[13px] truncate",
                          hasUnread ? "text-foreground font-medium" : "text-muted-foreground"
                        )}>
                          {stripMarkdown(conversation.lastMessage)}
                        </p>
                        {hasUnread && (
                          <span className="h-[22px] min-w-[22px] flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px] font-bold px-1.5 flex-shrink-0">
                            {conversation.unreadCount! > 99 ? '99+' : conversation.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      )}
    </div>
  );
}
