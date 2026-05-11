import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCRMStats } from "@/hooks/useCRMStats";
import { Skeleton } from "@/components/ui/skeleton";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";
import { CalendarClock, TrendingUp, Users, Target, Trophy, XCircle, Phone, Mail, Calendar, FileText } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { useNavigate } from "react-router-dom";

const CRMDashboard = () => {
  const { data: stats, isLoading } = useCRMStats();
  const navigate = useNavigate();

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'call': return <Phone className="h-4 w-4" />;
      case 'email': return <Mail className="h-4 w-4" />;
      case 'meeting': return <Calendar className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <h1 className="text-2xl font-bold">Dashboard CRM</h1>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard CRM</h1>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Valore Pipeline</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(stats?.totalPipelineValue || 0)}</div>
            <p className="text-xs text-muted-foreground">Ponderato per probabilità</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Opportunità Attive</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalCount || 0}</div>
            <p className="text-xs text-muted-foreground">In tutte le pipeline</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Vinte</CardTitle>
            <Trophy className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.wonCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Tasso: {(stats?.conversionRate || 0).toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Perse</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats?.lostCount || 0}</div>
            <p className="text-xs text-muted-foreground">Da analizzare</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Opportunities by Stage */}
        <Card>
          <CardHeader>
            <CardTitle>Opportunità per Fase</CardTitle>
            <CardDescription>Distribuzione nelle fasi della pipeline</CardDescription>
          </CardHeader>
          <CardContent>
            {stats?.opportunitiesByStage && stats.opportunitiesByStage.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={stats.opportunitiesByStage}
                    dataKey="count"
                    nameKey="stage_name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ stage_name, count }) => `${stage_name}: ${count}`}
                  >
                    {stats.opportunitiesByStage.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.stage_color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                Nessuna opportunità presente
              </div>
            )}
          </CardContent>
        </Card>

        {/* Monthly Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Trend Mensile</CardTitle>
            <CardDescription>Valore opportunità create per mese</CardDescription>
          </CardHeader>
          <CardContent>
            {stats?.monthlyTrend && stats.monthlyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={stats.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis tickFormatter={(v) => `€${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                Nessun dato disponibile
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Upcoming Activities */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5" />
              Attività in Scadenza
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.upcomingActivities && stats.upcomingActivities.length > 0 ? (
              <div className="space-y-3">
                {stats.upcomingActivities.slice(0, 5).map((activity) => (
                  <div 
                    key={activity.id} 
                    className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => navigate('/pipeline')}
                  >
                    <div className="p-2 rounded-full bg-primary/10">
                      {getActivityIcon(activity.activity_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{activity.title}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {activity.opportunity_name}
                      </p>
                      <p className="text-xs text-primary">
                        {formatDistanceToNow(new Date(activity.scheduled_at), { addSuffix: true, locale: it })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Nessuna attività programmata</p>
            )}
          </CardContent>
        </Card>

        {/* Top Opportunities */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Top Opportunità
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.topOpportunities && stats.topOpportunities.length > 0 ? (
              <div className="space-y-3">
                {stats.topOpportunities.map((opp: any) => (
                  <div 
                    key={opp.id} 
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => navigate('/pipeline')}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{opp.name}</p>
                      <Badge 
                        variant="outline" 
                        style={{ borderColor: opp.pipeline_stages?.color, color: opp.pipeline_stages?.color }}
                      >
                        {opp.pipeline_stages?.name}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">{formatCurrency(opp.value || 0)}</p>
                      <p className="text-xs text-muted-foreground">{opp.probability}%</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Nessuna opportunità attiva</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Leads */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Lead Recenti
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recentLeads && stats.recentLeads.length > 0 ? (
              <div className="space-y-3">
                {stats.recentLeads.map((lead: any) => (
                  <div 
                    key={lead.id} 
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => navigate(`/clienti/${lead.id}`)}
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{lead.company_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(lead.created_at), { addSuffix: true, locale: it })}
                      </p>
                    </div>
                    <Badge variant="secondary">Lead</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">Nessun lead recente</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CRMDashboard;
