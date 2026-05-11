import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";

interface DottoreProtectedRouteProps {
  children: ReactNode;
  requireStaff?: boolean;
  /**
   * Se true, la rotta è accessibile SOLO ad admin / responsabile_commerciale.
   * Esclude esplicitamente il ruolo backoffice_dottore.
   */
  requireManager?: boolean;
}

/**
 * Guard per le rotte /dottore/*.
 * - Se non autenticato → /dottore/auth
 * - Se non è vendor_esterno né staff abilitato (admin / responsabile_commerciale /
 *   backoffice_dottore) → mostra blocco accesso (in pratica reindirizza a /dottore/auth
 *   con messaggio).
 * - Se requireStaff=true → solo staff CN può entrare.
 */
export function DottoreProtectedRoute({
  children,
  requireStaff = false,
  requireManager = false,
}: DottoreProtectedRouteProps) {
  const location = useLocation();
  const {
    session,
    loading,
    isAdmin,
    isVendorEsterno,
    isBackofficeDottore,
    isResponsabileCommerciale,
  } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/dottore/auth" replace state={{ from: location }} />;
  }

  const isStaff = isAdmin || isBackofficeDottore || isResponsabileCommerciale;
  const isManager = isAdmin || isResponsabileCommerciale;
  const allowed = isStaff || isVendorEsterno;

  if (!allowed) {
    return <Navigate to="/dottore/auth" replace />;
  }

  if (requireStaff && !isStaff) {
    return <Navigate to="/dottore" replace />;
  }

  if (requireManager && !isManager) {
    return <Navigate to="/dottore" replace />;
  }

  return <>{children}</>;
}