import React from 'react';
import { cn } from '@/lib/utils';

interface TypingIndicatorProps {
  typingUsers: { userId: string; name: string }[];
  className?: string;
}

export function TypingIndicator({ typingUsers, className }: TypingIndicatorProps) {
  if (typingUsers.length === 0) return null;

  const getText = () => {
    if (typingUsers.length === 1) {
      return `${typingUsers[0].name} sta scrivendo`;
    }
    if (typingUsers.length === 2) {
      return `${typingUsers[0].name} e ${typingUsers[1].name} stanno scrivendo`;
    }
    return `${typingUsers.length} persone stanno scrivendo`;
  };

  return (
    <div className={cn("flex items-center gap-2 text-sm text-muted-foreground px-4 py-2", className)}>
      <div className="flex gap-1">
        <span className="animate-bounce [animation-delay:0ms]">•</span>
        <span className="animate-bounce [animation-delay:150ms]">•</span>
        <span className="animate-bounce [animation-delay:300ms]">•</span>
      </div>
      <span>{getText()}</span>
    </div>
  );
}
