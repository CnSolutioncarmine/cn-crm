import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Brain, BookOpen, Upload, FileText, MessageSquare, 
  CheckCircle2, Clock, TrendingUp, AlertTriangle 
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

interface StatsData {
  total: number;
  verified: number;
  pending: number;
  bySource: { name: string; value: number; color: string }[];
  topBrands: { brand: string; count: number }[];
  recentActivity: { date: string; count: number }[];
  successRate: number;
}

const SOURCE_COLORS: Record<string, string> = {
  manual_training: "#9333ea",
  imported: "#3b82f6",
  ticket_learning: "#10b981",
  chat_feedback: "#f59e0b",
};

const SOURCE_LABELS: Record<string, string> = {
  manual_training: "Manuale",
  imported: "Importato",
  ticket_learning: "Ticket CRM",
  chat_feedback: "Chat AI",
};

export function TrainingStats() {
  const { currentCompany } = useCompanyContext();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["ai-training-stats", currentCompany?.id],
    queryFn: async (): Promise<StatsData> => {
      if (!currentCompany?.id) {
        return {
          total: 0,
          verified: 0,
          pending: 0,
          bySource: [],
          topBrands: [],
          recentActivity: [],
          successRate: 0,
        };
      }

      const { data: solutions, error } = await supabase
        .from("ai_learned_solutions")
        .select("*")
        .eq("company_id", currentCompany.id);

      if (error) throw error;

      const total = solutions?.length || 0;
      const verified = solutions?.filter(s => s.is_verified).length || 0;
      const pending = total - verified;

      // Group by source
      const sourceCounts: Record<string, number> = {};
      solutions?.forEach(s => {
        const source = s.source_type || "ticket_learning";
        sourceCounts[source] = (sourceCounts[source] || 0) + 1;
      });

      const bySource = Object.entries(sourceCounts).map(([source, count]) => ({
        name: SOURCE_LABELS[source] || source,
        value: count,
        color: SOURCE_COLORS[source] || "#6b7280",
      }));

      // Top brands
      const brandCounts: Record<string, number> = {};
      solutions?.forEach(s => {
        brandCounts[s.machine_brand] = (brandCounts[s.machine_brand] || 0) + 1;
      });

      const topBrands = Object.entries(brandCounts)
        .map(([brand, count]) => ({ brand, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      // Calculate success rate
      let totalSuccess = 0;
      let totalFeedback = 0;
      solutions?.forEach(s => {
        const success = s.success_count || 0;
        const failure = s.failure_count || 0;
        totalSuccess += success;
        totalFeedback += success + failure;
      });
      const successRate = totalFeedback > 0 ? (totalSuccess / totalFeedback) * 100 : 0;

      return {
        total,
        verified,
        pending,
        bySource,
        topBrands,
        recentActivity: [],
        successRate,
      };
    },
    enabled: !!currentCompany?.id,
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="pt-6">
              <Skeleton className="h-8 w-24 mb-2" />
              <Skeleton className="h-4 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.total || 0}</p>
                <p className="text-sm text-muted-foreground">Soluzioni Totali</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-100 dark:bg-emerald-950">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.verified || 0}</p>
                <p className="text-sm text-muted-foreground">Validate</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-100 dark:bg-amber-950">
                <Clock className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.pending || 0}</p>
                <p className="text-sm text-muted-foreground">Da Validare</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-950">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {stats?.successRate?.toFixed(0) || 0}%
                </p>
                <p className="text-sm text-muted-foreground">Tasso Successo</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Source Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Distribuzione per Fonte</CardTitle>
            <CardDescription>
              Da dove provengono le soluzioni apprese
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats?.bySource && stats.bySource.length > 0 ? (
              <div className="flex items-center gap-6">
                <div className="w-40 h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.bySource}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={60}
                      >
                        {stats.bySource.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2">
                  {stats.bySource.map((source) => (
                    <div key={source.name} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: source.color }}
                        />
                        <span className="text-sm">{source.name}</span>
                      </div>
                      <span className="font-medium">{source.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-muted-foreground">
                <p>Nessun dato disponibile</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Brands */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top Marche</CardTitle>
            <CardDescription>
              Marche con più soluzioni nella base di conoscenza
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats?.topBrands && stats.topBrands.length > 0 ? (
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.topBrands} layout="vertical">
                    <XAxis type="number" hide />
                    <YAxis 
                      type="category" 
                      dataKey="brand" 
                      width={100}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={4} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-muted-foreground">
                <p>Nessun dato disponibile</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Improvement Suggestions */}
      {stats && stats.pending > 0 && (
        <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium text-amber-800 dark:text-amber-200 mb-1">
                  Soluzioni da Validare
                </h4>
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Hai {stats.pending} soluzion{stats.pending === 1 ? "e" : "i"} in attesa di validazione. 
                  L'AI utilizza solo le soluzioni validate per rispondere ai clienti.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
