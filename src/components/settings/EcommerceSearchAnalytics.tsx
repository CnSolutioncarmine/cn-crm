import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, TrendingUp, Calendar, Hash } from "lucide-react";
import {
  usePopularSearches,
  useSearchAnalyticsStats,
  useSearchQueriesHistory,
} from "@/hooks/useSearchAnalytics";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import { useMemo } from "react";
import { format, subDays, startOfDay } from "date-fns";
import { it } from "date-fns/locale";

interface EcommerceSearchAnalyticsProps {
  companyId?: string;
}

export function EcommerceSearchAnalytics({
  companyId,
}: EcommerceSearchAnalyticsProps) {
  const { data: popularSearches, isLoading: isLoadingPopular } =
    usePopularSearches(companyId, 15);
  const { data: stats, isLoading: isLoadingStats } =
    useSearchAnalyticsStats(companyId);
  const { data: history, isLoading: isLoadingHistory } =
    useSearchQueriesHistory(companyId, 30);

  // Process history data for chart
  const chartData = useMemo(() => {
    if (!history) return [];

    const last14Days = Array.from({ length: 14 }, (_, i) => {
      const date = startOfDay(subDays(new Date(), 13 - i));
      return {
        date,
        dateStr: format(date, "dd/MM", { locale: it }),
        count: 0,
      };
    });

    history.forEach((query) => {
      const queryDate = startOfDay(new Date(query.created_at));
      const dayData = last14Days.find(
        (d) => d.date.getTime() === queryDate.getTime()
      );
      if (dayData) {
        dayData.count++;
      }
    });

    return last14Days.map(({ dateStr, count }) => ({ date: dateStr, count }));
  }, [history]);

  // Process popular searches for bar chart
  const barChartData = useMemo(() => {
    if (!popularSearches) return [];
    return popularSearches.slice(0, 10).map((s) => ({
      query: s.query.length > 15 ? s.query.substring(0, 15) + "..." : s.query,
      fullQuery: s.query,
      count: Number(s.search_count),
    }));
  }, [popularSearches]);

  if (isLoadingStats || isLoadingPopular || isLoadingHistory) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Search className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.todayCount || 0}</p>
                <p className="text-xs text-muted-foreground">Oggi</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.weekCount || 0}</p>
                <p className="text-xs text-muted-foreground">Ultimi 7 giorni</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.monthCount || 0}</p>
                <p className="text-xs text-muted-foreground">Ultimi 30 giorni</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Hash className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats?.uniqueQueries || 0}</p>
                <p className="text-xs text-muted-foreground">Ricerche uniche</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Trend Ricerche (14 giorni)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--primary))" }}
                    name="Ricerche"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Popular Searches Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ricerche Più Popolari</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis
                    dataKey="query"
                    type="category"
                    tick={{ fontSize: 11 }}
                    width={100}
                  />
                  <Tooltip
                    formatter={(value, name, props) => [
                      value,
                      props.payload.fullQuery,
                    ]}
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="hsl(var(--primary))"
                    radius={[0, 4, 4, 0]}
                    name="Ricerche"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Popular Searches List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tutte le Ricerche Popolari</CardTitle>
        </CardHeader>
        <CardContent>
          {popularSearches && popularSearches.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {popularSearches.map((search, index) => (
                <Badge
                  key={search.query}
                  variant={index < 3 ? "default" : "secondary"}
                  className="text-sm py-1.5 px-3"
                >
                  {search.query}
                  <span className="ml-2 opacity-70">({search.search_count})</span>
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              Nessuna ricerca registrata negli ultimi 30 giorni
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
