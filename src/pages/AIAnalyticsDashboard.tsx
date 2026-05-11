import React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  MessageSquare,
  Bot,
  UserPlus,
  Clock,
  Star,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Users,
  BarChart3,
  ThumbsUp,
  ThumbsDown,
  Calendar,
  Sparkles,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

interface DailyStats {
  date: string;
  total: number;
  resolved_ai: number;
  takeovers: number;
  avg_response_time: number;
  avg_sentiment: number;
  avg_clarity: number;
  avg_usefulness: number;
}

interface OperatorStats {
  operator_id: string;
  operator_name: string;
  conversations_handled: number;
  avg_response_time: number;
  avg_rating: number;
  ratings_count: number;
}

interface TopKeyword {
  keyword: string;
  count: number;
}

interface HeatmapData {
  hour: number;
  dayOfWeek: number;
  count: number;
}

interface FeedbackStats {
  totalRatings: number;
  avgClarity: number;
  avgUsefulness: number;
  wouldRecommendPercent: number;
  positiveRatings: number;
  negativeRatings: number;
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'];

export default function AIAnalyticsDashboard() {
  const { user } = useAuthContext();
  const [dateRange, setDateRange] = React.useState<'today' | 'week' | 'month'>('week');

  const getDateRange = () => {
    const now = new Date();
    switch (dateRange) {
      case 'today':
        return { start: startOfDay(now), end: endOfDay(now) };
      case 'week':
        return { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
      case 'month':
        return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
    }
  };

  const { start, end } = getDateRange();

  // Fetch conversation stats
  const { data: stats, isLoading } = useQuery({
    queryKey: ['ai-analytics', dateRange, user?.id],
    queryFn: async () => {
      // Get employee company
      const { data: empData } = await supabase
        .from('employees')
        .select('company_id')
        .eq('user_id', user?.id)
        .maybeSingle();

      if (!empData?.company_id) return null;

      // Get conversations in range with feedback data
      const { data: conversations } = await supabase
        .from('customer_ai_conversations')
        .select('*, clarity_rating, usefulness_rating, would_recommend')
        .eq('company_id', empData.company_id)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      if (!conversations) return null;

      const total = conversations.length;
      const resolvedByAI = conversations.filter(c => !c.is_human_controlled).length;
      const takeovers = conversations.filter(c => c.is_human_controlled).length;
      const avgSentiment = conversations.reduce((acc, c) => 
        acc + (c.sentiment_score || 0), 0) / (total || 1);

      // Feedback statistics
      const withClarity = conversations.filter(c => c.clarity_rating != null);
      const withUsefulness = conversations.filter(c => c.usefulness_rating != null);
      const withRecommend = conversations.filter(c => c.would_recommend != null);
      const positiveRatings = conversations.filter(c => 
        c.clarity_rating && c.clarity_rating >= 4
      ).length;
      const negativeRatings = conversations.filter(c => 
        c.clarity_rating && c.clarity_rating <= 2
      ).length;

      const feedbackStats: FeedbackStats = {
        totalRatings: withClarity.length,
        avgClarity: withClarity.length > 0 
          ? withClarity.reduce((sum, c) => sum + (c.clarity_rating || 0), 0) / withClarity.length 
          : 0,
        avgUsefulness: withUsefulness.length > 0
          ? withUsefulness.reduce((sum, c) => sum + (c.usefulness_rating || 0), 0) / withUsefulness.length
          : 0,
        wouldRecommendPercent: withRecommend.length > 0
          ? (withRecommend.filter(c => c.would_recommend === true).length / withRecommend.length) * 100
          : 0,
        positiveRatings,
        negativeRatings,
      };

      // Calculate daily breakdown with feedback
      const dailyMap = new Map<string, DailyStats>();
      conversations.forEach(c => {
        const dateKey = format(new Date(c.created_at), 'yyyy-MM-dd');
        const existing = dailyMap.get(dateKey) || {
          date: dateKey,
          total: 0,
          resolved_ai: 0,
          takeovers: 0,
          avg_response_time: 0,
          avg_sentiment: 0,
          avg_clarity: 0,
          avg_usefulness: 0,
        };
        existing.total++;
        if (!c.is_human_controlled) {
          existing.resolved_ai++;
        }
        if (c.is_human_controlled) {
          existing.takeovers++;
        }
        existing.avg_sentiment += c.sentiment_score || 0;
        existing.avg_clarity += c.clarity_rating || 0;
        existing.avg_usefulness += c.usefulness_rating || 0;
        dailyMap.set(dateKey, existing);
      });

      const dailyStats = Array.from(dailyMap.values()).map(d => ({
        ...d,
        avg_sentiment: d.avg_sentiment / (d.total || 1),
        avg_clarity: d.avg_clarity / (d.total || 1),
        avg_usefulness: d.avg_usefulness / (d.total || 1),
      }));

      // Heatmap data: hour x day of week
      const heatmapMap = new Map<string, number>();
      conversations.forEach(c => {
        const date = new Date(c.created_at);
        const hour = date.getHours();
        const dayOfWeek = date.getDay();
        const key = `${dayOfWeek}-${hour}`;
        heatmapMap.set(key, (heatmapMap.get(key) || 0) + 1);
      });

      const heatmapData: HeatmapData[] = [];
      for (let day = 0; day < 7; day++) {
        for (let hour = 0; hour < 24; hour++) {
          heatmapData.push({
            hour,
            dayOfWeek: day,
            count: heatmapMap.get(`${day}-${hour}`) || 0,
          });
        }
      }

      // Get operator metrics (simplified - skip for now as types are incomplete)
      const operatorStats: OperatorStats[] = [];

      // Extract top keywords (simplified)
      const keywordCounts = new Map<string, number>();
      conversations.forEach(c => {
        ((c as any).keywords || []).forEach((kw: string) => {
          keywordCounts.set(kw, (keywordCounts.get(kw) || 0) + 1);
        });
      });

      const topKeywords = Array.from(keywordCounts.entries())
        .map(([keyword, count]) => ({ keyword, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return {
        total,
        resolvedByAI,
        takeovers,
        avgSentiment,
        aiResolutionRate: total > 0 ? (resolvedByAI / total) * 100 : 0,
        takeoverRate: total > 0 ? (takeovers / total) * 100 : 0,
        dailyStats,
        operatorStats,
        topKeywords,
        feedbackStats,
        heatmapData,
      };
    },
    enabled: !!user,
  });

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    return `${Math.round(seconds / 60)}m`;
  };

  return (
    <AppLayout>
      <div className="space-y-6 p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Analytics Chat AI</h1>
            <p className="text-muted-foreground">
              Monitora le performance dell'assistente AI e degli operatori
            </p>
          </div>
          
          <Tabs value={dateRange} onValueChange={(v) => setDateRange(v as typeof dateRange)}>
            <TabsList>
              <TabsTrigger value="today">Oggi</TabsTrigger>
              <TabsTrigger value="week">Settimana</TabsTrigger>
              <TabsTrigger value="month">Mese</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Conversazioni</CardTitle>
              <MessageSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats?.total || 0}</div>
              <p className="text-xs text-muted-foreground">
                nel periodo selezionato
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Risolte da AI</CardTitle>
              <Bot className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats?.resolvedByAI || 0}
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  ({stats?.aiResolutionRate?.toFixed(1) || 0}%)
                </span>
              </div>
              <Progress value={stats?.aiResolutionRate || 0} className="mt-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Takeover</CardTitle>
              <UserPlus className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats?.takeovers || 0}
                <span className="text-sm font-normal text-muted-foreground ml-2">
                  ({stats?.takeoverRate?.toFixed(1) || 0}%)
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                passate a operatore
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Sentiment Medio</CardTitle>
              <Star className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {(stats?.avgSentiment || 0).toFixed(1)}
                <span className="text-yellow-500">⭐</span>
              </div>
              <p className="text-xs text-muted-foreground">
                su scala 1-5
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Daily trend */}
          <Card>
            <CardHeader>
              <CardTitle>Trend Conversazioni</CardTitle>
              <CardDescription>Andamento giornaliero</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={stats?.dailyStats || []}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(v) => format(new Date(v), 'dd/MM')}
                      className="text-xs"
                    />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      labelFormatter={(v) => format(new Date(v), 'dd MMM yyyy', { locale: it })}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="total" 
                      stroke="hsl(var(--primary))" 
                      name="Totali"
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="resolved_ai" 
                      stroke="hsl(var(--chart-2))" 
                      name="Risolte AI"
                      strokeWidth={2}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="takeovers" 
                      stroke="hsl(var(--chart-3))" 
                      name="Takeover"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Resolution pie chart */}
          <Card>
            <CardHeader>
              <CardTitle>Distribuzione Risoluzioni</CardTitle>
              <CardDescription>AI vs Operatore</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Risolte AI', value: stats?.resolvedByAI || 0 },
                        { name: 'Gestite Operatore', value: stats?.takeovers || 0 },
                        { name: 'In corso', value: (stats?.total || 0) - (stats?.resolvedByAI || 0) - (stats?.takeovers || 0) },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {COLORS.map((color, index) => (
                        <Cell key={`cell-${index}`} fill={color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Feedback Section */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Chiarezza Risposte</CardTitle>
              <Sparkles className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {(stats?.feedbackStats?.avgClarity || 0).toFixed(1)}/5
              </div>
              <p className="text-xs text-muted-foreground">
                {stats?.feedbackStats?.totalRatings || 0} valutazioni
              </p>
              <Progress value={(stats?.feedbackStats?.avgClarity || 0) * 20} className="mt-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Utilità Risposte</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {(stats?.feedbackStats?.avgUsefulness || 0).toFixed(1)}/5
              </div>
              <p className="text-xs text-muted-foreground">
                media su {stats?.feedbackStats?.totalRatings || 0} feedback
              </p>
              <Progress value={(stats?.feedbackStats?.avgUsefulness || 0) * 20} className="mt-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Consiglierebbe</CardTitle>
              <ThumbsUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold flex items-center gap-2">
                {(stats?.feedbackStats?.wouldRecommendPercent || 0).toFixed(0)}%
                <span className="text-sm font-normal text-muted-foreground">
                  ({stats?.feedbackStats?.positiveRatings || 0} 👍 / {stats?.feedbackStats?.negativeRatings || 0} 👎)
                </span>
              </div>
              <Progress value={stats?.feedbackStats?.wouldRecommendPercent || 0} className="mt-2" />
            </CardContent>
          </Card>
        </div>

        {/* Heatmap Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Heatmap Conversazioni
            </CardTitle>
            <CardDescription>Volume conversazioni per ora e giorno della settimana</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <div className="min-w-[600px]">
                <div className="grid grid-cols-25 gap-1 text-xs">
                  <div></div>
                  {Array.from({ length: 24 }, (_, i) => (
                    <div key={i} className="text-center text-muted-foreground font-medium">
                      {i}
                    </div>
                  ))}
                  {['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'].map((day, dayIdx) => (
                    <React.Fragment key={day}>
                      <div className="text-right pr-2 text-muted-foreground font-medium">
                        {day}
                      </div>
                      {Array.from({ length: 24 }, (_, hour) => {
                        const cell = stats?.heatmapData?.find(
                          h => h.dayOfWeek === dayIdx && h.hour === hour
                        );
                        const count = cell?.count || 0;
                        const maxCount = Math.max(...(stats?.heatmapData?.map(h => h.count) || [1]));
                        const intensity = maxCount > 0 ? count / maxCount : 0;
                        return (
                          <div
                            key={hour}
                            className="w-full aspect-square rounded-sm transition-colors"
                            style={{
                              backgroundColor: count > 0 
                                ? `hsl(var(--primary) / ${0.1 + intensity * 0.9})`
                                : 'hsl(var(--muted) / 0.3)',
                            }}
                            title={`${day} ${hour}:00 - ${count} conversazioni`}
                          />
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
                <div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
                  <span>Meno</span>
                  <div className="flex gap-1">
                    {[0.1, 0.3, 0.5, 0.7, 0.9].map(opacity => (
                      <div
                        key={opacity}
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: `hsl(var(--primary) / ${opacity})` }}
                      />
                    ))}
                  </div>
                  <span>Più</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bottom section */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Top Keywords */}
          <Card>
            <CardHeader>
              <CardTitle>Top Problemi</CardTitle>
              <CardDescription>Keyword più frequenti</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[250px]">
                {(stats?.topKeywords || []).length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <AlertTriangle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Nessun dato disponibile</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stats?.topKeywords.map((kw, index) => (
                      <div key={kw.keyword} className="flex items-center gap-3">
                        <span className="text-sm font-medium text-muted-foreground w-6">
                          {index + 1}.
                        </span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium">{kw.keyword}</span>
                            <Badge variant="secondary">{kw.count}</Badge>
                          </div>
                          <Progress 
                            value={(kw.count / (stats?.topKeywords[0]?.count || 1)) * 100} 
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Operator Performance */}
          <Card>
            <CardHeader>
              <CardTitle>Performance Operatori</CardTitle>
              <CardDescription>Metriche individuali</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[250px]">
                {(stats?.operatorStats || []).length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>Nessun operatore attivo nel periodo</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {stats?.operatorStats.map((op) => (
                      <div 
                        key={op.operator_id} 
                        className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                      >
                        <Avatar>
                          <AvatarFallback>
                            {op.operator_name?.split(' ').map(n => n[0]).join('') || '?'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">
                            {op.operator_name || 'Operatore'}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {op.conversations_handled} chat
                            </span>
                            {op.ratings_count > 0 && (
                              <span className="flex items-center gap-1">
                                <Star className="h-3 w-3 text-yellow-500" />
                                {op.avg_rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                        <Badge variant={op.avg_rating >= 4 ? 'default' : 'secondary'}>
                          {op.ratings_count > 0 
                            ? `${op.avg_rating.toFixed(1)} ⭐` 
                            : 'N/D'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}
