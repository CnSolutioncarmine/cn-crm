import React from 'react';
import { cn } from '@/lib/utils';

interface CustomerTypingIndicatorProps {
  name?: string;
  role: 'customer' | 'operator';
  className?: string;
}

export function CustomerTypingIndicator({ 
  name = 'Operatore', 
  role,
  className 
}: CustomerTypingIndicatorProps) {
  const displayName = role === 'operator' ? name : 'Cliente';

  return (
    <div className={cn(
      "flex items-center gap-2 text-sm text-muted-foreground px-4 py-2",
      className
    )}>
      <div className="flex gap-0.5">
        <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce [animation-delay:0ms]" />
        <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce [animation-delay:150ms]" />
        <span className="w-1.5 h-1.5 bg-current rounded-full animate-bounce [animation-delay:300ms]" />
      </div>
      <span className="text-xs">{displayName} sta scrivendo...</span>
    </div>
  );
}
