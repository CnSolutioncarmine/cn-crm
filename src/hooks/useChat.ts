import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useEffect } from "react";

export type ChatType = 'internal' | 'customer_support';
export type ConversationType = 'direct' | 'group' | 'channel' | 'support_ticket';
export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'system';

export interface Conversation {
  id: string;
  company_id: string | null;
  chat_type: ChatType;
  conversation_type: ConversationType;
  name: string | null;
  description: string | null;
  avatar_url: string | null;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  // Joined fields
  last_message?: Message | null;
  unread_count?: number;
  members?: ConversationMember[];
  conversation_members?: ConversationMember[];
}

export interface ConversationMember {
  id: string;
  conversation_id: string;
  user_id: string;
  role: string;
  nickname: string | null;
  is_muted: boolean;
  last_read_at: string;
  joined_at: string;
  // Joined fields
  employee?: {
    id: string;
    first_name: string;
    last_name: string;
    company_role: string;
  } | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  content: string | null;
  message_type: string;
  is_pinned: boolean;
  reply_to_id: string | null;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  // Joined fields
  sender?: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
  attachments?: MessageAttachment[];
  reply_to?: Message | null;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  file_url: string;
  thumbnail_url: string | null;
  created_at: string;
}

export function useConversations(chatType?: ChatType) {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["conversations", currentCompany?.id, chatType],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      let query = supabase
        .from("conversations")
        .select(`
          *,
          conversation_members!inner(
            id,
            user_id,
            role,
            last_read_at
          )
        `)
        .eq("is_archived", false)
        .order("last_message_at", { ascending: false });

      if (currentCompany?.id) {
        query = query.eq("company_id", currentCompany.id);
      }

      if (chatType) {
        query = query.eq("chat_type", chatType);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Fetch last message and unread count for each conversation
      const conversationsWithDetails = await Promise.all(
        (data || []).map(async (conv) => {
          // Get last message
          const { data: lastMsgData } = await supabase
            .rpc('get_conversation_last_message', { conv_id: conv.id });
          
          // Get unread count
          const { data: unreadCount } = await supabase
            .rpc('get_conversation_unread_count', { 
              conv_id: conv.id, 
              for_user_id: user.id 
            });

          return {
            ...conv,
            last_message: lastMsgData?.[0] ? {
              id: lastMsgData[0].id,
              content: lastMsgData[0].content,
              created_at: lastMsgData[0].created_at,
              sender_id: lastMsgData[0].sender_id,
            } : null,
            unread_count: unreadCount || 0,
          };
        })
      );

      return conversationsWithDetails as unknown as Conversation[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useConversation(conversationId: string | null) {
  return useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: async () => {
      if (!conversationId) return null;

      const { data, error } = await supabase
        .from("conversations")
        .select(`
          *,
          conversation_members(
            id,
            user_id,
            role,
            nickname,
            is_muted,
            last_read_at,
            joined_at
          )
        `)
        .eq("id", conversationId)
        .single();

      if (error) throw error;
      return data as unknown as Conversation;
    },
    enabled: !!conversationId,
  });
}

export function useMessages(conversationId: string | null) {
  const queryClient = useQueryClient();

  // Set up realtime subscription
  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          console.log('Message change:', payload);
          queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  return useQuery({
    queryKey: ["messages", conversationId],
    queryFn: async () => {
      if (!conversationId) return [];

      const { data, error } = await supabase
        .from("messages")
        .select(`
          *,
          message_attachments(*)
        `)
        .eq("conversation_id", conversationId)
        .eq("is_deleted", false)
        .order("created_at", { ascending: true });

      if (error) throw error;
      // Map message_attachments → attachments for component compatibility
      return (data || []).map((msg: any) => ({
        ...msg,
        attachments: msg.message_attachments || [],
        message_attachments: undefined,
      })) as Message[];
    },
    enabled: !!conversationId,
  });
}

export function useCreateConversation() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async ({
      chatType,
      conversationType,
      name,
      description,
      memberIds,
    }: {
      chatType: ChatType;
      conversationType: ConversationType;
      name?: string;
      description?: string;
      memberIds: string[];
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      // Create conversation
      const { data: conversation, error: convError } = await supabase
        .from("conversations")
        .insert({
          company_id: currentCompany?.id,
          chat_type: chatType,
          conversation_type: conversationType,
          name,
          description,
          created_by: user.id,
        })
        .select()
        .single();

      if (convError) throw convError;

      // Add creator as admin
      const members = [
        { conversation_id: conversation.id, user_id: user.id, role: 'admin' },
        ...memberIds
          .filter(id => id !== user.id)
          .map(id => ({ conversation_id: conversation.id, user_id: id, role: 'member' }))
      ];

      const { error: membersError } = await supabase
        .from("conversation_members")
        .insert(members);

      if (membersError) throw membersError;

      return conversation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast({
        title: "Conversazione creata",
        description: "La nuova conversazione è stata creata con successo.",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile creare la conversazione: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      content,
      messageType = 'text',
      replyToId,
      attachments,
    }: {
      conversationId: string;
      content: string;
      messageType?: MessageType;
      replyToId?: string;
      attachments?: { fileName: string; fileType: string; fileSize: number; fileUrl: string }[];
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      // Insert message
      const { data: message, error: msgError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: user.id,
          content,
          message_type: messageType,
          reply_to_id: replyToId,
        })
        .select()
        .single();

      if (msgError) throw msgError;

      // Insert attachments if any
      if (attachments && attachments.length > 0) {
        const { error: attError } = await supabase
          .from("message_attachments")
          .insert(
            attachments.map(att => ({
              message_id: message.id,
              file_name: att.fileName,
              file_type: att.fileType,
              file_size: att.fileSize,
              file_url: att.fileUrl,
            }))
          );

        if (attError) throw attError;
      }

      // Update conversation last_message_at
      await supabase
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId);

      return message;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["messages", variables.conversationId] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (messageId: string) => {
      const { error } = await supabase
        .from("messages")
        .update({ is_deleted: true })
        .eq("id", messageId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages"] });
      toast({
        title: "Messaggio eliminato",
      });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile eliminare il messaggio: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");

      const { error } = await supabase
        .from("conversation_members")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      queryClient.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["unread-count"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return 0;

      const { data, error } = await supabase
        .from("unread_messages")
        .select("count")
        .eq("user_id", user.id);

      if (error) throw error;

      return data?.reduce((sum, item) => sum + (item.count || 0), 0) || 0;
    },
  });
}
