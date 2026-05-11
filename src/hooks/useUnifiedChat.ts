import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useAuthContext } from "@/contexts/AuthContext";

export type UnifiedChatTab = 'team' | 'customers' | 'ai_assistant';

export interface UnifiedConversation {
  id: string;
  type: 'direct' | 'group' | 'channel' | 'support_ticket' | 'customer_ai' | 'ai_assistant';
  sourceType: 'internal' | 'customer_ai';
  name: string;
  description?: string;
  avatar_url?: string | null;
  lastMessage?: string;
  lastMessageAt: string;
  unreadCount: number;
  isLive?: boolean;
  isHumanControlled?: boolean;
  customerEmail?: string;
  customerName?: string;
  // For internal conversations
  members?: { user_id: string; role: string }[];
}

export interface UnifiedMessage {
  id: string;
  conversationId: string;
  content: string;
  role: 'user' | 'assistant' | 'system';
  senderId?: string | null;
  senderName?: string;
  isAIResponse?: boolean;
  attachments?: any[];
  createdAt: string;
  isOwn: boolean;
}

// Hook to get all conversations (both internal and customer AI)
export function useUnifiedConversations(tab: UnifiedChatTab) {
  const { currentCompany } = useCompanyContext();
  const { user } = useAuthContext();
  const queryClient = useQueryClient();

  // Internal conversations
  const internalQuery = useQuery({
    queryKey: ["unified-conversations-internal", currentCompany?.id],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from("conversations")
        .select(`
          *,
          conversation_members!inner(user_id, role, last_read_at)
        `)
        .eq("is_archived", false)
        .eq("company_id", currentCompany?.id || '')
        .order("last_message_at", { ascending: false });

      if (error) throw error;

      // Get last message for each
      const conversationsWithDetails = await Promise.all(
        (data || []).map(async (conv) => {
          const { data: lastMsgData } = await supabase
            .rpc('get_conversation_last_message', { conv_id: conv.id });
          
          const { data: unreadCount } = await supabase
            .rpc('get_conversation_unread_count', { 
              conv_id: conv.id, 
              for_user_id: user.id 
            });

          return {
            id: conv.id,
            type: conv.conversation_type as UnifiedConversation['type'],
            sourceType: 'internal' as const,
            name: conv.name || 'Conversazione',
            description: conv.description,
            avatar_url: conv.avatar_url,
            lastMessage: lastMsgData?.[0]?.content || null,
            lastMessageAt: conv.last_message_at,
            unreadCount: unreadCount || 0,
            members: conv.conversation_members,
          } as UnifiedConversation;
        })
      );

      return conversationsWithDetails;
    },
    enabled: !!currentCompany?.id && (tab === 'team'),
  });

  // Customer AI conversations
  const customerAIQuery = useQuery({
    queryKey: ["unified-conversations-customer-ai", currentCompany?.id],
    queryFn: async (): Promise<UnifiedConversation[]> => {
      // Direct fetch to avoid TS2589 infinite type instantiation
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/customer_ai_conversations?company_id=eq.${currentCompany?.id}&order=updated_at.desc&select=id,customer_name,customer_email,updated_at,is_human_controlled,ai_messages`,
        {
          headers: {
            'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          }
        }
      );

      if (!response.ok) throw new Error('Failed to fetch customer AI conversations');
      
      const data = await response.json() as Array<{
        id: string;
        customer_name: string | null;
        customer_email: string | null;
        updated_at: string;
        is_human_controlled: boolean | null;
        ai_messages: unknown;
      }>;

      const result: UnifiedConversation[] = [];
      
      for (const conv of data || []) {
        const updatedAt = new Date(conv.updated_at);
        const now = new Date();
        const isLive = (now.getTime() - updatedAt.getTime()) < 2 * 60 * 1000;

        // Extract last message from ai_messages JSON if available
        let lastMessage = '';
        const aiMessages = conv.ai_messages;
        if (aiMessages && Array.isArray(aiMessages) && aiMessages.length > 0) {
          const lastMsg = aiMessages[aiMessages.length - 1];
          if (typeof lastMsg === 'object' && lastMsg !== null && 'content' in lastMsg) {
            lastMessage = String((lastMsg as { content?: string }).content || '').substring(0, 100);
          }
        }

        result.push({
          id: conv.id,
          type: 'customer_ai',
          sourceType: 'customer_ai',
          name: conv.customer_name || conv.customer_email || 'Cliente anonimo',
          customerEmail: conv.customer_email || undefined,
          customerName: conv.customer_name || undefined,
          lastMessage,
          lastMessageAt: conv.updated_at,
          unreadCount: 0,
          isLive,
          isHumanControlled: conv.is_human_controlled || false,
        });
      }

      return result;
    },
    enabled: !!currentCompany?.id && (tab === 'customers'),
  });

  // Realtime subscriptions
  useEffect(() => {
    if (!currentCompany?.id) return;

    const channels: any[] = [];

    if (tab === 'team') {
      const internalChannel = supabase
        .channel('unified-internal-conversations')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'messages',
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ["unified-conversations-internal"] });
          }
        )
        .subscribe();
      channels.push(internalChannel);
    }

    if (tab === 'customers') {
      // Poll for customer AI conversations instead of realtime (customer_ai_messages removed from Realtime)
      const customerChannel = supabase
        .channel('unified-customer-conversations')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'customer_ai_conversations',
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ["unified-conversations-customer-ai"] });
          }
        )
        .subscribe();
      channels.push(customerChannel);

      // Poll for customer_ai_messages changes every 3 seconds
      const pollInterval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ["unified-conversations-customer-ai"] });
      }, 3000);
      
      // Store interval for cleanup
      return () => {
        channels.forEach(ch => supabase.removeChannel(ch));
        clearInterval(pollInterval);
      };
    }

    return () => {
      channels.forEach(ch => supabase.removeChannel(ch));
    };
  }, [currentCompany?.id, tab, queryClient]);

  // Combine data based on tab
  const conversations = useMemo(() => {
    if (tab === 'team') {
      return internalQuery.data || [];
    }
    if (tab === 'customers') {
      return customerAIQuery.data || [];
    }
    return [];
  }, [tab, internalQuery.data, customerAIQuery.data]);

  const isLoading = tab === 'team' ? internalQuery.isLoading : customerAIQuery.isLoading;

  return { conversations, isLoading };
}

// Hook for unified messages
export function useUnifiedMessages(conversationId: string | null, sourceType: 'internal' | 'customer_ai' | null) {
  const queryClient = useQueryClient();
  const { user } = useAuthContext();

  const query = useQuery({
    queryKey: ["unified-messages", conversationId, sourceType],
    queryFn: async () => {
      if (!conversationId || !sourceType) return [];

      if (sourceType === 'internal') {
        const { data, error } = await supabase
          .from("messages")
          .select(`*, message_attachments(*)`)
          .eq("conversation_id", conversationId)
          .eq("is_deleted", false)
          .order("created_at", { ascending: true });

        if (error) throw error;

        return (data || []).map((msg) => ({
          id: msg.id,
          conversationId: msg.conversation_id,
          content: msg.content || '',
          role: msg.is_ai_response ? 'assistant' as const : 'user' as const,
          senderId: msg.sender_id,
          isAIResponse: msg.is_ai_response,
          attachments: msg.message_attachments,
          createdAt: msg.created_at,
          isOwn: msg.sender_id === user?.id,
        })) as UnifiedMessage[];
      }

      if (sourceType === 'customer_ai') {
        // First try customer_ai_messages table
        const { data: messagesData, error: messagesError } = await supabase
          .from('customer_ai_messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true });

        if (messagesError) console.error('Error fetching messages:', messagesError);

        if (messagesData && messagesData.length > 0) {
          return messagesData.map((msg) => ({
            id: msg.id,
            conversationId: msg.conversation_id,
            content: msg.content || '',
            role: msg.role as 'user' | 'assistant' | 'system',
            senderId: msg.sent_by_user_id,
            senderName: msg.sender_name,
            createdAt: msg.created_at,
            isOwn: msg.sent_by_user_id === user?.id,
          })) as UnifiedMessage[];
        }

        // Fallback to ai_messages JSON
        const { data: convData, error: convError } = await supabase
          .from('customer_ai_conversations')
          .select('ai_messages')
          .eq('id', conversationId)
          .single();

        if (convError) throw convError;

        if (convData?.ai_messages && Array.isArray(convData.ai_messages)) {
          return convData.ai_messages.map((m: any, idx: number) => ({
            id: m.id || `json-${idx}`,
            conversationId,
            content: m.content || '',
            role: m.role as 'user' | 'assistant' | 'system',
            senderName: m.sender_name,
            createdAt: m.timestamp || m.created_at || new Date().toISOString(),
            isOwn: false,
          })) as UnifiedMessage[];
        }

        return [];
      }

      return [];
    },
    enabled: !!conversationId && !!sourceType,
  });

  // Realtime updates (only for internal messages; customer_ai uses polling)
  useEffect(() => {
    if (!conversationId || !sourceType) return;

    if (sourceType === 'internal') {
      const channel = supabase
        .channel(`unified-messages-${conversationId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'messages',
            filter: `conversation_id=eq.${conversationId}`,
          },
          () => {
            queryClient.invalidateQueries({ queryKey: ["unified-messages", conversationId, sourceType] });
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    } else {
      // Poll for customer_ai_messages every 3 seconds
      const interval = setInterval(() => {
        queryClient.invalidateQueries({ queryKey: ["unified-messages", conversationId, sourceType] });
      }, 3000);

      return () => {
        clearInterval(interval);
      };
    }
  }, [conversationId, sourceType, queryClient]);

  return { messages: query.data || [], isLoading: query.isLoading };
}

// Hook for sending messages (supports both internal and AI assistant)
export function useSendUnifiedMessage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      conversationId,
      content,
      sourceType,
      isAIRequest = false,
    }: {
      conversationId: string;
      content: string;
      sourceType: 'internal' | 'customer_ai';
      isAIRequest?: boolean;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      if (sourceType === 'internal') {
        const { data: message, error } = await supabase
          .from("messages")
          .insert({
            conversation_id: conversationId,
            sender_id: user.id,
            content,
            message_type: 'text',
            is_ai_response: false,
          })
          .select()
          .single();

        if (error) throw error;

        // Update conversation timestamp
        await supabase
          .from("conversations")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", conversationId);

        return message;
      }

      if (sourceType === 'customer_ai') {
        // Get sender name
        let senderName = 'Operatore';
        const { data: employee } = await supabase
          .from('employees')
          .select('first_name, last_name')
          .eq('user_id', user.id)
          .maybeSingle();

        if (employee) {
          senderName = `${employee.first_name} ${employee.last_name}`;
        }

        const { data: message, error } = await supabase
          .from('customer_ai_messages')
          .insert({
            conversation_id: conversationId,
            role: 'assistant',
            content: content.trim(),
            sent_by_user_id: user.id,
            sender_name: senderName,
          })
          .select()
          .single();

        if (error) throw error;

        // Update conversation timestamp
        await supabase
          .from('customer_ai_conversations')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', conversationId);

        return message;
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["unified-messages", variables.conversationId] });
      queryClient.invalidateQueries({ queryKey: ["unified-conversations-internal"] });
      queryClient.invalidateQueries({ queryKey: ["unified-conversations-customer-ai"] });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile inviare il messaggio: " + error.message,
        variant: "destructive",
      });
    },
  });
}

// Hook for AI assistant chat (internal use by employees)
export function useAIAssistantChat() {
  const [messages, setMessages] = useState<UnifiedMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim()) return;

    const userMessage: UnifiedMessage = {
      id: `user-${Date.now()}`,
      conversationId: 'ai-assistant',
      content: content.trim(),
      role: 'user',
      createdAt: new Date().toISOString(),
      isOwn: true,
    };

    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await supabase.functions.invoke('internal-ai-assistant', {
        body: {
          message: content,
          conversationHistory: messages.map(m => ({
            role: m.role,
            content: m.content,
          })),
          companyId: currentCompany?.id,
        },
      });

      if (response.error) throw response.error;

      const assistantMessage: UnifiedMessage = {
        id: `assistant-${Date.now()}`,
        conversationId: 'ai-assistant',
        content: response.data?.response || 'Mi dispiace, non ho potuto elaborare la richiesta.',
        role: 'assistant',
        createdAt: new Date().toISOString(),
        isOwn: false,
        senderName: response.data?.assistantName || 'Sara',
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('AI Assistant error:', error);
      toast({
        title: "Errore",
        description: "Impossibile contattare l'assistente AI",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [messages, currentCompany?.id, toast]);

  const clearChat = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    clearChat,
  };
}
