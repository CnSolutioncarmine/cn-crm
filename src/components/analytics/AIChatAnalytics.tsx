import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCompanyContext } from '@/contexts/CompanyContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Bot, 
  MessageCircle, 
  CheckCircle, 
  AlertTriangle, 
  TrendingUp,
  Lightbulb,
  ThumbsUp,
  ThumbsDown,
  Smile,
  Meh,
  Frown,
  Clock,
  Cpu
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { format, subDays } from 'date-fns';
import { it } from 'date-fns/locale';

interface AIAnalytics {
  totalConversations: number;
  resolvedByAI: number;
  escalatedCount: number;
  avgSentimentScore: number;
  avgResolutionRating: number;
  avgMessageCount: number;
  avgResolutionMinutes: number;
}

interface TopSolution {
  id: string;
  solution_summary: string;
  success_count: number;
  failure_count: number;
  success_rate: number;
}

interface ConversationTrend {
  date: string;
  total: number;
  resolved: number;
}

interface ModelStats {
  model: string;
  brand: string;
  count: number;
  resolvedCount: number;
  resolvedRate: number;
}

export function AIChatAnalytics() {
  const { currentCompany } = useCompanyContext();

  // Fetch main metrics including resolution time
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['ai-chat-metrics', currentCompany?.id],
    queryFn: async (): Promise<AIAnalytics> => {
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();
      
      const { data, error } = await supabase
        .from('customer_ai_conversations')
        .select('resolved_by_ai, escalated, sentiment_score, resolution_rating, message_count, created_at, resolved_at')
        .gte('created_at', thirtyDaysAgo);

      if (error) throw error;

      const total = data?.length || 0;
      const resolved = data?.filter(c => c.resolved_by_ai).length || 0;
      const escalated = data?.filter(c => c.escalated).length || 0;
      const avgSentiment = data?.reduce((acc, c) => acc + (c.sentiment_score || 3), 0) / (total || 1);
      const ratingsCount = data?.filter(c => c.resolution_rating).length || 0;
      const avgRating = ratingsCount > 0 
        ? data.filter(c => c.resolution_rating).reduce((acc, c) => acc + c.resolution_rating!, 0) / ratingsCount 
        : 0;
      const avgMessages = data?.reduce((acc, c) => acc + (c.message_count || 0), 0) / (total || 1);

      // Calculate average resolution time
      const resolvedWithTime = data?.filter(c => c.resolved_at && c.resolved_by_ai) || [];
      const avgResolutionMinutes = resolvedWithTime.length > 0
        ? resolvedWithTime.reduce((acc, c) => {
            const created = new Date(c.created_at);
            const resolved = new Date(c.resolved_at!);
            return acc + (resolved.getTime() - created.getTime()) / 60000;
          }, 0) / resolvedWithTime.length
        : 0;

      return {
        totalConversations: total,
        resolvedByAI: resolved,
        escalatedCount: escalated,
        avgSentimentScore: Math.round(avgSentiment * 10) / 10,
        avgResolutionRating: Math.round(avgRating * 10) / 10,
        avgMessageCount: Math.round(avgMessages * 10) / 10,
        avgResolutionMinutes: Math.round(avgResolutionMinutes),
      };
    },
    enabled: !!currentCompany?.id,
  });

  // Fetch problems by machine model - get data from customer_ai_messages metadata
  const { data: modelStats } = useQuery({
    queryKey: ['ai-problems-by-model', currentCompany?.id],
    queryFn: async (): Promise<ModelStats[]> => {
      const thirtyDaysAgo = subDays(new Date(), 30).toISOString();
      
      // Get conversations with their client IDs
      const { data: conversations, error } = await supabase
        .from('customer_ai_conversations')
        .select('id, resolved_by_ai, client_id')
        .gte('created_at', thirtyDaysAgo)
        .not('client_id', 'is', null);

      if (error) throw error;
      if (!conversations || conversations.length === 0) return [];

      // Get client IDs to fetch their machines
      const clientIds = [...new Set(conversations.map(c => c.client_id).filter(Boolean))];
      
      // Get machines for these clients
      const { data: machines } = await supabase
        .from('machines')
        .select('id, brand, model, client_id')
        .in('client_id', clientIds);

      // Group machines by client for quick lookup (take first machine per client as representative)
      const clientMachineMap = new Map<string, { brand: string; model: string }>();
      (machines || []).forEach(m => {
        if (!clientMachineMap.has(m.client_id)) {
          clientMachineMap.set(m.client_id, { brand: m.brand, model: m.model });
        }
      });

      // Group conversations by brand/model
      const grouped = conversations.reduce((acc, conv) => {
        const machine = clientMachineMap.get(conv.client_id);
        if (!machine) return acc;
        
        const key = `${machine.brand}|${machine.model}`;
        if (!acc[key]) {
          acc[key] = { brand: machine.brand, model: machine.model, count: 0, resolvedCount: 0 };
        }
        acc[key].count++;
        if (conv.resolved_by_ai) acc[key].resolvedCount++;
        return acc;
      }, {} as Record<string, { brand: string; model: string; count: number; resolvedCount: number }>);

      return Object.values(grouped)
        .map(item => ({
          ...item,
          resolvedRate: item.count > 0 ? Math.round((item.resolvedCount / item.count) * 100) : 0
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);
    },
    enabled: !!currentCompany?.id,
  });

  // Fetch top solutions
  const { data: topSolutions } = useQuery({
    queryKey: ['ai-top-solutions', currentCompany?.id],
    queryFn: async (): Promise<TopSolution[]> => {
      const { data, error } = await supabase
        .from('ai_learned_solutions')
        .select('id, solution_summary, success_count, failure_count')
        .or(`success_count.gt.0,failure_count.gt.0`)
        .order('success_count', { ascending: false })
        .limit(10);

      if (error) throw error;

      return (data || []).map(s => ({
        ...s,
        success_rate: s.success_count && (s.success_count + (s.failure_count || 0)) > 0
          ? Math.round((s.success_count / (s.success_count + (s.failure_count || 0))) * 100)
          : 0,
      }));
    },
    enabled: !!currentCompany?.id,
  });

  // Fetch conversation trends (last 14 days)
  const { data: trends } = useQuery({
    queryKey: ['ai-conversation-trends', currentCompany?.id],
    queryFn: async (): Promise<ConversationTrend[]> => {
      const results: ConversationTrend[] = [];
      
      for (let i = 13; i >= 0; i--) {
        const date = subDays(new Date(), i);
        const dateStr = format(date, 'yyyy-MM-dd');
        const nextDateStr = format(subDays(new Date(), i - 1), 'yyyy-MM-dd');
        
        const { data, error } = await supabase
          .from('customer_ai_conversations')
          .select('resolved_by_ai')
          .gte('created_at', dateStr)
          .lt('created_at', nextDateStr);

        if (!error) {
          results.push({
            date: format(date, 'dd MMM', { locale: it }),
            total: data?.length || 0,
            resolved: data?.filter(c => c.resolved_by_ai).length || 0,
          });
        }
      }
      
      return results;
    },
    enabled: !!currentCompany?.id,
  });

  const resolutionRate = metrics && metrics.totalConversations > 0
    ? Math.round((metrics.resolvedByAI / metrics.totalConversations) * 100)
    : 0;

  const getSentimentIcon = (score: number) => {
    if (score >= 4) return <Smile className="h-5 w-5 text-green-500" />;
    if (score >= 2.5) return <Meh className="h-5 w-5 text-amber-500" />;
    return <Frown className="h-5 w-5 text-red-500" />;
  };

  if (metricsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Conversazioni Totali</CardTitle>
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.totalConversations || 0}</div>
            <p className="text-xs text-muted-foreground">Ultimi 30 giorni</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Risolte dall'AI</CardTitle>
            <Bot className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{resolutionRate}%</div>
            <p className="text-xs text-muted-foreground">
              {metrics?.resolvedByAI || 0} su {metrics?.totalConversations || 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Escalate</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{metrics?.escalatedCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              Trasferite a operatore
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tempo Medio Risoluzione</CardTitle>
            <Clock className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {metrics?.avgResolutionMinutes || 0} min
            </div>
            <p className="text-xs text-muted-foreground">
              Per conversazioni risolte AI
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Trend Conversazioni
            </CardTitle>
            <CardDescription>Ultime 2 settimane</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line 
                    type="monotone" 
                    dataKey="total" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    name="Totali"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="resolved" 
                    stroke="hsl(142, 76%, 36%)" 
                    strokeWidth={2}
                    name="Risolte AI"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Resolution Rate Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Tasso di Risoluzione AI
            </CardTitle>
            <CardDescription>Performance dell'assistente virtuale</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Risolte autonomamente</span>
                <span className="text-sm font-bold text-green-600">{resolutionRate}%</span>
              </div>
              <Progress value={resolutionRate} className="h-3" />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4">
              <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                <ThumbsUp className="h-5 w-5 text-green-600" />
                <div>
                  <div className="text-lg font-bold text-green-600">{metrics?.resolvedByAI || 0}</div>
                  <div className="text-xs text-muted-foreground">Risolte AI</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg">
                <ThumbsDown className="h-5 w-5 text-amber-600" />
                <div>
                  <div className="text-lg font-bold text-amber-600">{metrics?.escalatedCount || 0}</div>
                  <div className="text-xs text-muted-foreground">Escalate</div>
                </div>
              </div>
            </div>

            {metrics?.avgResolutionRating && metrics.avgResolutionRating > 0 && (
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Rating medio utenti</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className={star <= Math.round(metrics.avgResolutionRating) 
                          ? 'text-yellow-400' 
                          : 'text-gray-300'
                        }
                      >
                        ★
                      </span>
                    ))}
                    <span className="ml-2 text-sm font-medium">
                      {metrics.avgResolutionRating.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Machine Model Heatmap + Top Solutions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Machine Model Heatmap */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5" />
              Problemi per Modello
            </CardTitle>
            <CardDescription>Modelli con più richieste di assistenza</CardDescription>
          </CardHeader>
          <CardContent>
            {modelStats && modelStats.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={modelStats} layout="vertical" margin={{ left: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis 
                      dataKey="model" 
                      type="category" 
                      tick={{ fontSize: 11 }} 
                      width={75}
                    />
                    <Tooltip 
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload as ModelStats;
                          return (
                            <div className="bg-background border rounded-lg p-3 shadow-lg">
                              <p className="font-medium">{data.brand} {data.model}</p>
                              <p className="text-sm text-muted-foreground">{data.count} richieste</p>
                              <p className="text-sm text-green-600">{data.resolvedRate}% risolte AI</p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="count" name="Richieste" radius={[0, 4, 4, 0]}>
                      {modelStats.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.resolvedRate >= 70 ? 'hsl(142, 76%, 36%)' : 
                                entry.resolvedRate >= 40 ? 'hsl(38, 92%, 50%)' : 
                                'hsl(0, 84%, 60%)'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Cpu className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>Nessun dato disponibile</p>
                <p className="text-sm">I dati appariranno con le prime conversazioni</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Solutions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              Soluzioni Più Efficaci
            </CardTitle>
            <CardDescription>
              Soluzioni apprese con il miglior tasso di successo
            </CardDescription>
          </CardHeader>
          <CardContent>
            {topSolutions && topSolutions.length > 0 ? (
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {topSolutions.map((solution, index) => (
                  <div 
                    key={solution.id}
                    className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-sm">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {solution.solution_summary}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-xs">
                          {solution.success_count || 0} successi
                        </Badge>
                        {solution.failure_count > 0 && (
                          <Badge variant="outline" className="text-xs text-amber-600">
                            {solution.failure_count} fallimenti
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-lg font-bold ${
                        solution.success_rate >= 80 ? 'text-green-600' :
                        solution.success_rate >= 50 ? 'text-amber-600' :
                        'text-red-600'
                      }`}>
                        {solution.success_rate}%
                      </div>
                      <div className="text-xs text-muted-foreground">successo</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Lightbulb className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>Nessuna soluzione appresa ancora</p>
                <p className="text-sm">Le soluzioni vengono apprese automaticamente dai ticket risolti</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sentiment Card */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium">Sentiment Medio Conversazioni</CardTitle>
          {getSentimentIcon(metrics?.avgSentimentScore || 3)}
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="text-2xl font-bold">{metrics?.avgSentimentScore || 3}/5</div>
            <div className="text-sm text-muted-foreground">
              Media {metrics?.avgMessageCount || 0} messaggi per conversazione
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
