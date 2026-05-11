import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthContext, AppRole } from "@/contexts/AuthContext";
import { Loader2, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { isRouteAllowedForRole } from "@/lib/companyRoleAccess";

interface RoleProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: AppRole[];
  requireHRAccess?: boolean;
  requireAdminAccess?: boolean;
}

export function RoleProtectedRoute({
  children,
  allowedRoles,
  requireHRAccess = false,
  requireAdminAccess = false,
}: RoleProtectedRouteProps) {
  const { session, role, loading, canAccessHR, isAdmin, isTecnico, employee } = useAuthContext();
  const location = useLocation();
  const effectiveCompanyRole = employee?.company_role || (role && role !== 'admin' && role !== 'hr' && role !== 'user' ? role : undefined);

  // Diagnostic logging — only in dev to avoid noisy production console.
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.log('[RoleProtectedRoute]', {
      path: location.pathname,
      loading,
      hasSession: !!session,
      role,
      isAdmin,
      isTecnico,
      employee: employee
        ? { id: employee.id, company_role: employee.company_role }
        : null,
    });
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/auth" replace />;
  }

  // If the user is a "customer" account, they should not access the internal app.
  // Use app_metadata (server-controlled, not user-editable) for security.
  if (
    session.user.app_metadata?.user_type === "customer" ||
    session.user.user_metadata?.user_type === "customer"
  ) {
    return <Navigate to="/cliente" replace />;
  }

  // If the user is a technician (and NOT an admin) and trying to access non-tecnico routes, redirect.
  // Allow tecnici to access common routes: impostazioni, chat, notifiche, hr, formazione
  const tecnicoAllowedPaths = ['/tecnico', '/impostazioni', '/chat', '/notifiche', '/hr/', '/formazione'];
  if (isTecnico && !isAdmin && !tecnicoAllowedPaths.some(p => location.pathname.startsWith(p))) {
    return <Navigate to="/tecnico" replace />;
  }

  const isTecnicoRoute = location.pathname.startsWith('/tecnico');

  // Company role route restriction (commerciale, amministrazione, etc.)
  // Skip this check for the dedicated technician app: access there is governed
  // by the explicit technician flag / technician redirect logic above.
  if (!(isTecnico && isTecnicoRoute) && !isRouteAllowedForRole(location.pathname, effectiveCompanyRole, isAdmin)) {
    return <Navigate to="/" replace />;
  }

  // Check specific role requirements
  let hasAccess = true;

  if (requireAdminAccess) {
    hasAccess = isAdmin;
  } else if (requireHRAccess) {
    hasAccess = canAccessHR;
  } else if (allowedRoles && allowedRoles.length > 0) {
    hasAccess = role ? allowedRoles.includes(role) : false;
  }

  if (!hasAccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-4 rounded-full bg-destructive/10">
                <ShieldAlert className="h-12 w-12 text-destructive" />
              </div>
              <h2 className="text-xl font-semibold">Accesso Negato</h2>
              <p className="text-muted-foreground">
                Non hai i permessi necessari per accedere a questa sezione.
                Contatta l'amministratore se ritieni sia un errore.
              </p>
              <Button onClick={() => window.history.back()} variant="outline">
                Torna Indietro
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
