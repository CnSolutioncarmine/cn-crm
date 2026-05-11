import { useState } from 'react';
import { Plus, X, Wrench, Droplets, Phone, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CustomerPortalFABProps {
  onNewTicket: () => void;
  onRequestToner: () => void;
  onCallSupport: () => void;
  onMeterReading: () => void;
}

interface FABAction {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  color: string;
}

export function CustomerPortalFAB({ onNewTicket, onRequestToner, onCallSupport, onMeterReading }: CustomerPortalFABProps) {
  const [open, setOpen] = useState(false);

  const actions: FABAction[] = [
    { icon: Wrench, label: 'Apri ticket', onClick: onNewTicket, color: 'bg-primary text-primary-foreground' },
    { icon: Droplets, label: 'Richiedi toner', onClick: onRequestToner, color: 'bg-secondary text-secondary-foreground' },
    { icon: FileText, label: 'Lettura contatore', onClick: onMeterReading, color: 'bg-accent text-accent-foreground' },
    { icon: Phone, label: 'Chiama assistenza', onClick: onCallSupport, color: 'bg-destructive text-destructive-foreground' },
  ];

  const handleAction = (action: FABAction) => {
    setOpen(false);
    action.onClick();
  };

  return (
    <div className="sm:hidden fixed bottom-20 right-4 z-40">
      {/* Backdrop */}
      {open && (
        <div 
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-[-1]"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Action items */}
      <div className={cn(
        "flex flex-col-reverse gap-3 mb-3 transition-all duration-300",
        open ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      )}>
        {actions.map((action, i) => {
          const Icon = action.icon;
          return (
            <button
              key={i}
              onClick={() => handleAction(action)}
              className={cn(
                "flex items-center gap-2.5 ml-auto transition-all touch-manipulation active:scale-95",
                open ? "animate-fade-in" : ""
              )}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <span className="text-xs font-medium bg-card text-card-foreground px-3 py-1.5 rounded-full shadow-md border whitespace-nowrap">
                {action.label}
              </span>
              <div className={cn("w-10 h-10 rounded-full flex items-center justify-center shadow-lg", action.color)}>
                <Icon className="h-4 w-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main FAB button */}
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "w-14 h-14 rounded-full flex items-center justify-center shadow-lg ml-auto transition-all duration-300 touch-manipulation active:scale-95",
          open 
            ? "bg-muted text-muted-foreground rotate-45" 
            : "bg-primary text-primary-foreground shadow-glow"
        )}
      >
        {open ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
      </button>
    </div>
  );
}
