import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useRealtimeAIMessages, AIMessage } from '@/hooks/useRealtimeAIMessages';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, 
  Bot, 
  User, 
  UserPlus, 
  UserMinus,
  Loader2,
  Circle,
  MoreVertical,
  Forward
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';
import { OperatorChatInput } from './OperatorChatInput';
import { MessageAttachments } from './MessageAttachments';
import { RemoteAssistanceButton } from '@/components/remote/RemoteAssistanceButton';
import { QuickReplySuggestions } from './QuickReplySuggestions';
import { useQuickReplySuggestions } from '@/hooks/useQuickReplySuggestions';
import { TransferToChatDialog } from './TransferToChatDialog';
import { useIsMobile } from '@/hooks/use-mobile';

interface CustomerAIChatViewProps {
  conversationId: string;
  onBack?: () => void;
}

export function CustomerAIChatView({ conversationId, onBack }: CustomerAIChatViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState('');
  const [showTransferDialog, setShowTransferDialog] = useState(false);
  const isMobile = useIsMobile();
  
  const { 
    messages, 
    loading, 
    conversationStatus,
    sendOperatorMessage,
    takeOverConversation,
    releaseConversation 
  } = useRealtimeAIMessages(conversationId);

  // Quick reply suggestions - only when operator has control
  const {
    suggestions: quickReplies,
    isLoading: quickRepliesLoading,
    refresh: refreshQuickReplies,
    clearSuggestions,
  } = useQuickReplySuggestions({
    conversationId,
    messages: messages.map(m => ({ role: m.role as 'user' | 'assistant', content: m.content })),
    enabled: conversationStatus.isHumanControlled,
  });

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSelectQuickReply = useCallback((text: string) => {
    setInputValue(text);
    clearSuggestions();
  }, [clearSuggestions]);

  const handleSend = async (content: string, attachments?: string[]) => {
    await sendOperatorMessage(content, attachments);
    setInputValue('');
  };

  const getStatusLabel = () => {
    if (conversationStatus.isLive && conversationStatus.isHumanControlled) {
      return { text: 'Operatore', color: 'bg-yellow-500' };
    }
    if (conversationStatus.isLive) {
      return { text: 'AI attivo', color: 'bg-green-500' };
    }
    if (conversationStatus.isHumanControlled) {
      return { text: 'Operatore', color: 'bg-yellow-500' };
    }
    return { text: 'Offline', color: 'bg-gray-400' };
  };

  const status = getStatusLabel();

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="h-14 sm:h-16 border-b px-2 sm:px-4 flex items-center justify-between bg-background flex-shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {onBack && (
            <Button variant="ghost" size="icon" className="flex-shrink-0 h-9 w-9" onClick={onBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
          )}
          <div className="relative flex-shrink-0">
            <Avatar className="h-9 w-9 sm:h-10 sm:w-10">
              <AvatarFallback className="bg-primary/10">
                <Bot className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
              </AvatarFallback>
            </Avatar>
            <Circle 
              className={cn(
                "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background",
                status.color
              )} 
              fill="currentColor"
            />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-sm sm:text-base truncate">Chat Cliente AI</h3>
            <Badge variant="outline" className="text-[10px] sm:text-xs h-5">
              {status.text}
            </Badge>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {/* On mobile, collapse actions into dropdown */}
          {isMobile ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setShowTransferDialog(true)}>
                  <Forward className="h-4 w-4 mr-2" />
                  Trasferisci
                </DropdownMenuItem>
                {conversationStatus.isHumanControlled ? (
                  <DropdownMenuItem onClick={releaseConversation}>
                    <UserMinus className="h-4 w-4 mr-2" />
                    Rilascia a AI
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={takeOverConversation}>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Prendi in carico
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowTransferDialog(true)}
                className="hidden sm:flex"
              >
                <Forward className="h-4 w-4 mr-1.5" />
                <span className="hidden md:inline">Trasferisci</span>
              </Button>

              {conversationStatus.isHumanControlled && (
                <RemoteAssistanceButton conversationId={conversationId} />
              )}
              
              {conversationStatus.isHumanControlled ? (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={releaseConversation}
                >
                  <UserMinus className="h-4 w-4 mr-1.5" />
                  <span className="hidden md:inline">Rilascia a AI</span>
                </Button>
              ) : (
                <Button 
                  variant="default" 
                  size="sm"
                  onClick={takeOverConversation}
                >
                  <UserPlus className="h-4 w-4 mr-1.5" />
                  <span className="hidden md:inline">Prendi in carico</span>
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-3 sm:p-4 touch-pan-y" ref={scrollRef}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
            <Bot className="h-12 w-12 mb-4 opacity-20" />
            <p className="text-sm">Nessun messaggio in questa conversazione</p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {messages.map((message) => {
              const isUser = message.role === 'user';
              const isSystem = message.role === 'system';

              if (isSystem) {
                return (
                  <div key={message.id} className="flex justify-center">
                    <span className="text-[11px] sm:text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">
                      {message.content}
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-1.5 sm:gap-2",
                    isUser ? "flex-row-reverse" : ""
                  )}
                >
                  <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                    <AvatarFallback className={isUser ? "bg-muted" : "bg-primary/10"}>
                      {isUser ? (
                        <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : (
                        <Bot className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary" />
                      )}
                    </AvatarFallback>
                  </Avatar>

                  <div className={cn("max-w-[80%] sm:max-w-[75%]", isUser && "items-end")}>
                    {message.sender_name && !isUser && (
                      <p className="text-[11px] sm:text-xs font-medium text-muted-foreground mb-0.5">
                        {message.sender_name}
                      </p>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl px-3 py-2 sm:px-4",
                        isUser
                          ? "bg-primary text-primary-foreground rounded-br-md"
                          : "bg-muted rounded-bl-md"
                      )}
                    >
                      {/* Attachments */}
                      {message.attachments && message.attachments.length > 0 && (
                        <MessageAttachments 
                          attachments={message.attachments} 
                          className="mb-2" 
                        />
                      )}
                      
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-sm sm:text-base">{message.content}</p>
                      ) : (
                        <div className="prose prose-sm dark:prose-invert max-w-none text-sm sm:text-base">
                          <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                      )}
                    </div>
                    <span className={cn(
                      "text-[10px] sm:text-xs text-muted-foreground mt-0.5 block",
                      isUser && "text-right"
                    )}>
                      {format(new Date(message.created_at), 'HH:mm', { locale: it })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Input (only if human controlled) */}
      {conversationStatus.isHumanControlled && (
        <div className="border-t flex-shrink-0">
          {/* Quick Reply Suggestions */}
          <QuickReplySuggestions
            suggestions={quickReplies}
            onSelect={handleSelectQuickReply}
            isLoading={quickRepliesLoading}
            onRefresh={refreshQuickReplies}
            className="pt-2"
          />
          
          <OperatorChatInput
            onSend={handleSend}
            placeholder="Scrivi un messaggio al cliente..."
            initialValue={inputValue}
            onValueChange={setInputValue}
          />
        </div>
      )}

      {/* Info when AI is active */}
      {!conversationStatus.isHumanControlled && (
        <div className="border-t p-3 sm:p-4 bg-muted/50 flex-shrink-0">
          <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-muted-foreground">
            <Bot className="h-4 w-4 flex-shrink-0" />
            <span>L'AI sta gestendo questa conversazione. Prendi in carico per rispondere.</span>
          </div>
        </div>
      )}

      {/* Transfer Dialog */}
      <TransferToChatDialog
        open={showTransferDialog}
        onOpenChange={setShowTransferDialog}
        conversationId={conversationId}
      />
    </div>
  );
}
