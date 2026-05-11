import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Bot, 
  Send, 
  ArrowLeft, 
  Sparkles, 
  Copy, 
  Check,
  Trash2,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIAssistantChat, UnifiedMessage } from '@/hooks/useUnifiedChat';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { useToast } from '@/hooks/use-toast';
import ReactMarkdown from 'react-markdown';
import { format } from 'date-fns';
import saraAvatar from '@/assets/sara-avatar.png';

interface AIAssistPanelProps {
  onClose?: () => void;
  onUseSuggestion?: (content: string) => void;
  className?: string;
  contextMessage?: string;
}

export function AIAssistPanel({ 
  onClose, 
  onUseSuggestion,
  className,
  contextMessage 
}: AIAssistPanelProps) {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();
  
  const { messages, isLoading, sendMessage, clearChat } = useAIAssistantChat();

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = () => {
    if (!input.trim() || isLoading) return;
    
    const message = contextMessage 
      ? `[Contesto conversazione: "${contextMessage}"]\n\n${input}`
      : input;
    
    sendMessage(message);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopy = async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    toast({ title: "Copiato negli appunti" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleUseSuggestion = (content: string) => {
    if (onUseSuggestion) {
      onUseSuggestion(content);
      toast({ title: "Risposta inserita nell'input" });
    }
  };

  const assistantName = currentCompany?.ai_assistant_name || 'Sara';

  return (
    <div className={cn(
      "flex flex-col h-full bg-background border-l",
      className
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 sm:p-4 border-b flex-shrink-0">
        <div className="flex items-center gap-2">
          {onClose && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-8 w-8 sm:h-9 sm:w-9"
              onClick={onClose}
            >
              <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          )}
          <img 
            src={saraAvatar} 
            alt={assistantName}
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-full object-cover shadow-sm ring-2 ring-background"
          />
          <div>
            <h3 className="font-semibold text-sm">{assistantName}</h3>
            <p className="text-xs text-muted-foreground">Assistente AI interno</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8"
          onClick={clearChat}
          title="Pulisci chat"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-3 sm:p-4 touch-pan-y" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground px-4">
            <Sparkles className="h-10 w-10 sm:h-12 sm:w-12 mb-3 sm:mb-4 opacity-20" />
            <h4 className="font-medium text-sm sm:text-base">Ciao! Sono {assistantName}</h4>
            <p className="text-xs sm:text-sm mt-1">
              Posso aiutarti con domande tecniche, procedure e suggerimenti.
            </p>
            <div className="mt-4 space-y-2 text-xs">
              <p className="text-muted-foreground">Prova a chiedere:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Button 
                  variant="outline" 
                  size="sm"
                  className="text-xs"
                  onClick={() => setInput("Come risolvere l'errore C6000 su Kyocera?")}
                >
                  Errori stampanti
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  className="text-xs"
                  onClick={() => setInput("Procedura per sostituzione toner")}
                >
                  Procedure tecniche
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-1.5 sm:gap-2",
                  message.isOwn && "flex-row-reverse"
                )}
              >
                {!message.isOwn && (
                  <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                    <AvatarImage src={saraAvatar} alt={assistantName} className="object-cover" />
                    <AvatarFallback className="bg-gradient-to-br from-primary to-primary/60 text-primary-foreground text-xs">
                      <Bot className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                )}

                <div className={cn(
                  "max-w-[85%] group",
                  message.isOwn && "items-end"
                )}>
                  <div
                    className={cn(
                      "rounded-2xl px-3 py-2 sm:px-4",
                      message.isOwn
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-muted rounded-bl-md"
                    )}
                  >
                    {message.role === 'assistant' ? (
                      <div className="prose prose-sm dark:prose-invert max-w-none text-sm sm:text-base">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap text-sm sm:text-base">{message.content}</p>
                    )}
                  </div>

                  {/* Actions for AI responses */}
                  {message.role === 'assistant' && (
                    <div className="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() => handleCopy(message.content, message.id)}
                      >
                        {copiedId === message.id ? (
                          <Check className="h-3 w-3 mr-1" />
                        ) : (
                          <Copy className="h-3 w-3 mr-1" />
                        )}
                        Copia
                      </Button>
                      {onUseSuggestion && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={() => handleUseSuggestion(message.content)}
                        >
                          <Sparkles className="h-3 w-3 mr-1" />
                          Usa
                        </Button>
                      )}
                    </div>
                  )}

                  <span className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 block">
                    {format(new Date(message.createdAt), 'HH:mm')}
                  </span>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-1.5 sm:gap-2">
                <Avatar className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0">
                  <AvatarImage src={saraAvatar} alt={assistantName} className="object-cover" />
                  <AvatarFallback className="bg-gradient-to-br from-primary to-primary/60 text-primary-foreground text-xs">
                    <Bot className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="bg-muted rounded-2xl rounded-bl-md px-3 py-2.5 sm:px-4 sm:py-3">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-xs sm:text-sm text-muted-foreground">Sto pensando...</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-2 sm:p-4 border-t flex-shrink-0">
        <div className="flex items-end gap-1.5 sm:gap-2">
          <Textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Chiedi a ${assistantName}...`}
            className="min-h-[40px] sm:min-h-[44px] max-h-24 resize-none flex-1 text-sm sm:text-base py-2"
            rows={1}
            disabled={isLoading}
          />
          <Button
            size="icon"
            className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0"
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
