import React from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Headphones, Circle, User, Bot } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { UnifiedConversation } from '@/hooks/useUnifiedChat';

interface CustomerConversationItemProps {
  conversation: UnifiedConversation;
  isSelected: boolean;
  onClick: () => void;
}

export function CustomerConversationItem({ 
  conversation, 
  isSelected, 
  onClick 
}: CustomerConversationItemProps) {
  const getStatusColor = () => {
    if (conversation.isLive) return 'bg-green-500';
    if (conversation.isHumanControlled) return 'bg-yellow-500';
    return 'bg-gray-400';
  };

  const getStatusLabel = () => {
    if (conversation.isLive && conversation.isHumanControlled) return 'Live - Operatore';
    if (conversation.isLive) return 'Live';
    if (conversation.isHumanControlled) return 'Operatore';
    return 'Offline';
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full p-3 flex items-start gap-3 hover:bg-muted/50 transition-colors text-left",
        isSelected && "bg-muted"
      )}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <Avatar className="h-10 w-10">
          <AvatarFallback className="bg-primary/10">
            {conversation.isHumanControlled ? (
              <User className="h-5 w-5 text-primary" />
            ) : (
              <Bot className="h-5 w-5 text-primary" />
            )}
          </AvatarFallback>
        </Avatar>
        <Circle 
          className={cn(
            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background",
            getStatusColor()
          )} 
          fill="currentColor"
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Headphones className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium truncate">
              {conversation.name}
            </span>
          </div>
          <span className="text-xs text-muted-foreground flex-shrink-0">
            {formatDistanceToNow(new Date(conversation.lastMessageAt), {
              addSuffix: false,
              locale: it,
            })}
          </span>
        </div>
        
        <div className="flex items-center justify-between gap-2 mt-0.5">
          <p className="text-sm text-muted-foreground truncate">
            {conversation.lastMessage || 'Nessun messaggio'}
          </p>
          {conversation.isLive && (
            <Badge variant="outline" className="h-5 text-[10px] px-1.5 bg-primary/10 text-primary border-primary/30">
              {getStatusLabel()}
            </Badge>
          )}
        </div>

        {conversation.customerEmail && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {conversation.customerEmail}
          </p>
        )}
      </div>
    </button>
  );
}
