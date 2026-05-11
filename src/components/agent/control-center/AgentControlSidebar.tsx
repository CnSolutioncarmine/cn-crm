import { NavLink, useParams } from "react-router-dom";
import {
  Home, Network, Printer, Phone, Camera, Battery,
  HardDrive, Cable, Zap, Brain, BarChart3, ScrollText, Settings, ArrowLeft, BookOpen,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar, SidebarHeader,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  badge?: number;
  badgeVariant?: "default" | "destructive" | "secondary";
  end?: boolean;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

interface Props {
  counters?: {
    devices?: number;
    alerts?: number;
    discoveries?: number;
  };
}

export function AgentControlSidebar({ counters = {} }: Props) {
  const { agentId } = useParams<{ agentId: string }>();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const base = `/agent-control-center/${agentId}`;

  const sections: NavSection[] = [
    {
      label: "Operazioni",
      items: [
        { to: base, label: "Home", icon: Home, end: true },
        { to: `${base}/network`, label: "Rete", icon: Network, badge: counters.discoveries },
        { to: `${base}/printers`, label: "Stampanti", icon: Printer, badge: counters.devices },
        { to: `${base}/voip`, label: "VoIP", icon: Phone },
        { to: `${base}/cameras`, label: "Camere", icon: Camera },
        { to: `${base}/ups`, label: "UPS", icon: Battery },
        { to: `${base}/nas`, label: "NAS", icon: HardDrive },
        { to: `${base}/switches`, label: "Switch", icon: Cable },
      ],
    },
    {
      label: "Intelligence",
      items: [
        { to: `${base}/energy`, label: "Energy", icon: Zap },
        { to: `${base}/ai`, label: "AI / ML", icon: Brain },
        { to: `${base}/benchmarks`, label: "Benchmark", icon: BarChart3 },
      ],
    },
    {
      label: "Sistema",
      items: [
        { to: `${base}/logs`, label: "Logs", icon: ScrollText, badge: counters.alerts, badgeVariant: "destructive" },
        { to: `${base}/config`, label: "Config", icon: Settings },
        { to: `/docs/agent-install`, label: "Quick-Start", icon: BookOpen },
      ],
    },
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Torna al CRM">
              <NavLink to="/mps-agent" className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="text-xs font-medium">Torna agli Agent</span>}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {sections.map((section) => (
          <SidebarGroup key={section.label}>
            {!collapsed && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild tooltip={item.label}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2 w-full",
                            isActive && "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          )
                        }
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="flex-1">{item.label}</span>}
                        {!collapsed && item.badge != null && item.badge > 0 && (
                          <Badge
                            variant={item.badgeVariant || "secondary"}
                            className="h-5 px-1.5 text-[10px]"
                          >
                            {item.badge > 99 ? "99+" : item.badge}
                          </Badge>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
