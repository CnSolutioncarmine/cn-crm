import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertTriangle } from "lucide-react";
import { useCompanyContext } from "@/contexts/CompanyContext";

export function PendingDeliveriesCard() {
  const { currentCompany } = useCompanyContext();

  const { data: stats } = useQuery({
    queryKey: ["pending-deliveries-stats", currentCompany?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_supply_deliveries")
        .select("id, created_at")
        .eq("status", "pending")
        .eq("company_id", currentCompany?.id || "");

      const now = Date.now();
      const days = (d: any) => Math.floor((now - new Date(d.created_at).getTime()) / (1000 * 60 * 60 * 24));
      const list = data || [];
      return {
        total: list.length,
        d30: list.filter((d) => days(d) >= 30 && days(d) < 60).length,
        d60: list.filter((d) => days(d) >= 60 && days(d) < 90).length,
        d90: list.filter((d) => days(d) >= 90).length,
      };
    },
    enabled: !!currentCompany?.id,
  });

  if (!stats || stats.total === 0) return null;

  return (
    <Card className="border-warning/40 bg-warning/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          Consegne in sospeso ({stats.total})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-md border p-2 text-center">
            <div className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Clock className="h-3 w-3" /> 30+ gg
            </div>
            <div className="text-2xl font-bold text-warning">{stats.d30}</div>
          </div>
          <div className="rounded-md border p-2 text-center">
            <div className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Clock className="h-3 w-3" /> 60+ gg
            </div>
            <div className="text-2xl font-bold text-orange-600">{stats.d60}</div>
          </div>
          <div className="rounded-md border p-2 text-center">
            <div className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <Clock className="h-3 w-3" /> 90+ gg
            </div>
            <div className="text-2xl font-bold text-destructive">{stats.d90}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
