import { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { DottoreLayout } from "@/components/dottore/DottoreLayout";
import { DottoreProtectedRoute } from "@/components/dottore/DottoreProtectedRoute";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

const DottoreAuth = lazyWithRetry(() => import("@/pages/dottore/DottoreAuth"));
const DottoreHome = lazyWithRetry(() => import("@/pages/dottore/DottoreHome"));
const DottoreNuovoPreventivo = lazyWithRetry(() => import("@/pages/dottore/DottoreNuovoPreventivo"));
const DottorePreventivi = lazyWithRetry(() => import("@/pages/dottore/DottorePreventivi"));
const DottoreAdminListino = lazyWithRetry(() => import("@/pages/dottore/DottoreAdminListino"));
const DottorePratiche = lazyWithRetry(() => import("@/pages/dottore/DottorePratiche"));
const DottoreAdminVendors = lazyWithRetry(() => import("@/pages/dottore/DottoreAdminVendors"));
const DottoreClienti = lazyWithRetry(() => import("@/pages/dottore/DottoreClienti"));
const DottoreCommissioneWizard = lazyWithRetry(() => import("@/pages/dottore/DottoreCommissioneWizard"));
const DottoreImpostazioni = lazyWithRetry(() => import("@/pages/dottore/DottoreImpostazioni"));
const DottoreAdminBackoffice = lazyWithRetry(() => import("@/pages/dottore/DottoreAdminBackoffice"));

const Loader = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
);

const Placeholder = ({ title }: { title: string }) => (
  <div className="text-center py-20 text-muted-foreground">
    <p className="text-lg font-medium">{title}</p>
    <p className="text-sm mt-1">In arrivo nella prossima wave.</p>
  </div>
);

/**
 * DottoreApp — wrapper attivato sul sotto-dominio
 * `preventivatore.cnsolution.it`. Mostra solo il modulo "Il Dottore delle
 * Stampanti" e isola completamente le rotte rispetto al CRM principale.
 */
export function DottoreApp() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route path="auth" element={<DottoreAuth />} />
        <Route path="/dottore/auth" element={<DottoreAuth />} />
        <Route path="/auth" element={<Navigate to="/dottore/auth" replace />} />

        <Route
          index
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottoreHome />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="nuovo-preventivo"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottoreNuovoPreventivo />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="preventivi"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottorePreventivi />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="pratiche"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottorePratiche />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="clienti"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottoreClienti />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="commissione/:preventivoId"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottoreCommissioneWizard />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="impostazioni"
          element={
            <DottoreProtectedRoute>
              <DottoreLayout>
                <DottoreImpostazioni />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="admin/listino"
          element={
            <DottoreProtectedRoute requireStaff requireManager>
              <DottoreLayout>
                <DottoreAdminListino />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="admin/vendors"
          element={
            <DottoreProtectedRoute requireStaff>
              <DottoreLayout>
                <DottoreAdminVendors />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="admin/backoffice"
          element={
            <DottoreProtectedRoute requireStaff requireManager>
              <DottoreLayout>
                <DottoreAdminBackoffice />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <DottoreProtectedRoute requireStaff requireManager>
              <DottoreLayout>
                <DottoreAdminVendors />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />
        <Route
          path="admin/*"
          element={
            <DottoreProtectedRoute requireStaff>
              <DottoreLayout>
                <Placeholder title="Admin Panel" />
              </DottoreLayout>
            </DottoreProtectedRoute>
          }
        />

        {/* Default: redirect su /dottore */}
        <Route path="/" element={<Navigate to="/dottore" replace />} />
        <Route path="*" element={<Navigate to="/dottore" replace />} />
      </Routes>
    </Suspense>
  );
}