import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Bot, Loader2, User } from 'lucide-react';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';

interface TecnicoCustomerChatsProps {
  onSelectConversation: (conversationId: string) => void;
}

export function TecnicoCustomerChats({ onSelectConversation }: TecnicoCustomerChatsProps) {
  const { data: conversations, isLoading } = useQuery({
    queryKey: ['tecnico-assigned-customer-chats'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from('customer_ai_conversations')
        .select('id, customer_name, is_anonymous, is_human_controlled, updated_at, message_count, created_at')
        .eq('assigned_technician_id', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return data || [];
    },
    refetchInterval: 10000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!conversations || conversations.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Bot className="h-10 w-10 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Nessuna chat cliente assegnata</p>
      </div>
    );
  }

  return (
    <ScrollArea className="max-h-[300px]">
      <div className="space-y-2 p-2">
        {conversations.map((conv) => (
          <Card
            key={conv.id}
            className="cursor-pointer hover:bg-accent/50 transition-colors"
            onClick={() => onSelectConversation(conv.id)}
          >
            <CardContent className="p-3 flex items-center gap-3">
              <Avatar className="h-9 w-9">
                <AvatarFallback className="bg-primary/10">
                  <User className="h-4 w-4 text-primary" />
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {conv.customer_name || 'Cliente Anonimo'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {conv.updated_at
                    ? format(new Date(conv.updated_at), 'dd MMM HH:mm', { locale: it })
                    : format(new Date(conv.created_at!), 'dd MMM HH:mm', { locale: it })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {conv.is_human_controlled && (
                  <Badge variant="outline" className="text-xs border-primary/30 text-primary">
                    Operatore
                  </Badge>
                )}
                <Badge variant="secondary" className="text-xs">
                  {conv.message_count}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
}
