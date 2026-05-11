import { useState, useRef, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  UserCheck,
  Bot,
  User,
  Clock,
  ArrowLeft,
  UserMinus,
  ShoppingCart,
  Euro,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { useRealtimeSalesAIMessages, SalesAIMessage } from '@/hooks/useRealtimeSalesAIMessages';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { OperatorChatInput } from '@/components/chat/OperatorChatInput';
import { MessageAttachments } from '@/components/chat/MessageAttachments';

interface SalesConversationDetails {
  id: string;
  customer_name?: string | null;
  customer_email?: string | null;
  price_list_name?: string | null;
  cart_value?: number | null;
  conversion_completed?: boolean | null;
  created_at: string;
  updated_at: string;
  client?: {
    company_name: string;
  } | null;
}

interface SalesLiveChatViewerProps {
  conversation: SalesConversationDetails;
  onBack: () => void;
}

export function SalesLiveChatViewer({ conversation, onBack }: SalesLiveChatViewerProps) {
  const [isSending, setIsSending] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    loading,
    conversationStatus,
    sendOperatorMessage,
    takeOverConversation,
    releaseConversation,
  } = useRealtimeSalesAIMessages(conversation.id);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    const viewport = scrollAreaRef.current?.querySelector(
      '[data-radix-scroll-area-viewport]'
    ) as HTMLDivElement | null;

    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  const handleSend = useCallback(
    async (content: string, attachments?: string[]) => {
      if (isSending) return;
      setIsSending(true);
      try {
        await sendOperatorMessage(content, attachments);
      } finally {
        setIsSending(false);
      }
    },
    [isSending, sendOperatorMessage]
  );

  const getMessageStyle = (message: SalesAIMessage) => {
    if (message.role === 'user') {
      return 'bg-primary text-primary-foreground ml-auto';
    }
    if (message.sent_by_user_id) {
      return 'bg-success/20 text-foreground border border-success/30';
    }
    return 'bg-muted text-foreground';
  };

  const getMessageIcon = (message: SalesAIMessage) => {
    if (message.role === 'user') {
      return <User className="h-4 w-4" />;
    }
    if (message.sent_by_user_id) {
      return <UserCheck className="h-4 w-4 text-success" />;
    }
    return <Bot className="h-4 w-4 text-muted-foreground" />;
  };

  const getMessageLabel = (message: SalesAIMessage) => {
    if (message.role === 'user') {
      return 'Cliente';
    }
    if (message.sent_by_user_id) {
      return message.sender_name || 'Consulente';
    }
    return 'AI Vendite';
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-card">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h2 className="font-semibold flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-primary" />
              {conversation.customer_name || 'Cliente E-commerce'}
              {conversationStatus.isLive && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
              )}
            </h2>
            <p className="text-sm text-muted-foreground">
              {conversation.customer_email || 'Chat vendita'}
              {conversation.price_list_name && ` • Listino: ${conversation.price_list_name}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {conversationStatus.isHumanControlled ? (
            <Button
              variant="outline"
              onClick={releaseConversation}
              className="gap-2"
            >
              <UserMinus className="h-4 w-4" />
              Rilascia a AI
            </Button>
          ) : (
            <Button onClick={takeOverConversation} className="gap-2">
              <UserCheck className="h-4 w-4" />
              Prendi in Carico
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Chat Messages */}
        <div className="flex-1 flex flex-col">
          {conversationStatus.isHumanControlled && (
            <div className="bg-success/10 border-b border-success/20 px-4 py-2 text-sm text-center">
              🎯 Chat gestita manualmente • L'AI non risponderà fino al rilascio
            </div>
          )}

          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-2">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <Skeleton className="h-16 flex-1 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                Nessun messaggio ancora
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-2 ${
                      message.role === 'user' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <div className="flex-shrink-0 h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                      {getMessageIcon(message)}
                    </div>
                    <div className="max-w-[70%] space-y-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium">{getMessageLabel(message)}</span>
                        <span>•</span>
                        <Clock className="h-3 w-3" />
                        <span>
                          {format(new Date(message.created_at), 'HH:mm', {
                            locale: it,
                          })}
                        </span>
                      </div>
                      <div className={`p-3 rounded-lg ${getMessageStyle(message)}`}>
                        {message.attachments && message.attachments.length > 0 && (
                          <MessageAttachments
                            attachments={message.attachments}
                            className="mb-2"
                          />
                        )}
                        <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Message Input (only visible when in control) */}
          {conversationStatus.isHumanControlled && (
            <OperatorChatInput
              onSend={handleSend}
              disabled={isSending}
              placeholder="Scrivi un messaggio..."
              machineId={null}
            />
          )}
        </div>

        {/* Sidebar with details */}
        <div className="w-72 border-l bg-muted/30 p-4 hidden lg:block">
          <h3 className="font-semibold mb-4">Dettagli Vendita</h3>

          <div className="space-y-4">
            {/* Cart Value */}
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Euro className="h-4 w-4" />
                  Valore Carrello
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2 px-4">
                <p className="text-2xl font-bold text-primary">
                  €{(conversationStatus.cartValue || 0).toFixed(2)}
                </p>
              </CardContent>
            </Card>

            {/* Conversion Status */}
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Stato Conversione
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2 px-4">
                {conversationStatus.conversionCompleted ? (
                  <Badge className="bg-success gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Convertito
                  </Badge>
                ) : (
                  <Badge variant="secondary">In corso</Badge>
                )}
              </CardContent>
            </Card>

            {/* Customer info */}
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Cliente
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2 px-4 text-sm space-y-1">
                <p className="font-medium">
                  {conversation.customer_name || 'Cliente'}
                </p>
                {conversation.customer_email && (
                  <p className="text-muted-foreground">{conversation.customer_email}</p>
                )}
                {conversation.client?.company_name && (
                  <p className="text-muted-foreground">
                    {conversation.client.company_name}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Timestamps */}
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <span className="font-medium">Inizio:</span>{' '}
                {format(new Date(conversation.created_at), 'dd/MM/yyyy HH:mm', {
                  locale: it,
                })}
              </p>
              <p>
                <span className="font-medium">Ultimo messaggio:</span>{' '}
                {format(new Date(conversation.updated_at), 'dd/MM/yyyy HH:mm', {
                  locale: it,
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
