import React from 'react';
import { sanitizeHtml } from '@/lib/sanitize';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  ArrowLeft, 
  Bot, 
  User, 
  Clock, 
  Building2, 
  Phone, 
  CheckCircle,
  ThumbsUp,
  ThumbsDown,
  Image as ImageIcon,
  AlertCircle
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';

interface AIConversationDetailProps {
  conversationId: string;
  onBack: () => void;
}

interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments: string[];
  metadata: Record<string, any>;
  created_at: string;
}

interface ConversationData {
  id: string;
  customer_name: string | null;
  customer_email: string | null;
  has_contract: boolean | null;
  resolved_by_ai: boolean | null;
  escalated: boolean | null;
  escalation_summary: string | null;
  escalation_reason: string | null;
  resolution_rating: number | null;
  feedback_comment: string | null;
  created_at: string;
  updated_at: string;
  clients?: {
    id: string;
    company_name: string;
    email: string | null;
  } | null;
}

export function AIConversationDetail({ conversationId, onBack }: AIConversationDetailProps) {
  const { data: conversation, isLoading: loadingConv } = useQuery({
    queryKey: ['ai-conversation', conversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_ai_conversations')
        .select(`
          *,
          clients (id, company_name, email)
        `)
        .eq('id', conversationId)
        .single();

      if (error) throw error;
      return data as ConversationData;
    },
  });

  const { data: messages, isLoading: loadingMsgs } = useQuery({
    queryKey: ['ai-conversation-messages', conversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('customer_ai_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return data as AIMessage[];
    },
  });

  const isLoading = loadingConv || loadingMsgs;

  const formatContent = (content: string) => {
    return content
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br />');
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <Button variant="ghost" onClick={onBack} className="mb-4 gap-2">
          <ArrowLeft className="h-4 w-4" />
          Torna alla lista
        </Button>
        <div className="text-center py-12 text-muted-foreground">
          Caricamento conversazione...
        </div>
      </div>
    );
  }

  if (!conversation) {
    return (
      <div className="container mx-auto p-6">
        <Button variant="ghost" onClick={onBack} className="mb-4 gap-2">
          <ArrowLeft className="h-4 w-4" />
          Torna alla lista
        </Button>
        <div className="text-center py-12 text-muted-foreground">
          Conversazione non trovata
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={onBack} size="icon">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Conversazione AI
          </h1>
          <p className="text-sm text-muted-foreground">
            {format(new Date(conversation.created_at), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Conversation */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Messaggi</CardTitle>
            <CardDescription>{messages?.length || 0} messaggi nella conversazione</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[600px] pr-4">
              <div className="space-y-4">
                {messages?.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${
                      msg.role === 'user' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    {/* Avatar */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      msg.role === 'user' 
                        ? 'bg-primary text-primary-foreground' 
                        : msg.role === 'system'
                        ? 'bg-amber-500 text-white'
                        : 'bg-muted'
                    }`}>
                      {msg.role === 'user' ? (
                        <User className="h-4 w-4" />
                      ) : msg.role === 'system' ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}
                    </div>

                    {/* Message */}
                    <div className={`max-w-[80%] space-y-1 ${
                      msg.role === 'user' ? 'items-end' : ''
                    }`}>
                      <div className={`rounded-lg px-4 py-2 ${
                        msg.role === 'user' 
                          ? 'bg-primary text-primary-foreground' 
                          : msg.role === 'system'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 text-sm italic'
                          : 'bg-muted'
                      }`}>
                        <div 
                          className="prose prose-sm dark:prose-invert max-w-none"
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatContent(msg.content)) }}
                        />
                      </div>

                      {/* Attachments */}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {msg.attachments.map((url, i) => (
                            <a 
                              key={i} 
                              href={url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                            >
                              <img 
                                src={url} 
                                alt={`Allegato ${i + 1}`}
                                className="w-24 h-24 object-cover rounded-lg border hover:opacity-80"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      <p className="text-xs text-muted-foreground">
                        {format(new Date(msg.created_at), 'HH:mm')}
                      </p>
                    </div>
                  </div>
                ))}

                {(!messages || messages.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    Nessun messaggio nella cronologia
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Customer Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informazioni Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium">{conversation.customer_name || 'Cliente'}</p>
                  <p className="text-sm text-muted-foreground">{conversation.customer_email}</p>
                </div>
              </div>

              {conversation.clients && (
                <>
                  <Separator />
                  <div className="flex items-center gap-3">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="font-medium">{conversation.clients.company_name}</p>
                      <p className="text-sm text-muted-foreground">{conversation.clients.email}</p>
                    </div>
                  </div>
                </>
              )}

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Contratto</span>
                  <Badge variant={conversation.has_contract ? 'default' : 'secondary'}>
                    {conversation.has_contract ? 'Attivo' : 'Nessuno'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Stato Conversazione</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {conversation.escalated ? (
                  <Badge variant="destructive" className="gap-1 w-full justify-center py-1.5">
                    <Phone className="h-3 w-3" />
                    Escalato a operatore
                  </Badge>
                ) : conversation.resolved_by_ai ? (
                  <Badge variant="default" className="gap-1 w-full justify-center py-1.5 bg-green-600">
                    <CheckCircle className="h-3 w-3" />
                    Risolto dall'AI
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1 w-full justify-center py-1.5">
                    <Clock className="h-3 w-3" />
                    In corso
                  </Badge>
                )}

                {conversation.escalation_summary && (
                  <div className="bg-muted rounded-lg p-3">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Riepilogo escalation
                    </p>
                    <p className="text-sm">{conversation.escalation_summary}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Feedback */}
        {conversation.resolution_rating !== null && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Feedback Cliente</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  {conversation.resolution_rating >= 4 ? (
                    <>
                      <ThumbsUp className="h-5 w-5 text-green-600" />
                      <span className="font-medium text-green-700">Soddisfatto</span>
                    </>
                  ) : (
                    <>
                      <ThumbsDown className="h-5 w-5 text-red-600" />
                      <span className="font-medium text-red-700">Non soddisfatto</span>
                    </>
                  )}
                </div>
                {conversation.feedback_comment && (
                  <p className="text-sm text-muted-foreground">
                    "{conversation.feedback_comment}"
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Iniziata:</span>
                  <span>{format(new Date(conversation.created_at), 'd MMM HH:mm', { locale: it })}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Ultimo aggiornamento:</span>
                  <span>
                    {formatDistanceToNow(new Date(conversation.updated_at), { 
                      addSuffix: true, 
                      locale: it 
                    })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
