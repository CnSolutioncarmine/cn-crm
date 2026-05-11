import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useAuthContext } from "@/contexts/AuthContext";
import { useEffect } from "react";
import { toast } from "sonner";

export interface TecnicoConversation {
  id: string;
  name: string | null;
  last_message_at: string | null;
  ticket_id: string | null;
  unread_count: number;
  last_message?: string;
}

export interface TecnicoMessage {
  id: string;
  content: string;
  message_type: string;
  sender_id: string;
  created_at: string;
  is_me: boolean;
  sender_name?: string;
  attachments?: {
    id: string;
    file_name: string;
    file_url: string;
    file_type: string;
  }[];
}

// Get or create back-office conversation for the technician
export function useBackOfficeConversation() {
  const { data: employee } = useCurrentEmployee();
  const { user } = useAuthContext();
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();

  const userId = user?.id;
  const companyId = currentCompany?.id;

  const isReady = !!userId && !!companyId;

  const query = useQuery({
    queryKey: ["tecnico_backoffice_conversation", userId, companyId],
    queryFn: async () => {
      if (!userId || !companyId) return null;

      // Look for existing back-office conversation where user is a member
      const { data: existingConversations, error: searchError } = await supabase
        .from("conversations")
        .select(`
          id,
          name,
          last_message_at,
          ticket_id,
          conversation_members!inner(user_id)
        `)
        .eq("company_id", companyId)
        .eq("chat_type", "internal")
        .eq("conversation_type", "direct")
        .is("ticket_id", null)
        .order("created_at", { ascending: false });

      if (searchError) throw searchError;

      // Find one where the current user is a member
      const myConversation = existingConversations?.find(conv =>
        conv.conversation_members.some((m: any) => m.user_id === userId)
      );

      if (myConversation) {
        return { id: myConversation.id, name: myConversation.name || "Back-Office" };
      }

      return null;
    },
    enabled: isReady,
  });

  const createConversation = useMutation({
    mutationFn: async () => {
      if (!userId || !companyId) throw new Error("Dati utente o azienda non disponibili");

      // Double-check: re-fetch to prevent duplicates (race condition guard)
      const { data: recheck } = await supabase
        .from("conversations")
        .select("id, name, conversation_members!inner(user_id)")
        .eq("company_id", companyId)
        .eq("chat_type", "internal")
        .eq("conversation_type", "direct")
        .is("ticket_id", null)
        .order("created_at", { ascending: false });

      const existing = recheck?.find(conv =>
        conv.conversation_members.some((m: any) => m.user_id === userId)
      );

      if (existing) {
        return { id: existing.id, name: existing.name || "Back-Office" };
      }

      // Build name from employee data or fallback
      const chatName = employee
        ? `Chat ${employee.first_name} ${employee.last_name}`
        : "Chat Tecnico";

      // Create new conversation
      const { data: newConv, error: createError } = await supabase
        .from("conversations")
        .insert({
          company_id: companyId,
          name: chatName,
          chat_type: "internal",
          conversation_type: "direct",
          created_by: userId,
        })
        .select()
        .single();

      if (createError) throw createError;

      // Add the technician as member
      const { error: memberError } = await supabase.from("conversation_members").insert({
        conversation_id: newConv.id,
        user_id: userId,
        role: "member",
      });

      if (memberError) {
        console.error("[TecnicoChat] Member insert failed:", memberError);
        // Conversation was created but member insert failed - still return it
        // so the query can pick it up on next invalidation
      }

      return { id: newConv.id, name: newConv.name };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tecnico_backoffice_conversation"] });
    },
    onError: (error) => {
      console.error("[TecnicoChat] Create conversation failed:", error);
      toast.error("Impossibile creare la chat assistenza");
    },
  });

  return {
    conversation: query.data,
    isLoading: query.isLoading || !isReady,
    createConversation,
  };
}

// Get conversations for a technician
export function useTecnicoConversations() {
  const { data: employee } = useCurrentEmployee();
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["tecnico_conversations", employee?.user_id],
    queryFn: async () => {
      if (!employee?.user_id || !currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("conversations")
        .select(`
          id,
          name,
          last_message_at,
          ticket_id,
          conversation_members!inner(user_id, last_read_at)
        `)
        .eq("company_id", currentCompany.id)
        .eq("is_archived", false)
        .order("last_message_at", { ascending: false, nullsFirst: false });

      if (error) throw error;

      // Filter only conversations where the technician is a member
      const myConversations = data?.filter(conv =>
        conv.conversation_members.some((m: any) => m.user_id === employee.user_id)
      ) || [];

      // Compute real unread counts using last_read_at from conversation_members
      const myMemberships = new Map<string, string | null>();
      myConversations.forEach((conv: any) => {
        const me = conv.conversation_members.find((m: any) => m.user_id === employee.user_id);
        myMemberships.set(conv.id, me?.last_read_at ?? null);
      });

      const convIds = Array.from(myMemberships.keys());
      const unreadMap = new Map<string, number>();
      if (convIds.length > 0) {
        const counts = await Promise.all(
          convIds.map(async (convId) => {
            const lastRead = myMemberships.get(convId);
            let q = supabase
              .from("messages")
              .select("id", { count: "exact", head: true })
              .eq("conversation_id", convId)
              .eq("is_deleted", false)
              .neq("sender_id", employee.user_id);
            if (lastRead) q = q.gt("created_at", lastRead);
            const { count } = await q;
            return { convId, count: count ?? 0 };
          })
        );
        counts.forEach(({ convId, count }) => unreadMap.set(convId, count));
      }

      return myConversations.map(conv => ({
        id: conv.id,
        name: conv.name || "Conversazione",
        last_message_at: conv.last_message_at,
        ticket_id: conv.ticket_id,
        unread_count: unreadMap.get(conv.id) ?? 0,
      })) as TecnicoConversation[];
    },
    enabled: !!employee?.user_id && !!currentCompany?.id,
    refetchInterval: 30_000,
  });
}

// Get messages for a conversation with realtime
export function useTecnicoMessages(conversationId: string | null) {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`tecnico_messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["tecnico_messages", conversationId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  return useQuery({
    queryKey: ["tecnico_messages", conversationId],
    queryFn: async () => {
      if (!conversationId) return [];

      const { data, error } = await supabase
        .from("messages")
        .select(`
          id,
          content,
          message_type,
          sender_id,
          created_at,
          is_deleted,
          message_attachments(id, file_name, file_url, file_type)
        `)
        .eq("conversation_id", conversationId)
        .eq("is_deleted", false)
        .order("created_at", { ascending: true });

      if (error) throw error;

      // Get sender names
      const senderIds = [...new Set(data?.map(m => m.sender_id) || [])];
      const { data: employees } = await supabase
        .from("employees")
        .select("user_id, first_name, last_name")
        .in("user_id", senderIds);

      const senderMap = new Map(
        employees?.map(e => [e.user_id, `${e.first_name} ${e.last_name}`]) || []
      );

      return data?.map(msg => ({
        id: msg.id,
        content: msg.content,
        message_type: msg.message_type,
        sender_id: msg.sender_id,
        created_at: msg.created_at,
        is_me: msg.sender_id === employee?.user_id,
        sender_name: senderMap.get(msg.sender_id) || "Utente",
        attachments: msg.message_attachments,
      })) as TecnicoMessage[];
    },
    enabled: !!conversationId,
  });
}

// Send a message
export function useSendTecnicoMessage() {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      content,
      messageType = "text",
      attachments,
    }: {
      conversationId: string;
      content: string;
      messageType?: string;
      attachments?: { file_name: string; file_url: string; file_type: string }[];
    }) => {
      if (!employee?.user_id) throw new Error("Not authenticated");

      // Create message
      const { data: message, error: msgError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          content,
          message_type: messageType,
          sender_id: employee.user_id,
        })
        .select()
        .single();

      if (msgError) throw msgError;

      // Add attachments if any
      if (attachments && attachments.length > 0) {
        const attachmentRecords = attachments.map(att => ({
          message_id: message.id,
          file_name: att.file_name,
          file_url: att.file_url,
          file_type: att.file_type,
        }));

        await supabase.from("message_attachments").insert(attachmentRecords);
      }

      // Update conversation last_message_at
      await supabase
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId);

      return message;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tecnico_messages", variables.conversationId] });
      queryClient.invalidateQueries({ queryKey: ["tecnico_conversations"] });
    },
  });
}

// Request assistance mutation
export function useRequestAssistance() {
  const { data: employee } = useCurrentEmployee();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      ticketId,
      problemType,
      description,
      attachments,
    }: {
      conversationId: string;
      ticketId?: string;
      problemType: string;
      description: string;
      attachments?: { file_name: string; file_url: string; file_type: string }[];
    }) => {
      if (!employee?.user_id) throw new Error("Not authenticated");

      // Create assistance request message
      const content = `🚨 **RICHIESTA ASSISTENZA**\n\n**Tipo:** ${problemType}\n**Descrizione:** ${description}${ticketId ? `\n**Ticket:** ${ticketId}` : ""}`;

      const { data: message, error: msgError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          content,
          message_type: "system", // Use system type for assistance requests
          sender_id: employee.user_id,
        })
        .select()
        .single();

      if (msgError) throw msgError;

      // Add attachments if any
      if (attachments && attachments.length > 0) {
        const attachmentRecords = attachments.map(att => ({
          message_id: message.id,
          file_name: att.file_name,
          file_url: att.file_url,
          file_type: att.file_type,
        }));

        await supabase.from("message_attachments").insert(attachmentRecords);
      }

      // Update conversation
      await supabase
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId);

      return message;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["tecnico_messages", variables.conversationId] });
      queryClient.invalidateQueries({ queryKey: ["tecnico_conversations"] });
    },
  });
}
