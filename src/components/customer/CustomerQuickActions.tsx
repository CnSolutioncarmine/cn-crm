import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Bot, Gauge, Phone, MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CustomerQuickActionsProps {
  onNewTicket: () => void;
  onMeterReading: () => void;
  onContactSupport: () => void;
}

export function CustomerQuickActions({ 
  onNewTicket, 
  onMeterReading, 
  onContactSupport 
}: CustomerQuickActionsProps) {
  const navigate = useNavigate();
  
  const actions = [
    {
      label: 'Apri Ticket',
      icon: Bot,
      onClick: () => window.dispatchEvent(new Event('open-sara-chat')),
      variant: 'default' as const,
      description: 'Chiedi a Sara AI'
    },
    {
      label: 'Chat AI',
      icon: Bot,
      onClick: () => navigate('/cliente/chat'),
      variant: 'outline' as const,
      description: 'Assistente virtuale',
      highlight: true
    },
    {
      label: 'Lettura Contatore',
      icon: Gauge,
      onClick: onMeterReading,
      variant: 'outline' as const,
      description: 'Inserisci lettura'
    },
    {
      label: 'Chiama',
      icon: Phone,
      onClick: () => window.open('tel:+393667157421', '_self'),
      variant: 'outline' as const,
      description: '366 715 7421'
    }
  ];

  return (
    <Card className="bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 mb-2.5">
          <MessageCircle className="h-4 w-4 text-primary" />
          <span className="text-xs sm:text-sm font-medium">Azioni Rapide</span>
        </div>
        <div className="grid grid-cols-2 xs:grid-cols-4 gap-2">
          {actions.map((action, idx) => (
            <Button
              key={idx}
              variant={action.variant}
              size="sm"
              onClick={action.onClick}
              className={`h-auto min-h-[52px] py-2.5 flex-col gap-1 text-center active:scale-95 transition-transform ${action.highlight ? 'border-primary/50 bg-primary/5' : ''}`}
            >
              <action.icon className={`h-4 w-4 ${action.highlight ? 'text-primary' : ''}`} />
              <span className="text-[10px] sm:text-xs font-medium leading-tight">{action.label}</span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
