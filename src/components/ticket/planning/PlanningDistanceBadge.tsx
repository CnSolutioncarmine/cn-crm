import { Navigation } from "lucide-react";
import type { DistanceBadgeData } from "@/hooks/usePlanningDistances";

interface PlanningDistanceBadgeProps {
  data: DistanceBadgeData;
}

export function PlanningDistanceBadge({ data }: PlanningDistanceBadgeProps) {
  return (
    <div className="flex items-center justify-center gap-1 text-[8px] text-muted-foreground py-0.5">
      <Navigation className="h-2.5 w-2.5" />
      <span>{data.distanceKm} km</span>
      <span>·</span>
      <span>{data.durationMin} min</span>
    </div>
  );
}
