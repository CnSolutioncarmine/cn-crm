import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from '@/components/ui/collapsible';
import { Bot, User, UserCheck, ChevronDown, MessageSquare, Image } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  attachments?: string[] | null;
  sent_by_user_id?: string | null;
  sender_name?: string | null;
}

interface AIChatHistoryProps {
  conversationId: string;
  defaultOpen?: boolean;
}

export function AIChatHistory({ conversationId, defaultOpen = false }: AIChatHistoryProps) {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(defaultOpen);

  useEffect(() => {
    if (!conversationId) return;
    
    const fetchMessages = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('customer_ai_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (!error && data) {
        setMessages(data as AIMessage[]);
      }
      setLoading(false);
    };

    fetchMessages();
  }, [conversationId]);

  const getMessageIcon = (message: AIMessage) => {
    if (message.role === 'user') {
      return <User className="h-4 w-4" />;
    }
    if (message.sent_by_user_id) {
      return <UserCheck className="h-4 w-4 text-success" />;
    }
    return <Bot className="h-4 w-4" />;
  };

  const getMessageLabel = (message: AIMessage) => {
    if (message.role === 'user') {
      return 'Cliente';
    }
    if (message.sent_by_user_id) {
      return message.sender_name || 'Operatore';
    }
    return 'AI';
  };

  const getMessageStyle = (message: AIMessage) => {
    if (message.role === 'user') {
      return 'bg-primary/10 text-foreground';
    }
    if (message.sent_by_user_id) {
      return 'bg-success/10 border border-success/20';
    }
    return 'bg-muted';
  };

  if (!conversationId) {
    return null;
  }

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors py-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                💬 Conversazione AI Originale
                <Badge variant="secondary" className="text-xs">
                  {messages.length} messaggi
                </Badge>
              </span>
              <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </CardTitle>
          </CardHeader>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <CardContent className="pt-0">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-2">
                    <Skeleton className="h-6 w-6 rounded-full" />
                    <Skeleton className="h-16 flex-1 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nessun messaggio trovato
              </p>
            ) : (
              <ScrollArea className="h-[300px] pr-4">
                <div className="space-y-3">
                  {messages.map((message, index) => (
                    <div key={message.id} className="flex gap-2">
                      <div className="flex-shrink-0 h-6 w-6 rounded-full bg-muted flex items-center justify-center">
                        {getMessageIcon(message)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                          <span className="font-medium">{getMessageLabel(message)}</span>
                          <span>•</span>
                          <span>
                            {format(new Date(message.created_at), 'dd/MM HH:mm', { locale: it })}
                          </span>
                        </div>
                        <div className={`rounded-lg p-2.5 text-sm ${getMessageStyle(message)}`}>
                          <p className="whitespace-pre-wrap break-words">{message.content}</p>
                          
                          {/* Attachments */}
                          {message.attachments && message.attachments.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-2">
                              {message.attachments.map((url, i) => (
                                <a
                                  key={i}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  <Image className="h-3 w-3" />
                                  Allegato {i + 1}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  {/* Ticket creation marker */}
                  <div className="flex items-center gap-2 py-2">
                    <div className="flex-1 border-t border-dashed" />
                    <span className="text-xs text-muted-foreground px-2">
                      📋 Ticket creato da qui
                    </span>
                    <div className="flex-1 border-t border-dashed" />
                  </div>
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
