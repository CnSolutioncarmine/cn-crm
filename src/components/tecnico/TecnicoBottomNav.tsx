import { ClipboardList, Play, MessageSquare, LayoutDashboard, BookOpen, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

export type TecnicoTab = 'tickets' | 'chat' | 'planning' | 'kb' | 'active' | 'history' | 'storage' | 'more' | 'vehicle' | 'stats' | 'expenses' | 'route' | 'feedback' | 'summary' | 'map' | 'tools-check' | 'history-advanced' | 'before-after' | 'notifications' | 'team-benchmark' | 'quick-notes' | 'hr-ferie' | 'hr-timbrature' | 'hr-presenze' | 'hr-buste-paga' | 'price-lists' | 'settings' | 'van-inventory' | 'bulletin' | 'maintenance-checklist' | 'fleet-stats' | 'day-planner' | 'ink-status';

interface TecnicoBottomNavProps {
  activeTab: TecnicoTab;
  onTabChange: (tab: TecnicoTab) => void;
  hasActiveSession?: boolean;
  unreadMessages?: number;
}

export function TecnicoBottomNav({ activeTab, onTabChange, hasActiveSession, unreadMessages = 0 }: TecnicoBottomNavProps) {
  const tabs = [
    { id: 'tickets' as const, label: 'Ticket', icon: ClipboardList, tour: 'nav-tickets' },
    { id: 'chat' as const, label: 'Chat', icon: MessageSquare, badge: unreadMessages > 0 ? unreadMessages : undefined, tour: 'nav-chat' },
    { id: 'planning' as const, label: 'Dashboard', icon: LayoutDashboard, tour: 'nav-planning' },
    { id: 'kb' as const, label: 'KB', icon: BookOpen, tour: 'nav-kb' },
    { id: 'active' as const, label: 'In Corso', icon: Play, badge: hasActiveSession ? true : undefined, tour: 'nav-active' },
    { id: 'more' as const, label: 'Altro', icon: MoreHorizontal, tour: 'nav-more' },
  ];

  // Highlight "Altro" when viewing sub-tabs
  const subTabs: TecnicoTab[] = ['vehicle', 'stats', 'expenses', 'route', 'feedback', 'storage', 'more', 'summary', 'map', 'tools-check', 'history-advanced', 'before-after', 'notifications', 'team-benchmark', 'quick-notes', 'hr-ferie', 'hr-timbrature', 'hr-presenze', 'hr-buste-paga', 'price-lists', 'settings', 'van-inventory', 'bulletin', 'maintenance-checklist', 'day-planner'];
  const isMoreActive = subTabs.includes(activeTab);

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-sm border-t border-border safe-area-bottom z-50">
      <div className="flex justify-around items-center h-[60px] sm:h-16 max-w-lg mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.id === 'more' ? isMoreActive : activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              data-tour={tab.tour}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full relative transition-all duration-200 active:scale-90",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
            >
              <div className="relative">
                <Icon className={cn("h-5 w-5 transition-transform", isActive && "scale-110")} />
                {tab.badge && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse shadow-sm">
                    {typeof tab.badge === 'number' ? (tab.badge > 9 ? '9+' : tab.badge) : ''}
                  </span>
                )}
              </div>
              <span className={cn("text-[10px] sm:text-xs mt-0.5 font-medium transition-colors", isActive && "font-semibold")}>{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-6 h-[3px] bg-primary rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
