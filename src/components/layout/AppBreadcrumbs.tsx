import { Link, useLocation, useParams } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Home,
  Users,
  FileText,
  ShoppingCart,
  Printer,
  Wrench,
  Truck,
  UserCog,
  BarChart3,
  Settings,
  Bell,
  Package,
  Kanban,
  Zap,
  TrendingUp,
  Calendar,
  MapPin,
  GraduationCap,
  Globe,
  BookOpen,
  FileSignature,
  Receipt,
  LineChart,
  FolderOpen,
  Building2,
  Download,
  MessageSquare,
} from "lucide-react";

interface BreadcrumbConfig {
  label: string;
  icon?: React.ElementType;
  parent?: string;
}

// Route configuration map
const routeConfig: Record<string, BreadcrumbConfig> = {
  // Home
  "/": { label: "Dashboard", icon: Home },
  
  // CRM
  "/crm-dashboard": { label: "Dashboard CRM", icon: BarChart3 },
  "/clienti": { label: "Clienti", icon: Users },
  "/leads": { label: "Lead", icon: Users },
  "/pipeline": { label: "Pipeline", icon: Kanban },
  "/pipeline/settings": { label: "Impostazioni", icon: Settings, parent: "/pipeline" },
  "/pipeline/automations": { label: "Automazioni", icon: Zap, parent: "/pipeline" },
  "/report/commerciale": { label: "Report Commerciale", icon: TrendingUp },
  
  // Preventivi
  "/preventivi/noleggio": { label: "Preventivi Noleggio", icon: FileText },
  "/preventivi/vendita": { label: "Preventivi Vendita", icon: FileText },
  "/preventivi/web": { label: "Preventivi Web", icon: Globe },
  
  // Contratti
  "/contratti": { label: "Contratti", icon: ShoppingCart },
  "/contratti/nuovo": { label: "Nuovo Contratto", icon: ShoppingCart, parent: "/contratti" },
  "/contratti-web": { label: "Contratti Web", icon: FileSignature },
  "/progetti-web": { label: "Progetti Web", icon: Globe },
  "/catalogo-servizi-web": { label: "Catalogo Servizi Web", icon: BookOpen },
  
  // Macchine
  "/macchine": { label: "MIF", icon: Printer },
  "/prodotti": { label: "Prodotti", icon: Package },
  
  // Ticket
  "/ticket": { label: "Ticket", icon: Wrench },
  "/ticket/kpi": { label: "KPI", icon: BarChart3, parent: "/ticket" },
  "/ticket/calendario": { label: "Calendario", icon: Calendar, parent: "/ticket" },
  "/ticket/mappa": { label: "Mappa", icon: MapPin, parent: "/ticket" },
  "/ticket/automazioni": { label: "Automazioni", icon: Zap, parent: "/ticket" },
  
  // Spedizioni
  "/spedizioni": { label: "Spedizioni", icon: Truck },
  "/spedizioni/zone": { label: "Zone", icon: MapPin, parent: "/spedizioni" },
  "/spedizioni/citta": { label: "Città", icon: MapPin, parent: "/spedizioni" },
  "/spedizioni/storico": { label: "Storico", icon: FolderOpen, parent: "/spedizioni" },
  
  // HR
  "/hr/dashboard": { label: "Dashboard HR", icon: BarChart3 },
  "/hr/dipendenti": { label: "Dipendenti", icon: Users },
  "/hr/formazione": { label: "Gestione Formazione", icon: GraduationCap },
  "/hr/presenze": { label: "Presenze", icon: UserCog },
  "/hr/timbrature": { label: "Timbrature", icon: UserCog },
  "/hr/ferie": { label: "Ferie e Permessi", icon: UserCog },
  "/hr/spese": { label: "Note Spese", icon: Receipt },
  "/hr/buste-paga": { label: "Buste Paga", icon: FolderOpen },
  "/formazione": { label: "La Mia Formazione", icon: GraduationCap },
  
  // Admin
  "/impostazioni": { label: "Impostazioni", icon: Settings },
  "/aziende": { label: "Aziende", icon: Building2 },
  "/import-dati": { label: "Import Dati", icon: Download },
  "/analytics": { label: "Analytics", icon: LineChart },
  
  // Other
  "/notifiche": { label: "Notifiche", icon: Bell },
  "/report": { label: "Report", icon: BarChart3 },
  "/fatturazione": { label: "Fatturazione", icon: Receipt },
  "/chat": { label: "Chat", icon: MessageSquare },
  "/install": { label: "Installa App", icon: Download },
};

// Dynamic route patterns for detail pages
const dynamicRoutes: { pattern: RegExp; getConfig: (params: Record<string, string>) => BreadcrumbConfig }[] = [
  {
    pattern: /^\/clienti\/([^/]+)$/,
    getConfig: () => ({ label: "Dettaglio Cliente", icon: Users, parent: "/clienti" }),
  },
  {
    pattern: /^\/contratti\/([^/]+)$/,
    getConfig: (params) => ({ 
      label: params.id === "nuovo" ? "Nuovo Contratto" : "Dettaglio Contratto", 
      icon: ShoppingCart, 
      parent: "/contratti" 
    }),
  },
  {
    pattern: /^\/contratti\/([^/]+)\/modifica$/,
    getConfig: () => ({ label: "Modifica Contratto", icon: ShoppingCart, parent: "/contratti" }),
  },
  {
    pattern: /^\/macchine\/([^/]+)$/,
    getConfig: () => ({ label: "Dettaglio MIF", icon: Printer, parent: "/macchine" }),
  },
  {
    pattern: /^\/ticket\/([^/]+)$/,
    getConfig: (params) => {
      // Check if it's a known sub-route
      if (["kpi", "calendario", "mappa", "automazioni"].includes(params.id)) {
        return routeConfig[`/ticket/${params.id}`] || { label: params.id, parent: "/ticket" };
      }
      return { label: "Dettaglio Ticket", icon: Wrench, parent: "/ticket" };
    },
  },
  {
    pattern: /^\/progetti-web\/([^/]+)$/,
    getConfig: () => ({ label: "Dettaglio Progetto", icon: Globe, parent: "/progetti-web" }),
  },
  {
    pattern: /^\/formazione\/corso\/([^/]+)$/,
    getConfig: () => ({ label: "Dettaglio Corso", icon: GraduationCap, parent: "/formazione" }),
  },
  {
    pattern: /^\/formazione\/lezione\/([^/]+)$/,
    getConfig: () => ({ label: "Lezione", icon: GraduationCap, parent: "/formazione" }),
  },
  {
    pattern: /^\/hr\/formazione\/corso\/([^/]+)$/,
    getConfig: () => ({ label: "Dettaglio Corso", icon: GraduationCap, parent: "/hr/formazione" }),
  },
];

function getRouteConfig(pathname: string): BreadcrumbConfig | null {
  // Check exact match first
  if (routeConfig[pathname]) {
    return routeConfig[pathname];
  }
  
  // Check dynamic routes
  for (const route of dynamicRoutes) {
    const match = pathname.match(route.pattern);
    if (match) {
      const params: Record<string, string> = { id: match[1] };
      return route.getConfig(params);
    }
  }
  
  return null;
}

function buildBreadcrumbChain(pathname: string): { label: string; href?: string; icon?: React.ElementType }[] {
  const chain: { label: string; href?: string; icon?: React.ElementType }[] = [
    { label: "Home", href: "/", icon: Home },
  ];
  
  if (pathname === "/") {
    return chain;
  }
  
  const config = getRouteConfig(pathname);
  if (!config) {
    return chain;
  }
  
  // Add parent if exists
  if (config.parent) {
    const parentConfig = getRouteConfig(config.parent);
    if (parentConfig) {
      // Check if parent also has a parent
      if (parentConfig.parent) {
        const grandparentConfig = getRouteConfig(parentConfig.parent);
        if (grandparentConfig) {
          chain.push({
            label: grandparentConfig.label,
            href: parentConfig.parent,
            icon: grandparentConfig.icon,
          });
        }
      }
      chain.push({
        label: parentConfig.label,
        href: config.parent,
        icon: parentConfig.icon,
      });
    }
  }
  
  // Add current page (no href since it's current)
  chain.push({
    label: config.label,
    icon: config.icon,
  });
  
  return chain;
}

export function AppBreadcrumbs() {
  const location = useLocation();
  const pathname = location.pathname;
  
  // Don't show breadcrumbs on home page
  if (pathname === "/") {
    return null;
  }
  
  const breadcrumbChain = buildBreadcrumbChain(pathname);
  
  // Don't show if only home
  if (breadcrumbChain.length <= 1) {
    return null;
  }

  return (
    <Breadcrumb className="mb-4">
      <BreadcrumbList>
        {breadcrumbChain.map((item, index) => {
          const isLast = index === breadcrumbChain.length - 1;
          const Icon = item.icon;
          
          return (
            <BreadcrumbItem key={index}>
              {!isLast && item.href ? (
                <>
                  <BreadcrumbLink asChild>
                    <Link to={item.href} className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors">
                      {Icon && <Icon className="h-3.5 w-3.5" />}
                      <span className="hidden sm:inline">{item.label}</span>
                    </Link>
                  </BreadcrumbLink>
                  <BreadcrumbSeparator />
                </>
              ) : (
                <BreadcrumbPage className="flex items-center gap-1.5 font-medium">
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  <span>{item.label}</span>
                </BreadcrumbPage>
              )}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
