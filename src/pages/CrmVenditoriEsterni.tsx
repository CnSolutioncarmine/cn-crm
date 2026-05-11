import { useState, useMemo, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stethoscope, FileText, Briefcase, Users, BarChart3, UserCog } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useDottorePreventivi } from "@/hooks/dottore/useDottorePreventivi";
import { useDottoreVendors } from "@/hooks/dottore/useDottoreVendors";
import { useAuthContext } from "@/contexts/AuthContext";

const PreventiviTab = lazy(() => import("@/pages/dottore/DottorePreventivi"));
const PraticheTab = lazy(() => import("@/pages/CrmDottorePratiche"));
const VendorTab = lazy(() => import("@/pages/dottore/DottoreAdminVendors"));
const BackofficeTab = lazy(() => import("@/pages/dottore/DottoreAdminBackoffice"));

type TabKey = "dashboard" | "preventivi" | "pratiche" | "vendor" | "backoffice";

const TAB_FROM_HASH: Record<string, TabKey> = {
  "#preventivi": "preventivi",
  "#pratiche": "pratiche",
  "#vendor": "vendor",
  "#dashboard": "dashboard",
  "#backoffice": "backoffice",
};

export default function CrmVenditoriEsterni() {
  const location = useLocation();
  const navigate = useNavigate();
  const initial = TAB_FROM_HASH[location.hash] ?? "dashboard";
  const [tab, setTab] = useState<TabKey>(initial);
  const { isAdmin, isResponsabileCommerciale } = useAuthContext();
  const isManager = isAdmin || isResponsabileCommerciale;

  const handleTab = (v: string) => {
    setTab(v as TabKey);
    navigate({ pathname: location.pathname, hash: `#${v}` }, { replace: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <Stethoscope className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Venditori Esterni</h1>
          <p className="text-sm text-muted-foreground">
            Suite "Il Dottore delle Stampanti" — preventivi, pratiche e gestione vendor
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={handleTab} className="w-full">
        {/* Mobile: scroll orizzontale a una riga, evita wrap brutto */}
        <div className="-mx-4 sm:mx-0 overflow-x-auto sm:overflow-visible">
          <TabsList
            className={`flex sm:grid w-max sm:w-full ${
              isManager ? "sm:grid-cols-5" : "sm:grid-cols-4"
            } gap-1 px-4 sm:px-1`}
          >
            <TabsTrigger value="dashboard" className="gap-1.5 shrink-0">
              <BarChart3 className="h-4 w-4" /> Dashboard
            </TabsTrigger>
            <TabsTrigger value="preventivi" className="gap-1.5 shrink-0">
              <FileText className="h-4 w-4" /> Preventivi
            </TabsTrigger>
            <TabsTrigger value="pratiche" className="gap-1.5 shrink-0">
              <Briefcase className="h-4 w-4" /> Pratiche
            </TabsTrigger>
            <TabsTrigger value="vendor" className="gap-1.5 shrink-0">
              <Users className="h-4 w-4" /> Vendor
            </TabsTrigger>
            {isManager && (
              <TabsTrigger value="backoffice" className="gap-1.5 shrink-0">
                <UserCog className="h-4 w-4" /> Back Office
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="dashboard" className="mt-4">
          <DashboardPanel />
        </TabsContent>
        <TabsContent value="preventivi" className="mt-4">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PreventiviTab />
          </Suspense>
        </TabsContent>
        <TabsContent value="pratiche" className="mt-4">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <PraticheTab />
          </Suspense>
        </TabsContent>
        <TabsContent value="vendor" className="mt-4">
          <Suspense fallback={<Skeleton className="h-96 w-full" />}>
            <VendorTab />
          </Suspense>
        </TabsContent>
        {isManager && (
          <TabsContent value="backoffice" className="mt-4">
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <BackofficeTab />
            </Suspense>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function DashboardPanel() {
  const { data: preventivi = [] } = useDottorePreventivi();
  const { data: vendors = [] } = useDottoreVendors();

  const kpi = useMemo(() => {
    const now = new Date();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const inMonth = preventivi.filter((p) => new Date(p.created_at) >= startMonth);
    const accepted = preventivi.filter((p) => p.status === "accettato" || p.status === "in_pratica");
    const sent = preventivi.filter((p) => p.status === "inviato");
    const lost = preventivi.filter((p) => p.status === "perso");
    const conv = preventivi.length > 0
      ? Math.round((accepted.length / preventivi.length) * 100)
      : 0;
    const activeVendors = vendors.filter((v: any) => v.active).length;
    return {
      totMese: inMonth.length,
      sent: sent.length,
      accepted: accepted.length,
      lost: lost.length,
      conv,
      activeVendors,
      totVendors: vendors.length,
    };
  }, [preventivi, vendors]);

  const items = [
    { label: "Preventivi del mese", value: kpi.totMese, color: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
    { label: "Inviati in attesa", value: kpi.sent, color: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
    { label: "Accettati / In pratica", value: kpi.accepted, color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
    { label: "Persi", value: kpi.lost, color: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
    { label: "Conversion rate", value: `${kpi.conv}%`, color: "bg-primary/10 text-primary" },
    { label: "Vendor attivi", value: `${kpi.activeVendors} / ${kpi.totVendors}`, color: "bg-purple-500/10 text-purple-700 dark:text-purple-300" },
  ];

  const topVendors = useMemo(() => {
    const byVendor: Record<string, { count: number; revenue: number }> = {};
    for (const p of preventivi) {
      if (p.status !== "accettato" && p.status !== "in_pratica") continue;
      const k = p.vendor_id;
      byVendor[k] = byVendor[k] || { count: 0, revenue: 0 };
      byVendor[k].count += 1;
      byVendor[k].revenue += Number(p.monthly_fee || 0) * Number(p.duration_months || 0);
    }
    return Object.entries(byVendor)
      .map(([uid, v]) => {
        const vendor = vendors.find((x: any) => x.user_id === uid);
        return {
          uid,
          name: (vendor as any)?.display_name || (vendor as any)?.email || "—",
          count: v.count,
          revenue: v.revenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [preventivi, vendors]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {items.map((it) => (
          <Card key={it.label}>
            <CardContent className="p-4">
              <div className={`inline-flex items-center justify-center h-9 w-9 rounded-md ${it.color} mb-2`}>
                <BarChart3 className="h-4 w-4" />
              </div>
              <div className="text-2xl font-bold">{it.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{it.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">Top 5 Venditori (per fatturato contratto)</h3>
            <Badge variant="secondary">{topVendors.length}</Badge>
          </div>
          {topVendors.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              Nessun preventivo accettato ancora.
            </p>
          ) : (
            <div className="space-y-2">
              {topVendors.map((v, i) => (
                <div key={v.uid} className="flex items-center justify-between p-2 rounded-md bg-muted/40">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-semibold">
                      #{i + 1}
                    </div>
                    <div>
                      <div className="font-medium text-sm">{v.name}</div>
                      <div className="text-xs text-muted-foreground">{v.count} contratti</div>
                    </div>
                  </div>
                  <div className="text-sm font-semibold">
                    € {v.revenue.toLocaleString("it-IT", { maximumFractionDigits: 0 })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
