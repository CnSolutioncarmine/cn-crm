import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  ShoppingCart, 
  Printer, 
  Settings, 
  BarChart3,
  Bell,
  LogOut,
  ChevronRight,
  ChevronDown,
  UserCog,
  Truck,
  Wrench,
  Package,
  Building2,
  X,
  Download,
  User,
  MessageSquare,
  LineChart,
  Kanban,
  Globe,
  GraduationCap,
  Receipt,
  Activity,
  Warehouse,
  Factory,
  CalendarClock,
  CreditCard,
  Search,
  FileStack,
  Zap,
  TrendingUp,
  Target,
  Calendar,
  Clock,
  BookMarked,
  Boxes,
  Car,
  ClipboardList,
  BookOpen,
  FileSignature,
  FolderOpen,
  Headphones,
  Star,
  History,
  Brain,
  Eye,
  Tags,
  UserPlus,
  Shield,
  ShieldCheck,
  Megaphone,
  QrCode,
  MapPin,
  Radio,
  Stethoscope
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import logoImage from "@/assets/logo-cn-solution.png";
import { CompanySwitcher } from "./CompanySwitcher";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarQuickActions } from "./SidebarQuickActions";
import { useSidebarBadges } from "@/hooks/useSidebarBadges";
import { useSidebarPreferences } from "@/hooks/useSidebarPreferences";
import { isGroupAllowedForRole, isStandaloneItemAllowedForRole } from "@/lib/companyRoleAccess";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
  badgeKey?: keyof ReturnType<typeof useSidebarBadges>['badges'];
  children?: { label: string; href: string; requireHR?: boolean }[];
  requireHR?: boolean;
  requireAdmin?: boolean;
  hideForCommerciale?: boolean;
}

interface NavGroup {
  label: string;
  icon: React.ElementType;
  items: NavItem[];
  requireHR?: boolean;
  requireAdmin?: boolean;
}

interface FlatNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  group?: string;
  requireHR?: boolean;
  requireAdmin?: boolean;
}

interface MobileSidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { employee, role, signOut, isAdmin, canAccessHR } = useAuthContext();
  const effectiveCompanyRole = employee?.company_role || (role && role !== 'admin' && role !== 'hr' && role !== 'user' ? role : undefined);
  const { badges } = useSidebarBadges();
  const { recentItems, favoriteItems } = useSidebarPreferences();

  // Grouped navigation
  const navGroups: NavGroup[] = [
    {
      label: "Clienti",
      icon: Users,
      items: [
        { label: "Dashboard CRM", href: "/crm-dashboard", icon: BarChart3 },
        { label: "Clienti", href: "/clienti", icon: Users },
        { label: "Lead", href: "/leads", icon: UserPlus },
      ]
    },
    {
      label: "Vendite",
      icon: ShoppingCart,
      items: [
        { label: "Vendite", href: "/vendite", icon: ShoppingCart },
        { label: "Pipeline", href: "/pipeline", icon: Kanban },
        { label: "Automazioni CRM", href: "/pipeline/automations", icon: Zap },
        { 
          label: "Preventivi", 
          href: "/preventivi", 
          icon: FileText,
          children: [
            { label: "Noleggio", href: "/preventivi/noleggio" },
            { label: "Vendita", href: "/preventivi/vendita" },
            { label: "Siti Web", href: "/preventivi/web" },
          ]
        },
        { label: "Contratti", href: "/contratti", icon: FileSignature },
        { label: "Gruppi Contratto", href: "/gruppi-contratto", icon: Package },
        { label: "Commissioni", href: "/commissioni", icon: ClipboardList },
        { label: "Segnalatori", href: "/segnalatori", icon: Users },
        { label: "Segnalazioni", href: "/segnalazioni-commerciali", icon: TrendingUp },
        { label: "Report Commerciale", href: "/report/commerciale", icon: TrendingUp },
        { label: "Target", href: "/vendite/target", icon: Target },
        { label: "Servizi", href: "/vendite/servizi", icon: Wrench },
        
      ]
    },
    {
      label: "Venditori Esterni",
      icon: Stethoscope,
      items: [
        { label: "Dashboard", href: "/venditori-esterni#dashboard", icon: BarChart3 },
        { label: "Preventivi", href: "/venditori-esterni#preventivi", icon: FileText },
        { label: "Pratiche", href: "/venditori-esterni#pratiche", icon: ClipboardList },
        { label: "Vendor", href: "/venditori-esterni#vendor", icon: Users },
        { label: "Back Office", href: "/venditori-esterni#backoffice", icon: UserCog },
      ]
    },
    {
      label: "Marketing",
      icon: Megaphone,
      items: [
        { label: "Marketing", href: "/marketing", icon: Megaphone },
        { label: "QR Code", href: "/marketing/qr-code", icon: QrCode },
        { label: "Etichette Stampanti", href: "/marketing/etichette-stampanti", icon: QrCode },
      ]
    },
    {
      label: "Servizi Web",
      icon: Globe,
      items: [
        { label: "Contratti Web", href: "/contratti-web", icon: FileSignature },
        { label: "Progetti Web", href: "/progetti-web", icon: Globe },
        { label: "Catalogo Servizi", href: "/catalogo-servizi-web", icon: BookOpen },
      ]
    },
    {
      label: "E-commerce",
      icon: ShoppingCart,
      items: [
        { label: "Catalogo Prodotti", href: "/prodotti", icon: Package },
        { label: "Listini Vendita", href: "/listini-vendita", icon: Tags },
        { label: "Pricing Intelligence", href: "/ecommerce/pricing", icon: TrendingUp, requireAdmin: true },
        { label: "Impostazioni Shop", href: "/ecommerce/impostazioni", icon: Settings, requireAdmin: true },
        { label: "Pagine Sito", href: "/ecommerce/pagine-sito", icon: FileText, requireAdmin: true },
      ]
    },
    {
      label: "Parco Macchine",
      icon: Printer,
      items: [
        { label: "MIF", href: "/macchine", icon: Printer },
        { label: "Modelli Macchine", href: "/modelli", icon: Boxes, hideForCommerciale: true },
        { label: "MPS Monitor", href: "/mps-monitor", icon: Activity, hideForCommerciale: true },
        { label: "Fleet Dashboard", href: "/mps-fleet", icon: Printer, hideForCommerciale: true },
        { label: "CN Agent", href: "/mps-agent", icon: Activity, hideForCommerciale: true },
        { label: "Dash. Cliente", href: "/mps-client-dashboard", icon: LayoutDashboard, hideForCommerciale: true },
        { label: "Dash. Tecnica", href: "/mps-technical-dashboard", icon: Wrench, hideForCommerciale: true },
        { label: "Dash. Commerciale", href: "/mps-commercial-dashboard", icon: TrendingUp, hideForCommerciale: true },
        { label: "Dash. Logistica", href: "/mps-logistics-dashboard", icon: Truck, hideForCommerciale: true },
        { label: "KPI & Analytics", href: "/mps-kpi", icon: BarChart3, hideForCommerciale: true },
        { label: "Zyxel Nebula", href: "/zyxel-nebula", icon: Shield, hideForCommerciale: true },
        { label: "Garanzie", href: "/parco-macchine/garanzie", icon: ShieldCheck, hideForCommerciale: true },
      ]
    },
    {
      label: "Assistenza",
      icon: Headphones,
      items: [
        { label: "Ticket", href: "/ticket", icon: Wrench, badgeKey: "openTickets" },
        { label: "KPI Assistenza", href: "/ticket/kpi", icon: BarChart3 },
        { label: "Calendario", href: "/ticket/calendario", icon: Calendar },
        { label: "SLA", href: "/ticket/automazioni", icon: Clock },
        { label: "Team — Mappa Live", href: "/team/mappa-live", icon: MapPin },
        { label: "Team — Attività Live", href: "/team/attivita-live", icon: Radio },
        { label: "Monitor Chat AI", href: "/assistenza-ai-monitor", icon: Eye, requireAdmin: true },
        { label: "AI Training Center", href: "/ai-training-center", icon: Brain, requireAdmin: true },
        { label: "Guide Tecniche", href: "/assistenza/guide", icon: BookMarked },
        { label: "Materiali", href: "/assistenza/materiali", icon: Boxes },
        { label: "Automezzi", href: "/assistenza/automezzi", icon: Car },
        { label: "Listini Servizio", href: "/assistenza/listini", icon: ClipboardList },
        { label: "Listini Prodotti", href: "/assistenza/listini-prodotti", icon: Tags },
      ]
    },
    {
      label: "Magazzino & Logistica",
      icon: Warehouse,
      items: [
        { label: "Magazzino", href: "/magazzino", icon: Warehouse },
        { 
          label: "Spedizioni", 
          href: "/spedizioni", 
          icon: Truck,
          children: [
            { label: "Lista", href: "/spedizioni" },
            { label: "Zone", href: "/spedizioni/zone", requireHR: true },
            { label: "Città", href: "/spedizioni/citta", requireHR: true },
            { label: "Storico", href: "/spedizioni/storico" },
          ]
        },
      ]
    },
    {
      label: "Acquisti & Fornitori",
      icon: Factory,
      items: [
        { label: "Fornitori", href: "/fornitori", icon: Factory },
        { label: "Ordini Acquisto", href: "/ordini-acquisto", icon: ShoppingCart },
      ]
    },
    {
      label: "Contabilità",
      icon: Receipt,
      items: [
        { label: "Fatturazione", href: "/fatturazione", icon: Receipt, badgeKey: "overdueInvoices" },
        { label: "Documenti ERP", href: "/documenti-erp", icon: FileText },
        { label: "Scadenziario", href: "/scadenziario", icon: CalendarClock },
        { label: "Incassi", href: "/incassi", icon: CreditCard },
        { label: "Template Fatture", href: "/fatture/template", icon: FileStack },
      ]
    },
    {
      label: "Risorse Umane",
      icon: UserCog,
      items: [
        { label: "Dashboard HR", href: "/hr/dashboard", icon: BarChart3, requireHR: true },
        { label: "Dipendenti", href: "/hr/dipendenti", icon: Users, requireHR: true },
        { label: "Formazione Gestione", href: "/hr/formazione", icon: GraduationCap, requireHR: true },
        { label: "Presenze", href: "/hr/presenze", icon: UserCog, requireHR: true },
        { label: "Timbrature", href: "/hr/timbrature", icon: UserCog },
        { label: "La Mia Formazione", href: "/formazione", icon: GraduationCap },
        { label: "Ferie e Permessi", href: "/hr/ferie", icon: UserCog },
        { label: "Note Spese", href: "/hr/spese", icon: UserCog },
        { label: "Buste Paga", href: "/hr/buste-paga", icon: FolderOpen },
      ]
    },
  ];

  const standaloneItems: NavItem[] = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
  ];

  const bottomNavItems: NavItem[] = [
    { label: "Report", href: "/report", icon: BarChart3, requireHR: true },
    { label: "Analytics", href: "/analytics", icon: LineChart, requireAdmin: true },
    { label: "Notifiche", href: "/notifiche", icon: Bell, badgeKey: "unreadNotifications" },
    { label: "Impostazioni", href: "/impostazioni", icon: Settings },
  ];

  // Get item label from href
  const getItemLabelFromHref = useCallback((href: string): string => {
    const allItems = [
      ...standaloneItems,
      ...navGroups.flatMap(g => g.items),
      ...bottomNavItems
    ];
    return allItems.find(i => i.href === href)?.label || href;
  }, []);

  // Get icon from href
  const getItemIconFromHref = useCallback((href: string): React.ElementType => {
    const allItems = [
      ...standaloneItems,
      ...navGroups.flatMap(g => g.items),
      ...bottomNavItems
    ];
    return allItems.find(i => i.href === href)?.icon || LayoutDashboard;
  }, []);

  // Flatten all navigation items for search
  const flatNavItems = useMemo<FlatNavItem[]>(() => {
    const items: FlatNavItem[] = [];
    
    standaloneItems.forEach(item => {
      items.push({ label: item.label, href: item.href, icon: item.icon });
    });
    
    navGroups.forEach(group => {
      group.items.forEach(item => {
        items.push({ 
          label: item.label, 
          href: item.href, 
          icon: item.icon, 
          group: group.label,
          requireHR: item.requireHR,
          requireAdmin: item.requireAdmin
        });
        if (item.children) {
          item.children.forEach(child => {
            items.push({ 
              label: `${child.label}`, 
              href: child.href, 
              icon: item.icon,
              group: `${group.label} > ${item.label}`,
              requireHR: child.requireHR
            });
          });
        }
      });
    });
    
    bottomNavItems.forEach(item => {
      items.push({ 
        label: item.label, 
        href: item.href, 
        icon: item.icon,
        requireHR: item.requireHR,
        requireAdmin: item.requireAdmin
      });
    });
    
    return items;
  }, []);

  // Filter items based on search query and permissions
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return [];
    
    const query = searchQuery.toLowerCase();
    return flatNavItems.filter(item => {
      if (item.requireAdmin && !isAdmin) return false;
      if (item.requireHR && !canAccessHR) return false;
      
      return item.label.toLowerCase().includes(query) || 
             (item.group && item.group.toLowerCase().includes(query));
    }).slice(0, 6);
  }, [searchQuery, flatNavItems, isAdmin, canAccessHR]);

  const toggleGroup = (label: string) => {
    setExpandedGroups(prev => 
      prev.includes(label) 
        ? prev.filter(item => item !== label)
        : [...prev, label]
    );
  };

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname.startsWith(href);
  };

  const isGroupActive = (group: NavGroup) => {
    return group.items.some(item => {
      if (isActive(item.href)) return true;
      if (item.children) {
        return item.children.some(child => location.pathname === child.href);
      }
      return false;
    });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
    onOpenChange(false);
  };

  const handleNavClick = (href: string) => {
    navigate(href);
    setSearchQuery("");
    onOpenChange(false);
  };

  const shouldShowItem = (item: NavItem) => {
    if (item.requireAdmin && !isAdmin) return false;
    if (item.requireHR && !canAccessHR) return false;
    if (item.hideForCommerciale && effectiveCompanyRole === 'commerciale') return false;
    if (!isStandaloneItemAllowedForRole(item.label, effectiveCompanyRole, isAdmin)) return false;
    return true;
  };

  const shouldShowChild = (child: { label: string; href: string; requireHR?: boolean }) => {
    if (child.requireHR && !canAccessHR) return false;
    return true;
  };

  const shouldShowGroup = (group: NavGroup) => {
    if (group.requireAdmin && !isAdmin) return false;
    if (group.requireHR && !canAccessHR) return false;
    if (!isGroupAllowedForRole(group.label, effectiveCompanyRole, isAdmin)) return false;
    return group.items.some(shouldShowItem);
  };

  const getRoleBadge = () => {
    if (isAdmin) return { label: "Admin", variant: "default" as const };
    if (role === 'hr') return { label: "HR", variant: "secondary" as const };
    return { label: "Dipendente", variant: "outline" as const };
  };

  const roleBadge = getRoleBadge();

  const toggleItem = (label: string) => {
    setExpandedItems(prev => 
      prev.includes(label) 
        ? prev.filter(i => i !== label)
        : [...prev, label]
    );
  };

  const getBadgeForItem = (item: NavItem): number | undefined => {
    if (item.badgeKey) {
      const value = badges[item.badgeKey];
      return value > 0 ? value : undefined;
    }
    return item.badge;
  };

  const renderNavItem = (item: NavItem) => {
    const isItemActive = isActive(item.href);
    const badge = getBadgeForItem(item);
    
    if (item.children) {
      const isExpanded = expandedItems.includes(item.label);
      const hasActiveChild = item.children.some(c => location.pathname === c.href);
      
      return (
        <div key={item.label}>
          <button
            onClick={() => toggleItem(item.label)}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98]",
              hasActiveChild
                ? "bg-primary/10 text-primary"
                : "text-foreground/80 hover:bg-muted"
            )}
          >
            <item.icon className="w-4 h-4" />
            <span className="flex-1 text-left">{item.label}</span>
            <ChevronDown className={cn(
              "w-4 h-4 transition-transform",
              (isExpanded || hasActiveChild) && "rotate-180"
            )} />
          </button>
          {(isExpanded || hasActiveChild) && (
            <div className="ml-7 mt-1 space-y-0.5 border-l-2 border-border pl-3">
              {item.children.filter(shouldShowChild).map((child) => (
                <button
                  key={child.href}
                  onClick={() => handleNavClick(child.href)}
                  className={cn(
                    "block w-full text-left px-3 py-2 rounded-lg text-sm transition-all",
                    location.pathname === child.href
                      ? "bg-primary text-primary-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  {child.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <button
        key={item.href}
        onClick={() => handleNavClick(item.href)}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98]",
          isItemActive
            ? "bg-primary text-primary-foreground"
            : "text-foreground/80 hover:bg-muted"
        )}
      >
        <item.icon className="w-4 h-4" />
        <span>{item.label}</span>
        {badge && badge > 0 && (
          <Badge variant="destructive" className="ml-auto h-5 min-w-5 text-[10px] justify-center animate-pulse">
            {badge > 9 ? '9+' : badge}
          </Badge>
        )}
      </button>
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent 
        side="left" 
        className="w-[85vw] max-w-[320px] p-0 flex flex-col bg-background border-r border-border"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>Menu navigazione</SheetTitle>
        </SheetHeader>
        
        {/* Header con Logo */}
        <div className="flex items-center justify-between px-4 h-14 border-b bg-card">
          <div className="flex items-center gap-3">
            <img 
              src={logoImage} 
              alt="CN SOLUTION" 
              className="h-8 w-auto"
            />
            <span className="font-semibold text-foreground text-lg">CRM</span>
          </div>
          <button 
            onClick={() => onOpenChange(false)} 
            className="p-2 -mr-2 rounded-full hover:bg-muted transition-colors active:scale-95"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        {/* Company Switcher */}
        <div className="px-3 py-2 border-b bg-muted/30">
          <CompanySwitcher />
        </div>

        {/* Quick Actions */}
        <div className="border-b">
          <SidebarQuickActions onNavigate={() => onOpenChange(false)} />
        </div>

        {/* Search Bar */}
        <div className="px-3 py-2 border-b relative">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Cerca pagina..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-10 bg-muted/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          
          {/* Search Results */}
          {searchQuery && filteredItems.length > 0 && (
            <div className="absolute left-3 right-3 top-full mt-1 bg-popover border border-border rounded-xl shadow-lg z-50 overflow-hidden">
              {filteredItems.map((item) => (
                <button
                  key={item.href}
                  onClick={() => handleNavClick(item.href)}
                  className="w-full flex items-center gap-3 px-3 py-3 text-sm hover:bg-accent transition-colors text-left active:bg-accent/80"
                >
                  <item.icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <span className="text-foreground block truncate">{item.label}</span>
                    {item.group && (
                      <span className="text-xs text-muted-foreground block truncate">
                        {item.group}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
          
          {searchQuery && filteredItems.length === 0 && (
            <div className="absolute left-3 right-3 top-full mt-1 bg-popover border border-border rounded-xl shadow-lg z-50 p-3 text-sm text-muted-foreground text-center">
              Nessun risultato
            </div>
          )}
        </div>

        {/* Favorites & Recent */}
        {(favoriteItems.length > 0 || recentItems.length > 0) && (
          <div className="px-3 py-2 border-b space-y-2">
            {favoriteItems.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <Star className="w-3 h-3 text-muted-foreground" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Preferiti
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {favoriteItems.slice(0, 4).map(href => {
                    const Icon = getItemIconFromHref(href);
                    const active = isActive(href);
                    return (
                      <button
                        key={href}
                        onClick={() => handleNavClick(href)}
                        className={cn(
                          "flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs transition-colors",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{getItemLabelFromHref(href)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {recentItems.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <History className="w-3 h-3 text-muted-foreground" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Recenti
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentItems.slice(0, 3).filter(href => href !== location.pathname).map(href => {
                    const Icon = getItemIconFromHref(href);
                    return (
                      <button
                        key={href}
                        onClick={() => handleNavClick(href)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Icon className="w-3 h-3" />
                        <span>{getItemLabelFromHref(href)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Navigation con ScrollArea */}
        <ScrollArea className="flex-1">
          <nav className="px-2 py-3 space-y-2">
            {/* Dashboard */}
            {standaloneItems.filter(shouldShowItem).map((item) => {
              const isItemActive = isActive(item.href);
              return (
                <button
                  key={item.href}
                  onClick={() => handleNavClick(item.href)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-all active:scale-[0.98]",
                    isItemActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <div className={cn(
                    "p-2 rounded-lg",
                    isItemActive ? "bg-primary-foreground/20" : "bg-muted"
                  )}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <span>{item.label}</span>
                </button>
              );
            })}

            {/* Grouped Navigation */}
            {navGroups.filter(shouldShowGroup).map((group) => {
              const isExpanded = expandedGroups.includes(group.label);
              const groupActive = isGroupActive(group);
              
              return (
                <div key={group.label} className="space-y-1">
                  <button
                    onClick={() => toggleGroup(group.label)}
                    className={cn(
                      "w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wide transition-all",
                      groupActive
                        ? "bg-primary/10 text-primary"
                        : isExpanded
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    <div className="relative">
                      <group.icon className="w-4 h-4" />
                      {groupActive && !isExpanded && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-primary rounded-full" />
                      )}
                    </div>
                    <span className="flex-1 text-left">{group.label}</span>
                    <ChevronRight className={cn(
                      "w-4 h-4 transition-transform",
                      isExpanded && "rotate-90"
                    )} />
                  </button>
                  
                  {isExpanded && (
                    <div className="ml-2 space-y-0.5 animate-in slide-in-from-top-2">
                      {group.items.filter(shouldShowItem).map(renderNavItem)}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <Separator className="my-2 mx-4" />

          {/* Bottom Navigation Items */}
          <nav className="px-2 py-2 space-y-1">
            {bottomNavItems.filter(shouldShowItem).map((item) => {
              const isItemActive = isActive(item.href);
              const badge = getBadgeForItem(item);
              return (
                <button
                  key={item.label}
                  onClick={() => handleNavClick(item.href)}
                  className={cn(
                    "flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98]",
                    isItemActive
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.label}</span>
                  {badge && badge > 0 && (
                    <Badge variant="destructive" className="ml-auto h-5 min-w-5 text-[10px] justify-center animate-pulse">
                      {badge > 9 ? '9+' : badge}
                    </Badge>
                  )}
                </button>
              );
            })}
          </nav>
        </ScrollArea>
        
        {/* User Profile Footer */}
        <div className="border-t bg-card p-3 safe-area-bottom">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-sm">
              {employee ? (
                <span className="text-sm font-bold text-primary-foreground">
                  {employee.first_name[0]}{employee.last_name[0]}
                </span>
              ) : (
                <User className="w-5 h-5 text-primary-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {employee ? `${employee.first_name} ${employee.last_name}` : "Utente"}
              </p>
              <Badge variant={roleBadge.variant} className="text-[10px] px-1.5 py-0 h-4 mt-0.5">
                {roleBadge.label}
              </Badge>
            </div>
            <button 
              onClick={handleSignOut}
              className="p-2.5 rounded-xl bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors active:scale-95"
              title="Esci"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
