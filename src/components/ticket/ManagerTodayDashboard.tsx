import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, AlertTriangle, Clock, Inbox, Wrench } from "lucide-react";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { differenceInMinutes, differenceInHours } from "date-fns";
import { useNavigate } from "react-router-dom";

export function ManagerTodayDashboard() {
  const { currentCompany } = useCompanyContext();
  const navigate = useNavigate();
  const companyId = currentCompany?.id;

  // Active technicians in field
  const { data: activeSessions = [], isLoading: loadingSessions } = useQuery({
    queryKey: ["active_sessions_today", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("intervention_sessions")
        .select("id, started_at, employee_id, ticket:tickets(id, subject, client:clients(company_name)), employee:employees!employee_id(first_name, last_name)")
        .eq("status", "in_progress")
        .eq("company_id", companyId!);
      return data || [];
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  // SLA at risk (due in < 2h)
  const { data: slaRisk = [], isLoading: loadingSla } = useQuery({
    queryKey: ["sla_risk_today", companyId],
    queryFn: async () => {
      const twoHoursFromNow = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("tickets")
        .select("id, subject, sla_due_at, priority, client:clients(company_name)")
        .eq("company_id", companyId!)
        .not("sla_due_at", "is", null)
        .lte("sla_due_at", twoHoursFromNow)
        .not("status", "in", '("chiuso","risolto")')
        .order("sla_due_at", { ascending: true })
        .limit(10);
      return data || [];
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  // Unassigned tickets
  const { data: unassigned = [], isLoading: loadingUnassigned } = useQuery({
    queryKey: ["unassigned_tickets_today", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id, subject, priority, created_at, client:clients(company_name)")
        .eq("company_id", companyId!)
        .is("assigned_to", null)
        .eq("status", "aperto")
        .order("created_at", { ascending: false })
        .limit(10);
      return data || [];
    },
    enabled: !!companyId,
    refetchInterval: 60000,
  });

  const isLoading = loadingSessions || loadingSla || loadingUnassigned;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-48" />)}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Active technicians */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Tecnici in Campo
            <Badge variant="secondary" className="ml-auto">{activeSessions.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activeSessions.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nessun tecnico attivo</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {activeSessions.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-muted/30 cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/ticket/${s.ticket?.id}`)}>
                  <div className="min-w-0">
                    <p className="font-medium truncate text-xs">
                      {s.employee?.first_name} {s.employee?.last_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{s.ticket?.subject}</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    <Clock className="h-3 w-3 mr-1" />
                    {differenceInMinutes(new Date(), new Date(s.started_at))}min
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* SLA at risk */}
      <Card className={slaRisk.length > 0 ? "border-destructive/30" : ""}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <AlertTriangle className={`h-4 w-4 ${slaRisk.length > 0 ? "text-destructive" : "text-muted-foreground"}`} />
            SLA a Rischio
            {slaRisk.length > 0 && <Badge variant="destructive" className="ml-auto">{slaRisk.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {slaRisk.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Tutto in regola ✓</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {slaRisk.map((t: any) => {
                const hoursLeft = differenceInHours(new Date(t.sla_due_at), new Date());
                const isExpired = hoursLeft < 0;
                return (
                  <div key={t.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-muted/30 cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/ticket/${t.id}`)}>
                    <div className="min-w-0">
                      <p className="font-medium truncate text-xs">{t.subject}</p>
                      <p className="text-xs text-muted-foreground truncate">{t.client?.company_name}</p>
                    </div>
                    <Badge variant={isExpired ? "destructive" : "secondary"} className="text-[10px] shrink-0">
                      {isExpired ? "SCADUTO" : `${hoursLeft}h`}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Unassigned */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Inbox className="h-4 w-4 text-amber-500" />
            Non Assegnati
            {unassigned.length > 0 && <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">{unassigned.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unassigned.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Tutti assegnati ✓</p>
          ) : (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {unassigned.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-muted/30 cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/ticket/${t.id}`)}>
                  <div className="min-w-0">
                    <p className="font-medium truncate text-xs">{t.subject}</p>
                    <p className="text-xs text-muted-foreground truncate">{t.client?.company_name}</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0 capitalize">{t.priority}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
