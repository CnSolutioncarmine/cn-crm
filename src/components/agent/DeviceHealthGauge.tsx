import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Loader2 } from "lucide-react";

interface HealthFactor {
  name: string;
  weight: number;
  score: number;
  detail: string;
}

interface HealthData {
  score: number;
  status: "excellent" | "good" | "warning" | "critical";
  factors: HealthFactor[];
}

const STATUS_COLOR: Record<HealthData["status"], string> = {
  excellent: "hsl(var(--success, 142 71% 45%))",
  good: "hsl(142 71% 45%)",
  warning: "hsl(38 92% 50%)",
  critical: "hsl(var(--destructive))",
};

const STATUS_LABEL: Record<HealthData["status"], string> = {
  excellent: "Ottimo",
  good: "Buono",
  warning: "Attenzione",
  critical: "Critico",
};

export function DeviceHealthGauge({ mpsDeviceId }: { mpsDeviceId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["device-health-score", mpsDeviceId],
    queryFn: async (): Promise<HealthData | null> => {
      const { data, error } = await supabase.functions.invoke("mps-health-score", {
        body: { mps_device_id: mpsDeviceId },
      });
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-[88px] h-[88px] rounded-full border-2 border-muted">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (data.score / 100) * circumference;
  const color = STATUS_COLOR[data.status];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="relative w-[88px] h-[88px] cursor-help">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke="hsl(var(--muted))"
                strokeWidth="6"
              />
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold leading-none" style={{ color }}>
                {data.score}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground mt-0.5">
                Health
              </span>
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[280px]">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 border-b pb-1.5">
              <span className="font-semibold text-sm">Health Score</span>
              <span className="text-xs font-medium" style={{ color }}>
                {STATUS_LABEL[data.status]}
              </span>
            </div>
            {data.factors.map((f) => (
              <div key={f.name} className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">
                    {f.name}{" "}
                    <span className="opacity-60">({f.weight}%)</span>
                  </span>
                  <span className="font-mono font-semibold">{Math.round(f.score)}</span>
                </div>
                <div className="text-[10px] text-muted-foreground">{f.detail}</div>
              </div>
            ))}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
