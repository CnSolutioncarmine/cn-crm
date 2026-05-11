import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export interface AIMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: string[];
  created_at: string;
  sent_by_user_id?: string;
  sender_name?: string;
}

export interface ConversationStatus {
  isLive: boolean;
  isHumanControlled: boolean;
  takenOverBy: string | null;
  takenOverAt: string | null;
}

interface UseRealtimeAIMessagesReturn {
  messages: AIMessage[];
  loading: boolean;
  conversationStatus: ConversationStatus;
  sendOperatorMessage: (content: string, attachments?: string[]) => Promise<void>;
  takeOverConversation: () => Promise<void>;
  releaseConversation: () => Promise<void>;
  refetch: () => Promise<void>;
}

export function useRealtimeAIMessages(conversationId: string | null): UseRealtimeAIMessagesReturn {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [conversationStatus, setConversationStatus] = useState<ConversationStatus>({
    isLive: false,
    isHumanControlled: false,
    takenOverBy: null,
    takenOverAt: null,
  });
  const { toast } = useToast();

  // Fetch initial messages and conversation status
  const fetchData = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Fetch messages from dedicated table
      const { data: messagesData, error: messagesError } = await supabase
        .from('customer_ai_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (messagesError) {
        console.error('Error fetching from customer_ai_messages:', messagesError);
      }

      // Fetch conversation status and ai_messages JSON fallback
      const { data: convData, error: convError } = await supabase
        .from('customer_ai_conversations')
        .select('is_human_controlled, taken_over_by, taken_over_at, updated_at, ai_messages')
        .eq('id', conversationId)
        .single();

      if (convError) throw convError;

      // Use messages from table, or fallback to JSON if table is empty
      let finalMessages: AIMessage[] = [];
      
      if (messagesData && messagesData.length > 0) {
        finalMessages = messagesData as AIMessage[];
      } else if (convData?.ai_messages && Array.isArray(convData.ai_messages) && convData.ai_messages.length > 0) {
        // Fallback: convert JSON messages to AIMessage format
        console.log('Using ai_messages JSON fallback for conversation', conversationId);
        finalMessages = convData.ai_messages.map((m: any, idx: number) => ({
          id: m.id || `json-${idx}-${Date.now()}`,
          conversation_id: conversationId,
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content || '',
          attachments: m.attachments || [],
          created_at: m.timestamp || m.created_at || new Date().toISOString(),
          sent_by_user_id: m.sent_by_user_id,
          sender_name: m.sender_name,
        }));
      }
      
      setMessages(finalMessages);

      const updatedAt = new Date(convData.updated_at);
      const now = new Date();
      const isLive = (now.getTime() - updatedAt.getTime()) < 2 * 60 * 1000; // 2 minutes

      setConversationStatus({
        isLive,
        isHumanControlled: convData.is_human_controlled || false,
        takenOverBy: convData.taken_over_by,
        takenOverAt: convData.taken_over_at,
      });
    } catch (error) {
      console.error('Error fetching AI conversation data:', error);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  // Poll for updates instead of realtime (customer_ai_messages removed from Realtime publication)
  useEffect(() => {
    if (!conversationId) return;

    fetchData();

    // Poll every 3 seconds for new messages and conversation status
    const interval = setInterval(() => {
      fetchData();
    }, 3000);

    return () => {
      clearInterval(interval);
    };
  }, [conversationId, fetchData]);

  // Take over conversation
  const takeOverConversation = useCallback(async () => {
    if (!conversationId) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato');

      const { error } = await supabase
        .from('customer_ai_conversations')
        .update({
          is_human_controlled: true,
          taken_over_by: user.id,
          taken_over_at: new Date().toISOString(),
        })
        .eq('id', conversationId);

      if (error) throw error;

      // Send system message to inform the customer
      await supabase
        .from('customer_ai_messages')
        .insert({
          conversation_id: conversationId,
          role: 'assistant',
          content: '👤 Un operatore si è unito alla conversazione e ti risponderà personalmente.',
          sent_by_user_id: user.id,
          sender_name: 'Operatore',
        });

      toast({
        title: 'Chat presa in carico',
        description: 'Ora puoi rispondere al cliente al posto dell\'AI',
      });

      await fetchData();
    } catch (error) {
      console.error('Error taking over conversation:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile prendere in carico la chat',
        variant: 'destructive',
      });
    }
  }, [conversationId, toast, fetchData]);

  // Release conversation back to AI
  const releaseConversation = useCallback(async () => {
    if (!conversationId) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase
        .from('customer_ai_conversations')
        .update({
          is_human_controlled: false,
          taken_over_by: null,
          taken_over_at: null,
        })
        .eq('id', conversationId);

      if (error) throw error;

      // Send system message to inform the customer
      await supabase
        .from('customer_ai_messages')
        .insert({
          conversation_id: conversationId,
          role: 'assistant',
          content: '🤖 L\'operatore ha terminato l\'intervento. L\'assistente AI è nuovamente a tua disposizione.',
          sent_by_user_id: user?.id,
          sender_name: 'Sistema',
        });

      toast({
        title: 'Chat rilasciata',
        description: 'L\'AI riprenderà a rispondere automaticamente',
      });

      await fetchData();
    } catch (error) {
      console.error('Error releasing conversation:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile rilasciare la chat',
        variant: 'destructive',
      });
    }
  }, [conversationId, toast, fetchData]);

  // Send operator message with optional attachments
  const sendOperatorMessage = useCallback(async (content: string, attachments?: string[]) => {
    if (!conversationId || (!content.trim() && (!attachments || attachments.length === 0))) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non autenticato');

      // Get user display name from employees or profiles
      let senderName = 'Operatore';
      const { data: employee } = await supabase
        .from('employees')
        .select('first_name, last_name')
        .eq('user_id', user.id)
        .maybeSingle();

      if (employee) {
        senderName = `${employee.first_name} ${employee.last_name}`;
      }

      const messageId = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      const { error } = await supabase
        .from('customer_ai_messages')
        .insert({
          id: messageId,
          conversation_id: conversationId,
          role: 'assistant',
          content: content.trim(),
          attachments: attachments || [],
          sent_by_user_id: user.id,
          sender_name: senderName,
          created_at: createdAt,
        });

      if (error) throw error;

      // Also broadcast the message to the customer's channel for immediate delivery
      // This ensures the customer receives the message even if postgres_changes doesn't work
      const broadcastChannel = supabase.channel(`customer-chat-${conversationId}`);
      await broadcastChannel.subscribe();
      
      await broadcastChannel.send({
        type: 'broadcast',
        event: 'operator_message',
        payload: {
          id: messageId,
          content: content.trim(),
          attachments: attachments || [],
          created_at: createdAt,
          sender_name: senderName,
        },
      });
      
      // Cleanup the broadcast channel after sending
      setTimeout(() => {
        supabase.removeChannel(broadcastChannel);
      }, 1000);

      // Update conversation timestamp
      await supabase
        .from('customer_ai_conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversationId);

    } catch (error) {
      console.error('Error sending operator message:', error);
      toast({
        title: 'Errore',
        description: 'Impossibile inviare il messaggio',
        variant: 'destructive',
      });
    }
  }, [conversationId, toast]);

  return {
    messages,
    loading,
    conversationStatus,
    sendOperatorMessage,
    takeOverConversation,
    releaseConversation,
    refetch: fetchData,
  };
}
