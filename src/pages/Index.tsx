import { Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { DashboardGrid } from "@/components/dashboard/DashboardGrid";
import { CommercialeDashboard } from "@/components/dashboard/CommercialeDashboard";
import { useAuthContext } from "@/contexts/AuthContext";

/**
 * Single source of truth for the post-login landing page.
 *
 * Order of resolution:
 *   1. Wait for AuthContext to finish bootstrapping.
 *   2. Customer accounts → /cliente.
 *   3. Technicians (non-admin) → /tecnico.
 *   4. Commerciale / responsabile commerciale → CommercialeDashboard.
 *   5. Everyone else → DashboardGrid.
 *
 * Auth.tsx no longer makes its own redirect decisions, so this component
 * is the only place that decides where an authenticated internal user lands.
 */
const Index = () => {
  const { session, employee, isTecnico, isAdmin, loading } = useAuthContext();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Customer accounts must never see the internal dashboard.
  const userType =
    session?.user.app_metadata?.user_type ??
    session?.user.user_metadata?.user_type;
  if (userType === "customer") {
    return <Navigate to="/cliente" replace />;
  }

  // Technicians go to their dedicated mobile app.
  if (isTecnico && !isAdmin) {
    return <Navigate to="/tecnico" replace />;
  }

  const isCommerciale =
    employee?.company_role === "commerciale" ||
    employee?.company_role === "responsabile_commerciale";

  if (isCommerciale) {
    return <CommercialeDashboard />;
  }

  return <DashboardGrid />;
};

export default Index;
