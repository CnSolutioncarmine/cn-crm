import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, MessageSquare, Clock, TrendingUp, TrendingDown, ThumbsUp, ThumbsDown, Filter } from "lucide-react";
import { format, subDays, subMonths } from "date-fns";
import { it } from "date-fns/locale";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";

type Period = "week" | "month" | "quarter";

function useTechnicianFeedback(employeeId?: string) {
  return useQuery({
    queryKey: ["tech_feedback_full", employeeId],
    queryFn: async () => {
      const { data: tickets } = await supabase
        .from("tickets")
        .select("id, subject, client:clients(company_name)")
        .eq("assigned_to", employeeId!);
      if (!tickets || tickets.length === 0) return { feedbacks: [], pending: [], avg: 0 };

      const ticketIds = tickets.map(t => t.id);
      const ticketMap = Object.fromEntries(tickets.map(t => [t.id, t]));

      const { data: feedbacks } = await supabase
        .from("ticket_feedback")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("submitted_at", { ascending: false })
        .limit(50);

      const feedbackTicketIds = new Set((feedbacks ?? []).map(f => f.ticket_id));

      const sevenDaysAgo = subDays(new Date(), 7).toISOString();
      const { data: recentTickets } = await supabase
        .from("tickets")
        .select("id, subject, client:clients(company_name), resolved_at")
        .eq("assigned_to", employeeId!)
        .in("status", ["chiuso", "risolto"])
        .gte("resolved_at", sevenDaysAgo);

      const pending = (recentTickets ?? []).filter(t => !feedbackTicketIds.has(t.id));

      const validRatings = (feedbacks ?? []).filter(f => f.overall_rating != null);
      const avg = validRatings.length > 0
        ? validRatings.reduce((s, f) => s + (f.overall_rating ?? 0), 0) / validRatings.length
        : 0;

      return {
        feedbacks: (feedbacks ?? []).map(f => ({ ...f, ticket: ticketMap[f.ticket_id] })),
        pending,
        avg,
      };
    },
    enabled: !!employeeId,
  });
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} className={`h-4 w-4 ${i <= Math.round(rating) ? "text-yellow-500 fill-yellow-500" : "text-muted-foreground"}`} />
      ))}
    </div>
  );
}

export function TecnicoFeedbackRequest() {
  const { data: employee } = useCurrentEmployee();
  const { data, isLoading } = useTechnicianFeedback(employee?.id);
  const [period, setPeriod] = useState<Period>("month");

  const filteredFeedbacks = useMemo(() => {
    if (!data?.feedbacks) return [];
    const cutoff = period === "week" ? subDays(new Date(), 7) : period === "month" ? subMonths(new Date(), 1) : subMonths(new Date(), 3);
    return data.feedbacks.filter((f: any) => new Date(f.submitted_at) >= cutoff);
  }, [data?.feedbacks, period]);

  const positiveCount = filteredFeedbacks.filter((f: any) => (f.overall_rating ?? 0) >= 4).length;
  const negativeCount = filteredFeedbacks.filter((f: any) => (f.overall_rating ?? 0) <= 2).length;

  const best = useMemo(() => filteredFeedbacks.reduce((b: any, f: any) => (!b || (f.overall_rating ?? 0) > (b.overall_rating ?? 0)) ? f : b, null), [filteredFeedbacks]);
  const worst = useMemo(() => filteredFeedbacks.reduce((w: any, f: any) => (!w || (f.overall_rating ?? 0) < (w.overall_rating ?? 0)) ? f : w, null), [filteredFeedbacks]);

  // Chart data from last 10 feedbacks
  const chartData = useMemo(() => {
    return filteredFeedbacks.slice(0, 10).reverse().map((f: any, i: number) => ({
      name: format(new Date(f.submitted_at), "dd/MM"),
      rating: f.overall_rating ?? 0,
    }));
  }, [filteredFeedbacks]);

  if (isLoading) return <div className="p-4 space-y-4"><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  if (!data) return null;

  return (
    <div className="p-4 space-y-4">
      {/* Average + counters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm text-muted-foreground">Rating medio</p>
              <p className="text-3xl font-bold">{data.avg > 0 ? data.avg.toFixed(1) : "N/D"}</p>
            </div>
            <Stars rating={data.avg} />
          </div>
          <div className="flex gap-3">
            <div className="flex items-center gap-1 text-sm text-green-600"><ThumbsUp className="h-4 w-4" /> {positiveCount}</div>
            <div className="flex items-center gap-1 text-sm text-red-500"><ThumbsDown className="h-4 w-4" /> {negativeCount}</div>
          </div>
        </CardContent>
      </Card>

      {/* Period filter */}
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        {(["week", "month", "quarter"] as Period[]).map(p => (
          <Button key={p} size="sm" variant={period === p ? "default" : "outline"} className="h-7 text-xs" onClick={() => setPeriod(p)}>
            {p === "week" ? "Settimana" : p === "month" ? "Mese" : "Trimestre"}
          </Button>
        ))}
      </div>

      {/* Rating trend chart */}
      {chartData.length > 1 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-1"><TrendingUp className="h-4 w-4" /> Trend Rating</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={120}>
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 5]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="rating" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Best & Worst */}
      {best && worst && best.id !== worst.id && (
        <div className="grid grid-cols-2 gap-2">
          <Card className="border-green-200 dark:border-green-900">
            <CardContent className="py-3 px-3">
              <p className="text-[10px] text-green-600 font-semibold mb-1">⭐ MIGLIORE</p>
              <p className="text-xs font-medium truncate">{best.ticket?.subject || "Ticket"}</p>
              <Stars rating={best.overall_rating ?? 0} />
            </CardContent>
          </Card>
          <Card className="border-red-200 dark:border-red-900">
            <CardContent className="py-3 px-3">
              <p className="text-[10px] text-red-500 font-semibold mb-1">⚠ PEGGIORE</p>
              <p className="text-xs font-medium truncate">{worst.ticket?.subject || "Ticket"}</p>
              <Stars rating={worst.overall_rating ?? 0} />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Pending feedback */}
      {data.pending.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">IN ATTESA DI FEEDBACK</h3>
          {data.pending.map((t: any) => (
            <Card key={t.id} className="mb-2">
              <CardContent className="py-3 px-4 flex items-center justify-between">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{t.subject}</p>
                  <p className="text-xs text-muted-foreground">{(t.client as any)?.company_name}</p>
                </div>
                <Badge variant="secondary" className="flex items-center gap-1 shrink-0">
                  <Clock className="h-3 w-3" /> In Attesa
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Received feedbacks */}
      {filteredFeedbacks.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">VALUTAZIONI RICEVUTE</h3>
          {filteredFeedbacks.map((f: any) => (
            <Card key={f.id} className="mb-2">
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium truncate flex-1">{f.ticket?.subject ?? "Ticket"}</p>
                  <Stars rating={f.overall_rating ?? 0} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {(f.ticket?.client as any)?.company_name} · {format(new Date(f.submitted_at), "dd MMM yyyy", { locale: it })}
                </p>
                {f.feedback_text && (
                  <div className="mt-2 flex items-start gap-2 bg-muted rounded-md p-2">
                    <MessageSquare className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground" />
                    <p className="text-xs">{f.feedback_text}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {data.feedbacks.length === 0 && data.pending.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Star className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>Nessun feedback disponibile</p>
        </div>
      )}
    </div>
  );
}
