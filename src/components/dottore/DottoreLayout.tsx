import { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LayoutDashboard,
  FilePlus2,
  FileText,
  Briefcase,
  Settings,
  LogOut,
  ShieldCheck,
  ChevronDown,
  Tags,
  Users,
  MoreHorizontal,
  UsersRound,
  UserCog,
} from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import dottoreLogo from "@/assets/dottore-logo.jpg";
import cnLogo from "@/assets/logo-cn-solution.png";

interface DottoreLayoutProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  staffOnly?: boolean;
  managerOnly?: boolean; // admin / responsabile_commerciale (no backoffice)
}

const PRIMARY_NAV: NavItem[] = [
  { to: "/dottore", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/dottore/nuovo-preventivo", label: "Nuovo", icon: FilePlus2 },
  { to: "/dottore/clienti", label: "Clienti", icon: UsersRound },
  { to: "/dottore/preventivi", label: "Preventivi", icon: FileText },
  { to: "/dottore/pratiche", label: "Pratiche", icon: Briefcase },
];

const MORE_NAV: NavItem[] = [];

const STAFF_NAV: NavItem[] = [
  { to: "/dottore/admin/listino", label: "Listino", icon: Tags, staffOnly: true, managerOnly: true },
  { to: "/dottore/admin/vendors", label: "Vendor", icon: Users, staffOnly: true },
  { to: "/dottore/admin/backoffice", label: "Back Office", icon: UserCog, staffOnly: true, managerOnly: true },
  { to: "/dottore/admin", label: "Admin", icon: ShieldCheck, staffOnly: true, exact: true, managerOnly: true },
];

export function DottoreLayout({ children }: DottoreLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut, isAdmin, isBackofficeDottore, isResponsabileCommerciale } =
    useAuthContext();

  const isStaff = isAdmin || isBackofficeDottore || isResponsabileCommerciale;
  const isManager = isAdmin || isResponsabileCommerciale;
  // Filtro difensivo: i vendor (non staff) NON vedono mai voci staffOnly (es. Listino).
  // Le voci managerOnly restano visibili solo ad admin / responsabile_commerciale.
  const moreNav: NavItem[] = [
    ...MORE_NAV,
    ...STAFF_NAV.filter((i) => {
      if (i.staffOnly && !isStaff) return false;
      if (i.managerOnly && !isManager) return false;
      return true;
    }),
  ];

  const handleLogout = async () => {
    await signOut();
    navigate("/dottore/auth", { replace: true });
  };

  const isActive = (item: NavItem) =>
    item.exact
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to);

  const isMoreActive = moreNav.some((m) => isActive(m));

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/dottore" className="flex items-center gap-3 group min-w-0">
            <img
              src={dottoreLogo}
              alt="Il Dottore delle Stampanti"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div className="leading-tight hidden sm:block min-w-0">
              <div className="font-semibold text-sm truncate">Il Dottore delle Stampanti</div>
              <div className="text-[11px] text-muted-foreground truncate">
                Preventivatore Vendor
              </div>
            </div>
          </Link>

          {/* Spacer (nav è bottom-only su tutte le viewport) */}
          <div className="flex-1" />

          {/* Right side: CN Solution badge + user menu */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 pr-3 border-r border-slate-200">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Powered by
              </span>
              <img src={cnLogo} alt="CN Solution" className="h-6 object-contain" />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5">
                  <span className="text-sm max-w-[140px] truncate hidden sm:inline">
                    {user?.email}
                  </span>
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onClick={() => navigate("/dottore/impostazioni")}>
                  <Settings className="w-4 h-4 mr-2" />
                  Impostazioni
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="w-4 h-4 mr-2" />
                  Esci
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 py-6">{children}</main>

      {/* Bottom tab nav unificata: desktop, tablet, mobile */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_8px_rgba(0,0,0,0.05)]"
        aria-label="Menu principale"
      >
        <div className="max-w-2xl mx-auto grid grid-cols-6 h-16">
          {PRIMARY_NAV.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-slate-500 hover:text-slate-700"
                )}
              >
                <Icon className={cn("w-5 h-5", active && "scale-110 transition-transform")} />
                <span className="leading-tight">{item.label}</span>
              </Link>
            );
          })}

          {/* "Altro" trigger */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  isMoreActive ? "text-primary" : "text-slate-500 hover:text-slate-700"
                )}
                aria-label="Altre voci"
              >
                <MoreHorizontal
                  className={cn(
                    "w-5 h-5",
                    isMoreActive && "scale-110 transition-transform"
                  )}
                />
                <span className="leading-tight">Altro</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="top"
              align="end"
              sideOffset={8}
              className="w-56"
            >
              {moreNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <DropdownMenuItem
                    key={item.to}
                    onClick={() => navigate(item.to)}
                    className={cn(
                      item.staffOnly && "text-amber-700 focus:text-amber-700",
                      active && "bg-accent"
                    )}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {item.label}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/dottore/impostazioni")}>
                <Settings className="w-4 h-4 mr-2" />
                Impostazioni
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                Esci
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
    </div>
  );
}