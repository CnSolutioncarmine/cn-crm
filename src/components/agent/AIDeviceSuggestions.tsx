import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Package, Ticket, Phone, Search, CalendarClock, Loader2, AlertCircle, TrendingUp, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface Suggestion {
  title: string;
  description: string;
  severity: "info" | "warning" | "critical" | "opportunity";
  action_type: "order" | "ticket" | "contact_client" | "investigate" | "schedule" | "none";
  action_label: string;
}

const SEVERITY_STYLE: Record<Suggestion["severity"], { border: string; bg: string; icon: any; iconClass: string }> = {
  critical: { border: "border-destructive/40", bg: "bg-destructive/5", icon: AlertCircle, iconClass: "text-destructive" },
  warning: { border: "border-amber-500/40", bg: "bg-amber-500/5", icon: AlertTriangle, iconClass: "text-amber-600 dark:text-amber-400" },
  opportunity: { border: "border-emerald-500/40", bg: "bg-emerald-500/5", icon: TrendingUp, iconClass: "text-emerald-600 dark:text-emerald-400" },
  info: { border: "border-border", bg: "bg-muted/30", icon: Info, iconClass: "text-muted-foreground" },
};

const ACTION_ICON: Record<Suggestion["action_type"], any> = {
  order: Package,
  ticket: Ticket,
  contact_client: Phone,
  investigate: Search,
  schedule: CalendarClock,
  none: Info,
};

interface Props {
  mpsDeviceId: string;
  onActionClick?: (suggestion: Suggestion) => void;
}

export function AIDeviceSuggestions({ mpsDeviceId, onActionClick }: Props) {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["ai-device-suggestions", mpsDeviceId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("mps-ai-suggestions", {
        body: { mps_device_id: mpsDeviceId },
      });
      if (error) throw error;
      return data as { suggestions: Suggestion[] };
    },
    staleTime: 10 * 60 * 1000,
  });

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Cosa farà l'AI per me
          </CardTitle>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-7 px-2 text-xs"
          >
            {isFetching ? <Loader2 className="h-3 w-3 animate-spin" /> : "Aggiorna"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
            <Loader2 className="h-4 w-4 animate-spin" />
            Analisi in corso...
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive py-2">
            Impossibile generare suggerimenti.
          </p>
        )}
        {data?.suggestions?.length === 0 && (
          <p className="text-sm text-muted-foreground py-2">
            Nessun suggerimento attivo. Tutto sotto controllo!
          </p>
        )}
        {data?.suggestions?.map((s, i) => {
          const style = SEVERITY_STYLE[s.severity];
          const SevIcon = style.icon;
          const ActionIcon = ACTION_ICON[s.action_type];
          return (
            <div
              key={i}
              className={cn("flex gap-3 p-3 rounded-lg border", style.border, style.bg)}
            >
              <SevIcon className={cn("h-5 w-5 flex-shrink-0 mt-0.5", style.iconClass)} />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{s.title}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.description}</div>
                {s.action_type !== "none" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 mt-2 text-xs"
                    onClick={() => onActionClick?.(s)}
                  >
                    <ActionIcon className="h-3 w-3 mr-1.5" />
                    {s.action_label}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
