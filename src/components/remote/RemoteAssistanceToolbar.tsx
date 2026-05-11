import React from 'react';
import { Button } from '@/components/ui/button';
import { 
  MousePointer2, 
  Pencil, 
  Circle, 
  ArrowRight, 
  Square,
  Trash2,
  X
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Tool = 'pointer' | 'circle' | 'arrow' | 'freehand' | 'rectangle' | null;

interface RemoteAssistanceToolbarProps {
  activeTool: Tool;
  onToolChange: (tool: Tool) => void;
  activeColor: string;
  onColorChange: (color: string) => void;
  onClearAnnotations: () => void;
  onEndSession: () => void;
  isConnected: boolean;
  className?: string;
}

const COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#3b82f6', // blue
  '#8b5cf6', // purple
];

export function RemoteAssistanceToolbar({
  activeTool,
  onToolChange,
  activeColor,
  onColorChange,
  onClearAnnotations,
  onEndSession,
  isConnected,
  className,
}: RemoteAssistanceToolbarProps) {
  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: 'pointer', icon: <MousePointer2 className="h-4 w-4" />, label: 'Puntatore' },
    { id: 'freehand', icon: <Pencil className="h-4 w-4" />, label: 'Disegno libero' },
    { id: 'circle', icon: <Circle className="h-4 w-4" />, label: 'Cerchio' },
    { id: 'rectangle', icon: <Square className="h-4 w-4" />, label: 'Rettangolo' },
    { id: 'arrow', icon: <ArrowRight className="h-4 w-4" />, label: 'Freccia' },
  ];

  return (
    <div className={cn(
      'flex items-center gap-2 rounded-lg border bg-background/95 p-2 shadow-lg backdrop-blur',
      className
    )}>
      {/* Connection status */}
      <div className="flex items-center gap-2 border-r pr-2">
        <div className={cn(
          'h-2 w-2 rounded-full',
          isConnected ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'
        )} />
        <span className="text-xs text-muted-foreground">
          {isConnected ? 'Connesso' : 'Connessione...'}
        </span>
      </div>

      {/* Tools */}
      <div className="flex items-center gap-1">
        {tools.map(tool => (
          <Button
            key={tool.id}
            variant={activeTool === tool.id ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onToolChange(tool.id)}
            title={tool.label}
            className="h-8 w-8 p-0"
          >
            {tool.icon}
          </Button>
        ))}
      </div>

      {/* Separator */}
      <div className="h-6 w-px bg-border" />

      {/* Colors */}
      <div className="flex items-center gap-1">
        {COLORS.map(color => (
          <button
            key={color}
            onClick={() => onColorChange(color)}
            className={cn(
              'h-6 w-6 rounded-full border-2 transition-transform hover:scale-110',
              activeColor === color ? 'border-foreground scale-110' : 'border-transparent'
            )}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>

      {/* Separator */}
      <div className="h-6 w-px bg-border" />

      {/* Actions */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onClearAnnotations}
        title="Cancella annotazioni"
        className="h-8 w-8 p-0"
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      <Button
        variant="destructive"
        size="sm"
        onClick={onEndSession}
        className="gap-1"
      >
        <X className="h-4 w-4" />
        Termina
      </Button>
    </div>
  );
}
