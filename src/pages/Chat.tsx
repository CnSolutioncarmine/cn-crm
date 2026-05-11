import React, { useState } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { ChatSidebar } from '@/components/chat/ChatSidebar';
import { ChatHeader } from '@/components/chat/ChatHeader';
import { ChatMessages } from '@/components/chat/ChatMessages';
import { ChatInput } from '@/components/chat/ChatInput';
import { NewConversationDialog } from '@/components/chat/NewConversationDialog';
import { AIAssistPanel } from '@/components/chat/AIAssistPanel';
import { CustomerAIChatView } from '@/components/chat/CustomerAIChatView';
import { useMarkAsRead, Message } from '@/hooks/useChat';
import { useUserPresence } from '@/hooks/useUserPresence';
import { useIsCompact } from '@/hooks/use-tablet';
import { useTypingIndicator } from '@/hooks/useTypingIndicator';
import { UnifiedChatTab } from '@/hooks/useUnifiedChat';
import { MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';

type SourceType = 'internal' | 'customer_ai' | 'ai_assistant';

export default function Chat() {
  const isMobile = useIsCompact();
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [selectedSourceType, setSelectedSourceType] = useState<SourceType | null>(null);
  const [currentTab, setCurrentTab] = useState<UnifiedChatTab>('team');
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);

  const markAsRead = useMarkAsRead();
  const { typingUsers } = useTypingIndicator(
    selectedSourceType === 'internal' ? selectedConversation : null
  );

  // Initialize presence tracking
  useUserPresence();

  const handleSelectConversation = (id: string, sourceType: SourceType) => {
    setSelectedConversation(id);
    setSelectedSourceType(sourceType);
    setReplyTo(null);
    
    if (sourceType === 'internal') {
      markAsRead.mutate(id);
    }
  };

  const handleBack = () => {
    setSelectedConversation(null);
    setSelectedSourceType(null);
    setReplyTo(null);
  };

  const handleNewConversationSuccess = (conversationId: string) => {
    setSelectedConversation(conversationId);
    setSelectedSourceType('internal');
  };

  const handleTabChange = (tab: UnifiedChatTab) => {
    setCurrentTab(tab);
    setSelectedConversation(null);
    setSelectedSourceType(null);
    setReplyTo(null);
  };

  // Mobile/Tablet: Show either sidebar or chat, not both
  const showSidebar = isMobile ? !selectedConversation : true;
  const showChat = isMobile ? !!selectedConversation : true;

  return (
    <AppLayout>
      <div className={cn("h-full flex overflow-hidden bg-background", isMobile && "pb-14")}>
        {/* Sidebar */}
        {showSidebar && (
          <ChatSidebar
            selectedConversation={selectedConversation}
            onSelectConversation={handleSelectConversation}
            onNewConversation={() => setShowNewConversation(true)}
            currentTab={currentTab}
            onTabChange={handleTabChange}
          />
        )}

        {/* Chat Area */}
        {showChat && (
          <div className={cn(
            "flex-1 flex flex-col min-w-0",
            !selectedConversation && "hidden md:flex"
          )}>
            {/* AI Assistant Panel */}
            {selectedSourceType === 'ai_assistant' && (
              <AIAssistPanel 
                onClose={handleBack}
                className={isMobile ? "fixed inset-0 z-40 bg-background" : "h-full"}
              />
            )}

            {/* Customer AI Chat View */}
            {selectedSourceType === 'customer_ai' && selectedConversation && (
              <div className={isMobile ? "fixed inset-0 z-40 bg-background" : "contents"}>
                <CustomerAIChatView
                  conversationId={selectedConversation}
                  onBack={isMobile ? handleBack : undefined}
                />
              </div>
            )}

            {/* Internal Chat */}
            {selectedSourceType === 'internal' && selectedConversation && (
              <div className={cn(
                "flex flex-col min-h-0",
                isMobile ? "fixed inset-0 z-40 bg-background" : "h-full"
              )}>
                <ChatHeader
                  conversationId={selectedConversation}
                  onBack={isMobile ? handleBack : undefined}
                />
                <ChatMessages
                  conversationId={selectedConversation}
                  onReply={setReplyTo}
                  typingUsers={typingUsers}
                />
                <div className={isMobile ? "safe-area-bottom" : undefined}>
                  <ChatInput
                    conversationId={selectedConversation}
                    replyTo={replyTo}
                    onCancelReply={() => setReplyTo(null)}
                  />
                </div>
              </div>
            )}

            {/* Empty State */}
            {!selectedConversation && (
              <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
                <MessageSquare className="h-16 w-16 mb-4 opacity-20" />
                <h3 className="text-lg font-medium">Seleziona una conversazione</h3>
                <p className="text-sm">o inizia una nuova chat</p>
              </div>
            )}
          </div>
        )}

        {/* New Conversation Dialog */}
        <NewConversationDialog
          open={showNewConversation}
          onOpenChange={setShowNewConversation}
          chatType="internal"
          onSuccess={handleNewConversationSuccess}
        />
      </div>
    </AppLayout>
  );
}
