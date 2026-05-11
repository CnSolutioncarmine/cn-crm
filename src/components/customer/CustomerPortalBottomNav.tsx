import { useState } from 'react';
import { 
  Home, Printer, Wrench, FileText, Receipt, 
  CalendarCheck, TrendingUp, FolderOpen, Star, 
  GraduationCap, Settings, BookOpen, Globe, 
  MoreHorizontal, X
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';

interface CustomerPortalBottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  openTickets: number;
}

interface TabItem {
  value: string;
  icon: React.ElementType;
  label: string;
  badge?: number;
}

const primaryTabs: TabItem[] = [
  { value: 'dashboard', icon: Home, label: 'Home' },
  { value: 'machines', icon: Printer, label: 'Macchine' },
  { value: 'tickets', icon: Wrench, label: 'Ticket' },
  { value: 'contracts', icon: FileText, label: 'Contratti' },
];

const secondaryTabs: TabItem[] = [
  { value: 'invoices', icon: Receipt, label: 'Fatture' },
  { value: 'consumption', icon: TrendingUp, label: 'Consumi' },
  { value: 'documents', icon: FolderOpen, label: 'Documenti' },
  { value: 'appointments', icon: CalendarCheck, label: 'Appuntamenti' },
  { value: 'ratings', icon: Star, label: 'Valutazioni' },
  { value: 'training', icon: GraduationCap, label: 'Corsi' },
  { value: 'profile', icon: Settings, label: 'Profilo' },
  { value: 'guide', icon: BookOpen, label: 'Guida' },
  { value: 'website', icon: Globe, label: 'Sito Web' },
];

export function CustomerPortalBottomNav({ activeTab, onTabChange, openTickets }: CustomerPortalBottomNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isSecondaryActive = secondaryTabs.some(t => t.value === activeTab);

  const handleSecondaryTab = (tab: string) => {
    onTabChange(tab);
    setMoreOpen(false);
  };

  return (
    <>
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t z-50">
        <div className="safe-area-bottom">
          <nav className="grid grid-cols-5 h-16">
            {primaryTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => onTabChange(tab.value)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-0.5 relative transition-colors touch-manipulation active:scale-95",
                    isActive ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[9px] font-medium">{tab.label}</span>
                  {tab.value === 'tickets' && openTickets > 0 && (
                    <span className="absolute top-2 right-1/4 w-2 h-2 bg-destructive rounded-full" />
                  )}
                  {isActive && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
                  )}
                </button>
              );
            })}
            
            {/* More button */}
            <button
              onClick={() => setMoreOpen(true)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 relative transition-colors touch-manipulation active:scale-95",
                isSecondaryActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[9px] font-medium">Altro</span>
              {isSecondaryActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
              )}
            </button>
          </nav>
        </div>
      </div>

      {/* More menu as bottom sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl px-2 pb-8">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-sm">Altre sezioni</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-3 gap-1">
            {secondaryTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => handleSecondaryTab(tab.value)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-xl transition-colors touch-manipulation active:scale-95",
                    isActive 
                      ? "bg-primary/10 text-primary" 
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="text-[10px] font-medium">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
