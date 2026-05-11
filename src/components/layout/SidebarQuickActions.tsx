import { LayoutDashboard, Wrench, MessageSquare, Plus, Star } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useSidebarBadges } from "@/hooks/useSidebarBadges";

interface QuickAction {
  label: string;
  href: string;
  icon: React.ElementType;
  badgeKey?: keyof ReturnType<typeof useSidebarBadges>['badges'];
}

const quickActions: QuickAction[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Ticket", href: "/ticket", icon: Wrench, badgeKey: "openTickets" },
  { label: "Chat", href: "/chat", icon: MessageSquare, badgeKey: "unreadMessages" },
];

interface SidebarQuickActionsProps {
  onNavigate?: () => void;
  isCollapsed?: boolean;
}

export function SidebarQuickActions({ onNavigate, isCollapsed = false }: SidebarQuickActionsProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { badges } = useSidebarBadges();

  const handleClick = (href: string) => {
    navigate(href);
    onNavigate?.();
  };

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname.startsWith(href);
  };

  if (isCollapsed) {
    return (
      <div className="flex flex-col items-center gap-1 px-2 py-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          const badge = action.badgeKey ? badges[action.badgeKey] : 0;
          const active = isActive(action.href);

          return (
            <button
              key={action.href}
              onClick={() => handleClick(action.href)}
              className={cn(
                "relative p-2.5 rounded-xl transition-all duration-200",
                active
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
              title={action.label}
            >
              <Icon className="w-5 h-5" />
              {badge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {badge > 9 ? '9+' : badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="px-3 py-3 border-b border-sidebar-border">
      <div className="flex items-center gap-1.5 mb-2">
        <Star className="w-3 h-3 text-sidebar-foreground/50" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
          Accesso Rapido
        </span>
      </div>
      <div className="flex gap-1.5">
        {quickActions.map((action) => {
          const Icon = action.icon;
          const badge = action.badgeKey ? badges[action.badgeKey] : 0;
          const active = isActive(action.href);

          return (
            <button
              key={action.href}
              onClick={() => handleClick(action.href)}
              className={cn(
                "relative flex-1 flex flex-col items-center gap-1 py-2 rounded-xl transition-all duration-200",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-sidebar-accent/50 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <div className="relative">
                <Icon className="w-4 h-4" />
                {badge > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[16px] h-4 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium">{action.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
