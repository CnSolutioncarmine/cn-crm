import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Loader2, MessageSquareHeart, ThumbsUp, ThumbsDown } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface DeviceCustomerFeedbackProps {
  machineId: string | null;
}

function StarRating({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i < rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`}
        />
      ))}
    </div>
  );
}

export function DeviceCustomerFeedback({ machineId }: DeviceCustomerFeedbackProps) {
  const { data: feedbacks = [], isLoading } = useQuery({
    queryKey: ["device-customer-feedback", machineId],
    queryFn: async () => {
      if (!machineId) return [];
      // Get tickets for this machine
      const { data: tickets } = await supabase
        .from("tickets")
        .select("id, ticket_number, closed_at")
        .eq("machine_id", machineId)
        .order("closed_at", { ascending: false })
        .limit(20);

      if (!tickets || tickets.length === 0) return [];

      const ticketIds = tickets.map((t) => t.id);
      const { data: feedback } = await supabase
        .from("ticket_feedback")
        .select("*")
        .in("ticket_id", ticketIds)
        .order("submitted_at", { ascending: false });

      return (feedback || []).map((f) => ({
        ...f,
        ticket: tickets.find((t) => t.id === f.ticket_id),
      }));
    },
    enabled: !!machineId,
  });

  const avgRating =
    feedbacks.length > 0
      ? feedbacks.reduce((s, f) => s + (f.overall_rating || 0), 0) / feedbacks.length
      : 0;

  // NPS-like calculation (promoters 5★, detractors 1-2★)
  const promoters = feedbacks.filter((f) => (f.overall_rating || 0) >= 5).length;
  const detractors = feedbacks.filter((f) => (f.overall_rating || 0) <= 2).length;
  const nps = feedbacks.length > 0 ? Math.round(((promoters - detractors) / feedbacks.length) * 100) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-5 w-5 text-pink-600" />
            Soddisfazione cliente
          </div>
          {feedbacks.length > 0 && (
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-1">
                <StarRating rating={Math.round(avgRating)} />
                <span className="font-mono font-bold">{avgRating.toFixed(1)}</span>
              </div>
              {nps != null && (
                <Badge variant={nps >= 50 ? "default" : nps >= 0 ? "secondary" : "destructive"}>
                  NPS {nps > 0 ? "+" : ""}{nps}
                </Badge>
              )}
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquareHeart className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Nessun feedback ricevuto</p>
            <p className="text-xs mt-1">I clienti non hanno ancora valutato gli interventi su questa macchina</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {feedbacks.slice(0, 10).map((f) => (
              <div key={f.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-muted-foreground">
                      {f.ticket?.ticket_number || "Ticket"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {f.submitted_at ? format(new Date(f.submitted_at), "dd MMM yyyy", { locale: it }) : "—"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StarRating rating={f.overall_rating || 0} />
                    {f.would_recommend === true && (
                      <ThumbsUp className="h-3.5 w-3.5 text-green-600" />
                    )}
                    {f.would_recommend === false && (
                      <ThumbsDown className="h-3.5 w-3.5 text-destructive" />
                    )}
                  </div>
                </div>

                {/* Sub-ratings */}
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  {f.response_time_rating != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tempi:</span>
                      <StarRating rating={f.response_time_rating} />
                    </div>
                  )}
                  {f.technician_rating != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Tecnico:</span>
                      <StarRating rating={f.technician_rating} />
                    </div>
                  )}
                  {f.resolution_quality_rating != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Risoluzione:</span>
                      <StarRating rating={f.resolution_quality_rating} />
                    </div>
                  )}
                  {f.communication_rating != null && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Comunicazione:</span>
                      <StarRating rating={f.communication_rating} />
                    </div>
                  )}
                </div>

                {f.feedback_text && (
                  <p className="text-xs italic bg-muted/40 rounded p-2">"{f.feedback_text}"</p>
                )}
                {f.improvement_suggestions && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    💡 {f.improvement_suggestions}
                  </p>
                )}
                {f.issue_resolved_first_contact === false && (
                  <Badge variant="outline" className="text-[10px]">⚠️ Non risolto al primo contatto</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
