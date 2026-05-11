import React from 'react';
import { Button } from '@/components/ui/button';
import { QuickAction } from '@/hooks/useTicketAIChat';
import { 
  Lightbulb, 
  FileText, 
  Mail, 
  ListChecks, 
  Package,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AIQuickActionsProps {
  onAction: (action: QuickAction) => void;
  disabled?: boolean;
  className?: string;
}

const quickActions: { action: QuickAction; label: string; icon: React.ReactNode; description: string }[] = [
  {
    action: 'suggest_solution',
    label: 'Risolvi',
    icon: <Lightbulb className="h-4 w-4" />,
    description: 'Suggerisci soluzioni'
  },
  {
    action: 'generate_report',
    label: 'Report',
    icon: <FileText className="h-4 w-4" />,
    description: 'Genera report intervento'
  },
  {
    action: 'draft_email',
    label: 'Email',
    icon: <Mail className="h-4 w-4" />,
    description: 'Scrivi email cliente'
  },
  {
    action: 'summarize',
    label: 'Riepiloga',
    icon: <ListChecks className="h-4 w-4" />,
    description: 'Riepiloga situazione'
  },
  {
    action: 'suggest_parts',
    label: 'Ricambi',
    icon: <Package className="h-4 w-4" />,
    description: 'Suggerisci ricambi'
  }
];

export function AIQuickActions({ onAction, disabled, className }: AIQuickActionsProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        <span>Azioni rapide AI</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {quickActions.map(({ action, label, icon, description }) => (
          <Button
            key={action}
            variant="outline"
            size="sm"
            onClick={() => onAction(action)}
            disabled={disabled}
            className="gap-1.5 h-8"
            title={description}
          >
            {icon}
            <span className="hidden sm:inline">{label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
