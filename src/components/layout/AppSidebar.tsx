import { useState, useMemo, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Wrench, MessageSquare, ShoppingCart, Kanban, FileText,
  FileSignature, ClipboardList, TrendingUp, Printer, Boxes, Activity, Warehouse,
  Truck, Factory, Receipt, CalendarClock, CreditCard, UserCog, GraduationCap,
  FolderOpen, BarChart3, LineChart, Settings, Bell, Globe, BookOpen, Package,
  Tags, Headphones, Calendar, Clock, BookMarked, Car, Brain, Eye, Zap, UserPlus,
  FileStack, Search, ChevronLeft, ChevronRight, ChevronDown, LogOut, RefreshCw,
  Shield, ShieldCheck, Target, Megaphone, QrCode, MapPin, Radio, Stethoscope, ArrowLeftRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/contexts/AuthContext";
import { useSidebarPreferences } from "@/hooks/useSidebarPreferences";
import { useSidebarBadges } from "@/hooks/useSidebarBadges";
import { isGroupAllowedForRole, BOTTOM_NAV_SECTION_TO_GROUP } from "@/lib/companyRoleAccess";
import { CompanySwitcher } from "./CompanySwitcher";
import { SidebarTooltip } from "./SidebarTooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import logoImage from "@/assets/cn-solution-logo-white.png";
import { useQueryClient } from "@tanstack/react-query";

// ─── Nav Structure (mirrors CRMBottomNav) ───────────────────────────────────

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  badgeKey?: "openTickets" | "overdueInvoices" | "unreadMessages" | "unreadNotifications";
  requireHR?: boolean;
  requireAdmin?: boolean;
  hideForCommerciale?: boolean;
}

interface NavGroup {
  label: string;
  sectionTitle: string; // maps to BOTTOM_NAV_SECTION_TO_GROUP
  icon: React.ElementType;
  items: NavItem[];
  requireHR?: boolean;
  requireAdmin?: boolean;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Clienti", sectionTitle: "Clienti", icon: Users,
    items: [
      { label: "Dashboard CRM", href: "/crm-dashboard", icon: BarChart3 },
      { label: "Clienti", href: "/clienti", icon: Users },
      { label: "Lead", href: "/leads", icon: UserPlus },
    ],
  },
  {
    label: "Vendite", sectionTitle: "Vendite", icon: ShoppingCart,
    items: [
      { label: "Vendite", href: "/vendite", icon: ShoppingCart },
      { label: "Pipeline", href: "/pipeline", icon: Kanban },
      { label: "Automazioni", href: "/pipeline/automations", icon: Zap },
      { label: "Preventivi", href: "/preventivi", icon: FileText },
      { label: "Contratti", href: "/contratti", icon: FileSignature },
      { label: "Gruppi Contratto", href: "/gruppi-contratto", icon: Package },
      { label: "DDT Noleggio", href: "/ddt-noleggio", icon: Truck },
      { label: "Commissioni", href: "/commissioni", icon: ClipboardList },
      { label: "Segnalatori", href: "/segnalatori", icon: Users },
      { label: "Segnalazioni", href: "/segnalazioni-commerciali", icon: TrendingUp },
      { label: "Report Comm.", href: "/report/commerciale", icon: TrendingUp },
      { label: "Target", href: "/vendite/target", icon: Target },
      { label: "Servizi", href: "/vendite/servizi", icon: Wrench },
      
    ],
  },
  {
    label: "Venditori Esterni", sectionTitle: "Venditori Esterni", icon: Stethoscope,
    items: [
      { label: "Dashboard", href: "/venditori-esterni#dashboard", icon: BarChart3 },
      { label: "Preventivi", href: "/venditori-esterni#preventivi", icon: FileText },
      { label: "Pratiche", href: "/venditori-esterni#pratiche", icon: ClipboardList },
      { label: "Vendor", href: "/venditori-esterni#vendor", icon: Users },
      { label: "Back Office", href: "/venditori-esterni#backoffice", icon: UserCog },
    ],
  },
  {
    label: "Marketing", sectionTitle: "Marketing", icon: Megaphone,
    items: [
      { label: "Marketing", href: "/marketing", icon: Megaphone },
      { label: "QR Code", href: "/marketing/qr-code", icon: QrCode },
      { label: "Etichette Stampanti", href: "/marketing/etichette-stampanti", icon: QrCode },
    ],
  },
  {
    label: "Assistenza", sectionTitle: "Assistenza", icon: Headphones,
    items: [
      { label: "Ticket", href: "/ticket", icon: Wrench, badgeKey: "openTickets" },
      { label: "KPI", href: "/ticket/kpi", icon: BarChart3 },
      { label: "Calendario", href: "/ticket/calendario", icon: Calendar },
      { label: "SLA", href: "/ticket/automazioni", icon: Clock },
      { label: "Storico Notifiche", href: "/ticket/notifiche", icon: Bell },
      { label: "Team — Mappa Live", href: "/team/mappa-live", icon: MapPin },
      { label: "Team — Attività Live", href: "/team/attivita-live", icon: Radio },
      { label: "Monitor AI", href: "/assistenza-ai-monitor", icon: Eye, requireAdmin: true },
      { label: "AI Training", href: "/ai-training-center", icon: Brain, requireAdmin: true },
      { label: "Guide", href: "/assistenza/guide", icon: BookMarked },
      { label: "Materiali", href: "/assistenza/materiali", icon: Boxes },
      { label: "Automezzi", href: "/assistenza/automezzi", icon: Car },
      { label: "Listini Servizio", href: "/assistenza/listini", icon: ClipboardList },
      { label: "Listini Prodotti", href: "/assistenza/listini-prodotti", icon: Tags },
    ],
  },
  {
    label: "Parco Macchine", sectionTitle: "Parco Macchine", icon: Printer,
    items: [
      { label: "MIF", href: "/macchine", icon: Printer },
      { label: "Trasferimenti MIF", href: "/parco-macchine/trasferimenti", icon: ArrowLeftRight, hideForCommerciale: true },
      { label: "Modelli", href: "/modelli", icon: Boxes, hideForCommerciale: true },
      { label: "Consumabili", href: "/consumabili", icon: Package, hideForCommerciale: true },
      { label: "MPS Monitor", href: "/mps-monitor", icon: Activity, hideForCommerciale: true },
      { label: "Fleet", href: "/mps-fleet", icon: Printer, hideForCommerciale: true },
      { label: "CN Agent", href: "/mps-agent", icon: Activity, hideForCommerciale: true },
      { label: "Dash. Cliente", href: "/mps-client-dashboard", icon: LayoutDashboard, hideForCommerciale: true },
      { label: "Dash. Tecnica", href: "/mps-technical-dashboard", icon: Wrench, hideForCommerciale: true },
      { label: "Dash. Commerciale", href: "/mps-commercial-dashboard", icon: TrendingUp, hideForCommerciale: true },
      { label: "Dash. Logistica", href: "/mps-logistics-dashboard", icon: Truck, hideForCommerciale: true },
      { label: "KPI & Analytics", href: "/mps-kpi", icon: BarChart3, hideForCommerciale: true },
      { label: "Zyxel Nebula", href: "/zyxel-nebula", icon: Shield, hideForCommerciale: true },
      { label: "Garanzie", href: "/parco-macchine/garanzie", icon: ShieldCheck, hideForCommerciale: true },
    ],
  },
  {
    label: "E-commerce", sectionTitle: "E-commerce", icon: Package,
    items: [
      { label: "Prodotti", href: "/prodotti", icon: Package },
      { label: "Listini", href: "/listini-vendita", icon: Tags },
      { label: "Pricing", href: "/ecommerce/pricing", icon: TrendingUp, requireAdmin: true },
      { label: "Impostazioni", href: "/ecommerce/impostazioni", icon: Settings, requireAdmin: true },
      { label: "Pagine Sito", href: "/ecommerce/pagine-sito", icon: FileText, requireAdmin: true },
    ],
  },
  {
    label: "Servizi Web", sectionTitle: "Servizi Web", icon: Globe,
    items: [
      { label: "Contratti Web", href: "/contratti-web", icon: FileSignature },
      { label: "Progetti Web", href: "/progetti-web", icon: Globe },
      { label: "Catalogo", href: "/catalogo-servizi-web", icon: BookOpen },
    ],
  },
  {
    label: "Magazzino", sectionTitle: "Magazzino & Logistica", icon: Warehouse,
    items: [
      { label: "Magazzino", href: "/magazzino", icon: Warehouse },
      { label: "Spedizioni", href: "/spedizioni", icon: Truck },
      { label: "Fornitori", href: "/fornitori", icon: Factory },
      { label: "Ordini", href: "/ordini-acquisto", icon: ShoppingCart },
    ],
  },
  {
    label: "Contabilità", sectionTitle: "Contabilità", icon: Receipt,
    items: [
      { label: "Dashboard", href: "/billing-dashboard", icon: TrendingUp },
      { label: "Fatture", href: "/fatturazione", icon: Receipt },
      { label: "Doc ERP", href: "/documenti-erp", icon: FileText },
      { label: "Scadenziario", href: "/scadenziario", icon: CalendarClock },
      { label: "Incassi", href: "/incassi", icon: CreditCard },
      { label: "Template", href: "/fatture/template", icon: FileStack },
    ],
  },
  {
    label: "HR", sectionTitle: "HR & Amministrazione", icon: UserCog,
    items: [
      { label: "Dashboard HR", href: "/hr/dashboard", icon: BarChart3, requireHR: true },
      { label: "Dipendenti", href: "/hr/dipendenti", icon: Users, requireHR: true },
      { label: "Formazione Gest.", href: "/hr/formazione", icon: GraduationCap, requireHR: true },
      { label: "Presenze", href: "/hr/presenze", icon: UserCog, requireHR: true },
      { label: "DPI Gestione", href: "/hr/dpi", icon: ShieldCheck, requireHR: true },
      { label: "Timbrature", href: "/hr/timbrature", icon: UserCog },
      { label: "Ferie", href: "/hr/ferie", icon: UserCog },
      { label: "Note Spese", href: "/hr/spese", icon: UserCog },
      { label: "Buste Paga", href: "/hr/buste-paga", icon: FolderOpen },
      { label: "Formazione", href: "/formazione", icon: GraduationCap },
      { label: "Mie Dotazioni", href: "/hr/dpi-dotazioni", icon: ShieldCheck },
    ],
  },
  {
    label: "Report", sectionTitle: "Report & Analytics", icon: BarChart3,
    items: [
      { label: "Report", href: "/report", icon: BarChart3, requireHR: true },
      { label: "Analytics", href: "/analytics", icon: LineChart, requireAdmin: true },
    ],
  },
];

const QUICK_LINKS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Ticket", href: "/ticket", icon: Wrench, badgeKey: "openTickets" },
  { label: "Chat", href: "/chat", icon: MessageSquare, badgeKey: "unreadMessages" },
];

// ─── Component ──────────────────────────────────────────────────────────────

export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAdmin, canAccessHR, employee, signOut } = useAuthContext();
  const companyRole = employee?.company_role || undefined;
  const { badges } = useSidebarBadges();
  const {
    isCollapsed, expandedGroups, toggleCollapsed, toggleGroup,
  } = useSidebarPreferences();
  const [searchQuery, setSearchQuery] = useState("");
  const [clearing, setClearing] = useState(false);

  // Keyboard shortcut for search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        document.getElementById("sidebar-search")?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    // Strip optional #hash so items like /venditori-esterni#preventivi match /venditori-esterni
    const path = href.split("#")[0];
    const hash = href.includes("#") ? href.substring(href.indexOf("#")) : "";
    if (hash) return location.pathname.startsWith(path) && location.hash === hash;
    return location.pathname.startsWith(path);
  };

  const canSeeItem = (item: NavItem) => {
    if (item.requireAdmin && !isAdmin) return false;
    if (item.requireHR && !canAccessHR) return false;
    if (item.hideForCommerciale && companyRole === "commerciale") return false;
    return true;
  };

  const canSeeGroup = (group: NavGroup) => {
    if (group.requireAdmin && !isAdmin) return false;
    if (group.requireHR && !canAccessHR) return false;
    const mappedGroup = BOTTOM_NAV_SECTION_TO_GROUP[group.sectionTitle];
    if (mappedGroup && mappedGroup !== "Impostazioni" && !isGroupAllowedForRole(mappedGroup, companyRole, isAdmin)) return false;
    return group.items.some(canSeeItem);
  };

  const filteredGroups = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return NAV_GROUPS.filter(canSeeGroup).map(group => ({
      ...group,
      items: group.items.filter(item => {
        if (!canSeeItem(item)) return false;
        if (q && !item.label.toLowerCase().includes(q)) return false;
        return true;
      }),
    })).filter(g => g.items.length > 0);
  }, [searchQuery, isAdmin, canAccessHR, companyRole]);

  const handleNavigate = (href: string) => navigate(href);

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const handleClearCache = async () => {
    setClearing(true);
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      queryClient.clear();
      window.location.reload();
    } catch { window.location.reload(); }
  };

  const w = isCollapsed ? "w-[72px]" : "w-56";

  return (
    <>
    <TooltipProvider delayDuration={100}>
      <aside
        className={cn(
          "hidden xl:flex flex-col fixed left-0 top-0 h-dvh z-40 border-r transition-all duration-200",
          "bg-sidebar text-sidebar-foreground border-sidebar-border",
          w,
        )}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-center px-3 h-16 border-b border-sidebar-border shrink-0 relative">
          {!isCollapsed && (
            <img src={logoImage} alt="CN Solution" className="h-10 w-auto object-contain" />
          )}
          <button
            onClick={toggleCollapsed}
            className={cn("p-1.5 rounded-lg hover:bg-sidebar-accent text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors", isCollapsed ? "" : "absolute right-2")}
            title={isCollapsed ? "Espandi" : "Comprimi"}
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* ── Company Switcher ── */}
        {!isCollapsed && (
          <div className="px-3 py-2 border-b border-sidebar-border shrink-0">
            <CompanySwitcher />
          </div>
        )}

        {/* ── Search ── */}
        {!isCollapsed && (
          <div className="px-3 py-2 shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-sidebar-foreground/40" />
              <input
                id="sidebar-search"
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cerca… ⌘K"
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-sidebar-accent/50 text-sidebar-foreground placeholder:text-sidebar-foreground/40 border border-sidebar-border focus:outline-none focus:ring-1 focus:ring-sidebar-ring transition-colors"
              />
            </div>
          </div>
        )}

        {/* ── Quick Links ── */}
        <div className={cn(
          "shrink-0 border-b border-sidebar-border",
          isCollapsed ? "px-2 py-2" : "px-3 py-2",
        )}>
          {!isCollapsed && (
            <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40 mb-1.5 px-1">
              Accesso Rapido
            </p>
          )}
          <div className={cn(isCollapsed ? "flex flex-col items-center gap-1" : "flex flex-col gap-0.5")}>
            {QUICK_LINKS.map(item => {
              const Icon = item.icon;
              const active = isActive(item.href);
              const badge = item.badgeKey ? badges[item.badgeKey] : 0;

              return (
                <SidebarTooltip key={item.href} label={item.label} showTooltip={isCollapsed} badge={badge}>
                  <button
                    onClick={() => handleNavigate(item.href)}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-lg transition-colors",
                      isCollapsed ? "p-2.5 justify-center" : "px-2.5 py-1.5 w-full text-left",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span className="text-sm font-medium truncate">{item.label}</span>}
                    {badge > 0 && (
                      <span className={cn(
                        "min-w-[18px] h-[18px] text-[10px] font-bold rounded-full flex items-center justify-center",
                        active ? "bg-sidebar-primary-foreground/20 text-sidebar-primary-foreground" : "bg-destructive text-destructive-foreground",
                        isCollapsed ? "absolute -top-1 -right-1" : "ml-auto",
                      )}>
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </button>
                </SidebarTooltip>
              );
            })}
          </div>
        </div>

        {/* ── Nav Groups (scrollable) ── */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-2 scrollbar-thin">
          {filteredGroups.map(group => {
            const GroupIcon = group.icon;
            const isExpanded = expandedGroups.includes(group.label);
            const hasActive = group.items.some(i => isActive(i.href));

            if (isCollapsed) {
              // Collapsed: show only group icon, tooltip with label
              return (
                <div key={group.label} className="flex flex-col items-center gap-0.5 mb-1">
                  <SidebarTooltip label={group.label} showTooltip>
                    <button
                      onClick={() => {
                        // Navigate to first item of group
                        if (group.items.length > 0) handleNavigate(group.items[0].href);
                      }}
                      className={cn(
                        "p-2.5 rounded-lg transition-colors",
                        hasActive
                          ? "bg-sidebar-accent text-sidebar-foreground"
                          : "text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                      )}
                    >
                      <GroupIcon className="w-4.5 h-4.5" />
                    </button>
                  </SidebarTooltip>
                </div>
              );
            }

            return (
              <div key={group.label} className="mb-1">
                <button
                  onClick={() => toggleGroup(group.label)}
                  className={cn(
                    "w-full flex items-center gap-2.5 mx-2 px-2 py-2 rounded-lg text-[11px] font-bold uppercase tracking-widest transition-all",
                    "hover:bg-sidebar-accent/40",
                    hasActive
                      ? "text-sidebar-primary-foreground bg-sidebar-accent/60"
                      : "text-sidebar-foreground/45",
                  )}
                  style={{ width: "calc(100% - 16px)" }}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors",
                    hasActive ? "bg-sidebar-primary text-sidebar-primary-foreground" : "bg-sidebar-accent/50 text-sidebar-foreground/60",
                  )}>
                    <GroupIcon className="w-3.5 h-3.5" />
                  </div>
                  <span className="truncate flex-1 text-left">{group.label}</span>
                  <ChevronDown className={cn("w-3.5 h-3.5 transition-transform shrink-0 opacity-60", isExpanded && "rotate-180")} />
                </button>

                {isExpanded && (
                  <div className="flex flex-col gap-0.5 px-2 pt-1 pb-2">
                    {group.items.map(item => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      const badge = item.badgeKey ? badges[item.badgeKey] : 0;

                      return (
                        <button
                          key={item.href}
                          onClick={() => handleNavigate(item.href)}
                          className={cn(
                            "flex items-center gap-2.5 pl-3 pr-2.5 py-[7px] rounded-lg text-[13px] transition-all w-full text-left border",
                            active
                              ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-md border-sidebar-primary/80"
                              : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground border-transparent",
                          )}
                        >
                          <Icon className={cn("w-4 h-4 shrink-0", active && "text-sidebar-primary-foreground")} />
                          <span className="truncate flex-1">{item.label}</span>
                          {badge > 0 && (
                            <span className={cn(
                              "min-w-[20px] h-5 text-[10px] font-bold rounded-full flex items-center justify-center px-1",
                              active ? "bg-sidebar-primary-foreground/25 text-sidebar-primary-foreground" : "bg-destructive text-destructive-foreground",
                            )}>
                              {badge > 9 ? "9+" : badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* ── Footer ── */}
        <div className="shrink-0 border-t border-sidebar-border">
          {/* Notifiche + Impostazioni */}
          <div className={cn(isCollapsed ? "flex flex-col items-center gap-1 px-2 py-2" : "flex flex-col gap-0.5 px-3 py-2")}>
            <SidebarTooltip label="Notifiche" showTooltip={isCollapsed} badge={badges.unreadNotifications}>
              <button
                onClick={() => handleNavigate("/notifiche")}
                className={cn(
                  "relative flex items-center gap-2.5 rounded-lg transition-colors",
                  isCollapsed ? "p-2.5" : "px-2.5 py-1.5 w-full text-left",
                  isActive("/notifiche")
                    ? "bg-sidebar-primary/15 text-sidebar-primary font-medium"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                )}
              >
                <Bell className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="text-sm truncate flex-1">Notifiche</span>}
                {badges.unreadNotifications > 0 && (
                  <span className={cn(
                    "min-w-[18px] h-[18px] text-[10px] font-bold rounded-full bg-destructive text-destructive-foreground flex items-center justify-center",
                    isCollapsed ? "absolute -top-1 -right-1" : "ml-auto",
                  )}>
                    {badges.unreadNotifications > 9 ? "9+" : badges.unreadNotifications}
                  </span>
                )}
              </button>
            </SidebarTooltip>

            <SidebarTooltip label="Impostazioni" showTooltip={isCollapsed}>
              <button
                onClick={() => handleNavigate("/impostazioni")}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg transition-colors",
                  isCollapsed ? "p-2.5" : "px-2.5 py-1.5 w-full text-left",
                  isActive("/impostazioni")
                    ? "bg-sidebar-primary/15 text-sidebar-primary font-medium"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                )}
              >
                <Settings className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="text-sm truncate">Impostazioni</span>}
              </button>
            </SidebarTooltip>
          </div>

          {/* User profile */}
          {employee && (
            <div className={cn(
              "border-t border-sidebar-border",
              isCollapsed ? "px-2 py-2 flex flex-col items-center gap-1" : "px-3 py-3",
            )}>
              {isCollapsed ? (
                <SidebarTooltip label={`${employee.first_name} ${employee.last_name}`} showTooltip>
                  <button
                    onClick={handleSignOut}
                    className="p-2 rounded-lg hover:bg-sidebar-accent transition-colors"
                    title="Esci"
                  >
                    <div className="w-7 h-7 rounded-full bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center text-xs font-bold">
                      {employee.first_name?.[0]}{employee.last_name?.[0]}
                    </div>
                  </button>
                </SidebarTooltip>
              ) : (
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center text-xs font-bold shrink-0">
                    {employee.first_name?.[0]}{employee.last_name?.[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-sidebar-foreground truncate">
                      {employee.first_name} {employee.last_name}
                    </p>
                    <p className="text-[10px] text-sidebar-foreground/50 truncate capitalize">
                      {employee.company_role?.replace(/_/g, " ") || "Dipendente"}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={handleClearCache}
                      disabled={clearing}
                      className="p-1.5 rounded-lg text-sidebar-foreground/40 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors disabled:opacity-50"
                      title="Svuota Cache"
                    >
                      <RefreshCw className={cn("w-3.5 h-3.5", clearing && "animate-spin")} />
                    </button>
                    <button
                      onClick={handleSignOut}
                      className="p-1.5 rounded-lg text-sidebar-foreground/40 hover:bg-destructive/20 hover:text-destructive transition-colors"
                      title="Esci"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </TooltipProvider>
    {/* Spacer to reserve space in flex layout since sidebar is fixed */}
    <div className={cn("hidden xl:block shrink-0 transition-all duration-200", w)} aria-hidden />
    </>
  );
}
