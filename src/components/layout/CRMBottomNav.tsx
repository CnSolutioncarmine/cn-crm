import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Wrench,
  MessageSquare,
  MoreHorizontal,
  ShoppingCart,
  Kanban,
  FileText,
  FileSignature,
  ClipboardList,
  TrendingUp,
  Printer,
  Boxes,
  Activity,
  Warehouse,
  Truck,
  Factory,
  Receipt,
  CalendarClock,
  CreditCard,
  UserCog,
  GraduationCap,
  FolderOpen,
  BarChart3,
  LineChart,
  Settings,
  Bell,
  Globe,
  BookOpen,
  Package,
  Tags,
  Headphones,
  Calendar,
  Clock,
  BookMarked,
  Car,
  Brain,
  Eye,
  Zap,
  UserPlus,
  FileStack,
  Search,
  RefreshCw,
  Target,
  Shield,
  ShieldCheck,
  LogOut,
  Megaphone,
  QrCode,
  Stethoscope,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/contexts/AuthContext";
import { isGroupAllowedForRole, BOTTOM_NAV_SECTION_TO_GROUP, MAIN_TAB_REQUIRED_GROUP } from "@/lib/companyRoleAccess";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface MoreItem {
  label: string;
  href: string;
  icon: React.ElementType;
  requireHR?: boolean;
  requireAdmin?: boolean;
  hideForCommerciale?: boolean;
}

interface MoreSection {
  title: string;
  icon: React.ElementType;
  items: MoreItem[];
  requireHR?: boolean;
  requireAdmin?: boolean;
}

const MORE_SECTIONS: MoreSection[] = [
  {
    title: "Clienti",
    icon: Users,
    items: [
      { label: "Dashboard CRM", href: "/crm-dashboard", icon: BarChart3 },
      { label: "Clienti", href: "/clienti", icon: Users },
      { label: "Lead", href: "/leads", icon: UserPlus },
    ],
  },
  {
    title: "Vendite",
    icon: ShoppingCart,
    items: [
      { label: "Vendite", href: "/vendite", icon: ShoppingCart },
      { label: "Pipeline", href: "/pipeline", icon: Kanban },
      { label: "Automazioni", href: "/pipeline/automations", icon: Zap },
      { label: "Preventivi", href: "/preventivi", icon: FileText },
      { label: "Contratti", href: "/contratti", icon: FileSignature },
      { label: "Gruppi Contratto", href: "/gruppi-contratto", icon: Package },
      { label: "Commissioni", href: "/commissioni", icon: ClipboardList },
      { label: "Segnalatori", href: "/segnalatori", icon: Users },
      { label: "Segnalazioni", href: "/segnalazioni-commerciali", icon: TrendingUp },
      { label: "Report Comm.", href: "/report/commerciale", icon: TrendingUp },
      { label: "Target", href: "/vendite/target", icon: Target },
    ],
  },
  {
    title: "Venditori Esterni",
    icon: Stethoscope,
    items: [
      { label: "Dashboard", href: "/venditori-esterni#dashboard", icon: BarChart3 },
      { label: "Preventivi", href: "/venditori-esterni#preventivi", icon: FileText },
      { label: "Pratiche", href: "/venditori-esterni#pratiche", icon: ClipboardList },
      { label: "Vendor", href: "/venditori-esterni#vendor", icon: Users },
      { label: "Back Office", href: "/venditori-esterni#backoffice", icon: UserCog },
    ],
  },
  {
    title: "Marketing",
    icon: Megaphone,
    items: [
      { label: "Marketing", href: "/marketing", icon: Megaphone },
      { label: "QR Code", href: "/marketing/qr-code", icon: QrCode },
    ],
  },
  {
    title: "Assistenza",
    icon: Headphones,
    items: [
      { label: "Ticket", href: "/ticket", icon: Wrench },
      { label: "KPI", href: "/ticket/kpi", icon: BarChart3 },
      { label: "Calendario", href: "/ticket/calendario", icon: Calendar },
      { label: "SLA", href: "/ticket/automazioni", icon: Clock },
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
    title: "Parco Macchine",
    icon: Printer,
    items: [
      { label: "MIF", href: "/macchine", icon: Printer },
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
    ],
  },
  {
    title: "E-commerce",
    icon: Package,
    items: [
      { label: "Prodotti", href: "/prodotti", icon: Package },
      { label: "Listini", href: "/listini-vendita", icon: Tags },
      { label: "Pricing", href: "/ecommerce/pricing", icon: TrendingUp, requireAdmin: true },
      { label: "Impostazioni", href: "/ecommerce/impostazioni", icon: Settings, requireAdmin: true },
      { label: "Pagine Sito", href: "/ecommerce/pagine-sito", icon: FileText, requireAdmin: true },
    ],
  },
  {
    title: "Servizi Web",
    icon: Globe,
    items: [
      { label: "Contratti Web", href: "/contratti-web", icon: FileSignature },
      { label: "Progetti Web", href: "/progetti-web", icon: Globe },
      { label: "Catalogo", href: "/catalogo-servizi-web", icon: BookOpen },
    ],
  },
  {
    title: "Magazzino & Logistica",
    icon: Warehouse,
    items: [
      { label: "Magazzino", href: "/magazzino", icon: Warehouse },
      { label: "Spedizioni", href: "/spedizioni", icon: Truck },
      { label: "Fornitori", href: "/fornitori", icon: Factory },
      { label: "Ordini", href: "/ordini-acquisto", icon: ShoppingCart },
    ],
  },
  {
    title: "Contabilità",
    icon: Receipt,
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
    title: "HR & Amministrazione",
    icon: UserCog,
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
    title: "Report & Analytics",
    icon: BarChart3,
    items: [
      { label: "Report", href: "/report", icon: BarChart3, requireHR: true },
      { label: "Analytics", href: "/analytics", icon: LineChart, requireAdmin: true },
      { label: "Report Comm.", href: "/report/commerciale", icon: TrendingUp },
    ],
  },
  {
    title: "Impostazioni",
    icon: Settings,
    items: [
      { label: "Impostazioni", href: "/impostazioni", icon: Settings },
      { label: "Notifiche", href: "/notifiche", icon: Bell },
    ],
  },
];

const MAIN_TABS = [
  { label: "Home", href: "/", icon: LayoutDashboard },
  { label: "Clienti", href: "/clienti", icon: Users },
  { label: "Ticket", href: "/ticket", icon: Wrench },
  { label: "Chat", href: "/chat", icon: MessageSquare },
];

export function CRMBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [moreOpen, setMoreOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const { isAdmin, canAccessHR, employee, role, signOut } = useAuthContext();
  const companyRole = employee?.company_role || (role && role !== 'admin' && role !== 'hr' && role !== 'user' ? role : undefined);

  const handleClearCache = async () => {
    setClearing(true);
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      }
      queryClient.clear();
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const isActive = (href: string) => {
    if (href === "/") return location.pathname === "/";
    return location.pathname.startsWith(href);
  };

  // Filter main tabs by role
  const visibleMainTabs = MAIN_TABS.filter((tab) => {
    const requiredGroup = MAIN_TAB_REQUIRED_GROUP[tab.label];
    if (!requiredGroup) return true;
    return isGroupAllowedForRole(requiredGroup, companyRole, isAdmin);
  });

  // Check if none of the main tabs are active → "Altro" is implicitly active
  const isMoreActive =
    !visibleMainTabs.some((t) => isActive(t.href)) || moreOpen;

  const canSeeItem = (item: MoreItem) => {
    if (item.requireAdmin && !isAdmin) return false;
    if (item.requireHR && !canAccessHR) return false;
    if (item.hideForCommerciale && companyRole === 'commerciale') return false;
    return true;
  };

  const canSeeSection = (section: MoreSection) => {
    if (section.requireAdmin && !isAdmin) return false;
    if (section.requireHR && !canAccessHR) return false;
    // Role-based group filtering
    const groupLabel = BOTTOM_NAV_SECTION_TO_GROUP[section.title];
    if (groupLabel && groupLabel !== "Impostazioni" && !isGroupAllowedForRole(groupLabel, companyRole, isAdmin)) return false;
    return section.items.some(canSeeItem);
  };

  const handleNavigate = (href: string) => {
    navigate(href);
    setMoreOpen(false);
  };

  return (
    <>
      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background border-t border-border safe-area-bottom">
        <div className="flex items-center justify-around h-14">
          {visibleMainTabs.map((tab) => {
            const active = isActive(tab.href) && !moreOpen;
            return (
              <button
                key={tab.href}
                onClick={() => {
                  setMoreOpen(false);
                  navigate(tab.href);
                }}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground"
                )}
              >
                <tab.icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{tab.label}</span>
              </button>
            );
          })}

          {/* Altro tab */}
          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 flex-1 h-full transition-colors",
              isMoreActive ? "text-primary" : "text-muted-foreground"
            )}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium">Altro</span>
          </button>
        </div>
      </nav>

      {/* More Sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="h-[85dvh] rounded-t-2xl px-4 pb-20 overflow-y-auto">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-lg font-heading">Menu</SheetTitle>
            <SheetDescription className="sr-only">Navigazione completa del CRM</SheetDescription>
          </SheetHeader>

          {/* Employee profile header with cache button */}
          {employee && (
            <div className="flex items-center gap-3 px-3 py-3 mb-3 rounded-xl bg-muted/50 border border-border">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold text-sm shrink-0">
                {employee.first_name?.[0]}{employee.last_name?.[0]}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">
                  {employee.first_name} {employee.last_name}
                </p>
                <p className="text-xs text-muted-foreground truncate capitalize">
                  {employee.company_role?.replace(/_/g, ' ') || 'Dipendente'}
                </p>
              </div>
              <button
                onClick={handleClearCache}
                disabled={clearing}
                className="flex items-center justify-center w-9 h-9 rounded-lg bg-muted hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0 disabled:opacity-50"
                title="Svuota Cache"
              >
                <RefreshCw className={cn("w-4 h-4", clearing && "animate-spin")} />
              </button>
            </div>
          )}

          <Accordion type="multiple" className="w-full">
            {MORE_SECTIONS.filter(canSeeSection).map((section) => (
              <AccordionItem key={section.title} value={section.title}>
                <AccordionTrigger className="py-3 text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    <section.icon className="w-4 h-4 text-primary" />
                    {section.title}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="grid grid-cols-3 gap-2 py-1">
                    {section.items.filter(canSeeItem).map((item) => {
                      const active = isActive(item.href);
                      return (
                        <button
                          key={item.href}
                          onClick={() => handleNavigate(item.href)}
                          className={cn(
                            "flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-colors",
                            active
                              ? "bg-primary/10 text-primary"
                              : "bg-muted/50 text-foreground hover:bg-muted"
                          )}
                        >
                          <item.icon className="w-5 h-5" />
                          <span className="text-[11px] font-medium leading-tight">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          {/* Sign Out */}
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 mt-4 mb-2 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors text-sm font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Esci</span>
          </button>
        </SheetContent>
      </Sheet>
    </>
  );
}
