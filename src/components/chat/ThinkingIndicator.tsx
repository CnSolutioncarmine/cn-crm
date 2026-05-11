import React from 'react';
import { BookOpen, Lightbulb, Camera, Sparkles, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import saraAvatar from '@/assets/sara-avatar.png';

export type ThinkingStatus =
  | 'searching_manual' 
  | 'searching_solutions' 
  | 'analyzing_photo' 
  | 'generating' 
  | 'generic';

interface ThinkingIndicatorProps {
  status: ThinkingStatus;
  machineBrand?: string;
  machineModel?: string;
  aiAssistantName?: string;
  className?: string;
}

const statusConfig: Record<ThinkingStatus, { icon: React.ReactNode; message: string; color: string }> = {
  searching_manual: {
    icon: <BookOpen className="h-4 w-4" />,
    message: 'Sto cercando nel manuale tecnico...',
    color: 'text-blue-500',
  },
  searching_solutions: {
    icon: <Lightbulb className="h-4 w-4" />,
    message: 'Verifico soluzioni da ticket precedenti...',
    color: 'text-amber-500',
  },
  analyzing_photo: {
    icon: <Camera className="h-4 w-4" />,
    message: 'Sto analizzando la foto...',
    color: 'text-purple-500',
  },
  generating: {
    icon: <Sparkles className="h-4 w-4" />,
    message: 'Sto elaborando la risposta...',
    color: 'text-emerald-500',
  },
  generic: {
    icon: <Search className="h-4 w-4" />,
    message: 'Sto elaborando...',
    color: 'text-primary',
  },
};

export function ThinkingIndicator({ 
  status, 
  machineBrand, 
  machineModel,
  aiAssistantName = 'Sara',
  className 
}: ThinkingIndicatorProps) {
  const config = statusConfig[status];
  
  let message = config.message.replace('Sto', `${aiAssistantName} sta`);
  if (status === 'searching_manual' && machineBrand && machineModel) {
    message = `${aiAssistantName} cerca nel manuale ${machineBrand} ${machineModel}...`;
  }

  return (
    <div className={cn(
      "flex items-start gap-2",
      className
    )}>
      {/* Avatar con animazione pulse */}
      <img 
        src={saraAvatar} 
        alt={aiAssistantName}
        className="flex-shrink-0 w-8 h-8 rounded-full object-cover shadow-sm animate-pulse ring-2 ring-primary/30"
      />

      <div className="flex flex-col items-start gap-1">
        <span className="text-[10px] text-muted-foreground font-medium">{aiAssistantName}</span>
        
        <div className="flex items-center gap-2 bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2">
            {/* Animated dots */}
            <div className="flex gap-1">
              <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            
            {/* Status icon and text */}
            <div className={cn("flex items-center gap-1.5 text-sm", config.color)}>
              {config.icon}
              <span className="text-muted-foreground">{message}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
