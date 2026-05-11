import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useHRStats } from "@/hooks/useHRStats";
import { 
  Users, 
  UserCheck, 
  Calendar, 
  Receipt, 
  Clock,
  TrendingUp,
  Building2,
  Briefcase,
  Loader2,
  AlertCircle
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

export function HRDashboard() {
  const { data: stats, isLoading, error } = useHRStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="pt-6 text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
          <p className="text-muted-foreground">Errore nel caricamento delle statistiche</p>
        </CardContent>
      </Card>
    );
  }

  if (!stats) return null;

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Dipendenti
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl md:text-2xl font-bold">{stats.totalEmployees}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.activeEmployees} attivi
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Presenti
            </CardTitle>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl md:text-2xl font-bold text-emerald-500">{stats.presentToday}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.onLeaveToday} assenti
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              In Attesa
            </CardTitle>
            <Calendar className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-baseline gap-1 md:gap-2 flex-wrap">
              <span className="text-xl md:text-2xl font-bold">{stats.pendingLeaveRequests}</span>
              <span className="text-xs text-muted-foreground">ferie</span>
              <span className="text-xl md:text-2xl font-bold">{stats.pendingExpenseReports}</span>
              <span className="text-xs text-muted-foreground">spese</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground">
              Spese Mese
            </CardTitle>
            <Receipt className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl md:text-2xl font-bold">
              €{stats.totalExpensesThisMonth.toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1 hidden sm:block">
              Approvate
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Employees by Department */}
        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <Building2 className="w-4 h-4 md:w-5 md:h-5" />
              Per Reparto
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.employeesByDepartment.length > 0 ? (
              <div className="h-48 md:h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.employeesByDepartment} layout="vertical">
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="department" type="category" width={70} tick={{ fontSize: 10 }} />
                    <Tooltip 
                      formatter={(value) => [`${value} dipendenti`, 'Totale']}
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px'
                      }}
                    />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-48 md:h-64 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">Nessun dato</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Employees by Role */}
        <Card>
          <CardHeader className="pb-2 md:pb-4">
            <CardTitle className="flex items-center gap-2 text-sm md:text-base">
              <Briefcase className="w-4 h-4 md:w-5 md:h-5" />
              Per Ruolo
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.employeesByRole.length > 0 ? (
              <div className="h-48 md:h-64 flex flex-col md:flex-row items-center">
                <div className="w-full md:w-1/2 h-32 md:h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.employeesByRole}
                        dataKey="count"
                        nameKey="role"
                        cx="50%"
                        cy="50%"
                        innerRadius={30}
                        outerRadius={50}
                        paddingAngle={2}
                      >
                        {stats.employeesByRole.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        formatter={(value) => [`${value}`, '']}
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px'
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="w-full md:w-1/2 space-y-1 md:space-y-2 mt-2 md:mt-0">
                  {stats.employeesByRole.map((item, index) => (
                    <div key={item.role} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-2 h-2 md:w-3 md:h-3 rounded-full shrink-0" 
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-xs md:text-sm truncate">{item.role}</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">{item.count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-48 md:h-64 flex items-center justify-center text-muted-foreground">
                <p className="text-sm">Nessun dato</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border-emerald-500/20">
          <CardContent className="pt-4 md:pt-6 pb-4">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="p-2 md:p-3 bg-emerald-500/20 rounded-lg">
                <Clock className="w-5 h-5 md:w-6 md:h-6 text-emerald-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Ore Settimana</p>
                <p className="text-xl md:text-2xl font-bold">{stats.hoursThisWeek}h</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-500/5 border-blue-500/20">
          <CardContent className="pt-4 md:pt-6 pb-4">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="p-2 md:p-3 bg-blue-500/20 rounded-lg">
                <TrendingUp className="w-5 h-5 md:w-6 md:h-6 text-blue-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Tasso Presenza</p>
                <p className="text-xl md:text-2xl font-bold">
                  {stats.activeEmployees > 0 
                    ? Math.round((stats.presentToday / stats.activeEmployees) * 100) 
                    : 0}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500/10 to-purple-500/5 border-purple-500/20">
          <CardContent className="pt-4 md:pt-6 pb-4">
            <div className="flex items-center gap-3 md:gap-4">
              <div className="p-2 md:p-3 bg-purple-500/20 rounded-lg">
                <Receipt className="w-5 h-5 md:w-6 md:h-6 text-purple-500" />
              </div>
              <div>
                <p className="text-xs md:text-sm text-muted-foreground">Media Spese</p>
                <p className="text-xl md:text-2xl font-bold">
                  €{stats.activeEmployees > 0 
                    ? (stats.totalExpensesThisMonth / stats.activeEmployees).toLocaleString("it-IT", { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                    : 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
