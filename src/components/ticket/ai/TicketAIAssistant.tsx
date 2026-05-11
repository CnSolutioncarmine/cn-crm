import React, { useRef, useEffect, useState } from 'react';
import { useTicketAIChat, QuickAction } from '@/hooks/useTicketAIChat';
import { AIMessageBubble } from './AIMessageBubble';
import { AIQuickActions } from './AIQuickActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { 
  Bot, 
  Send, 
  X, 
  Trash2, 
  Loader2,
  MessageSquare,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TicketAIAssistantProps {
  ticketId: string;
  ticketSubject?: string;
  variant?: 'inline' | 'sheet' | 'floating';
  className?: string;
}

function ChatContent({ 
  ticketId, 
  ticketSubject,
  onClose 
}: { 
  ticketId: string; 
  ticketSubject?: string;
  onClose?: () => void;
}) {
  const {
    messages,
    isLoading,
    error,
    sendMessage,
    executeQuickAction,
    cancelRequest,
    clearMessages
  } = useTicketAIChat(ticketId);

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendMessage(input.trim());
    setInput('');
  };

  const handleQuickAction = (action: QuickAction) => {
    executeQuickAction(action);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Bot className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">Assistente AI</h3>
            {ticketSubject && (
              <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                {ticketSubject}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="icon"
              onClick={clearMessages}
              className="h-8 w-8"
              title="Cancella conversazione"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="p-4 rounded-full bg-primary/10 mb-4">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <h4 className="font-medium mb-2">Come posso aiutarti?</h4>
            <p className="text-sm text-muted-foreground mb-6 max-w-[250px]">
              Usa le azioni rapide o scrivi una domanda per ricevere assistenza sul ticket.
            </p>
            <AIQuickActions 
              onAction={handleQuickAction} 
              disabled={isLoading}
            />
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <AIMessageBubble key={message.id} message={message} />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </ScrollArea>

      {/* Quick Actions (when there are messages) */}
      {messages.length > 0 && (
        <div className="px-4 pb-2">
          <AIQuickActions 
            onAction={handleQuickAction} 
            disabled={isLoading}
            className="border-t pt-3"
          />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mx-4 mb-2 p-2 rounded bg-destructive/10 text-destructive text-xs">
          {error}
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-3 border-t">
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Scrivi un messaggio..."
            disabled={isLoading}
            className="flex-1"
          />
          {isLoading ? (
            <Button 
              type="button" 
              variant="outline" 
              size="icon"
              onClick={cancelRequest}
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <Button 
              type="submit" 
              size="icon"
              disabled={!input.trim()}
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

export function TicketAIAssistant({ 
  ticketId, 
  ticketSubject,
  variant = 'sheet',
  className 
}: TicketAIAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (variant === 'inline') {
    return (
      <Card className={cn("h-[500px] flex flex-col", className)}>
        <ChatContent ticketId={ticketId} ticketSubject={ticketSubject} />
      </Card>
    );
  }

  if (variant === 'floating') {
    return (
      <>
        {/* Floating Button */}
        <Button
          onClick={() => setIsOpen(true)}
          className={cn(
            "fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50",
            "bg-primary hover:bg-primary/90",
            isOpen && "hidden",
            className
          )}
        >
          <Bot className="h-6 w-6" />
        </Button>

        {/* Floating Panel */}
        {isOpen && (
          <Card className="fixed bottom-6 right-6 w-[380px] h-[600px] shadow-2xl z-50 flex flex-col">
            <ChatContent 
              ticketId={ticketId} 
              ticketSubject={ticketSubject}
              onClose={() => setIsOpen(false)}
            />
          </Card>
        )}
      </>
    );
  }

  // Sheet variant (default)
  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className={cn("gap-2", className)}>
          <Bot className="h-4 w-4" />
          <span>Assistente AI</span>
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[450px] p-0">
        <ChatContent 
          ticketId={ticketId} 
          ticketSubject={ticketSubject}
          onClose={() => setIsOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
