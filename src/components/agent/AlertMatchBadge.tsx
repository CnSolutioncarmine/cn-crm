import { Badge } from "@/components/ui/badge";
import { Bell, AlertTriangle } from "lucide-react";

export function AlertMatchBadge({
  fromAlert,
  isAnomaly,
  reasonLabel,
}: {
  fromAlert?: boolean;
  isAnomaly?: boolean;
  reasonLabel?: string | null;
}) {
  if (fromAlert) {
    return (
      <Badge className="bg-success/15 text-success hover:bg-success/20 border border-success/30 gap-1">
        <Bell className="h-3 w-3" />
        Da alert
      </Badge>
    );
  }
  if (isAnomaly) {
    return (
      <Badge className="bg-warning/15 text-warning hover:bg-warning/20 border border-warning/30 gap-1">
        <AlertTriangle className="h-3 w-3" />
        Anomalia{reasonLabel ? `: ${reasonLabel}` : ""}
      </Badge>
    );
  }
  return null;
}
