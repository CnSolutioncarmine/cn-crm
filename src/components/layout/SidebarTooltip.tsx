import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface SidebarTooltipProps {
  children: React.ReactNode;
  label: string;
  showTooltip: boolean;
  side?: "right" | "left" | "top" | "bottom";
  badge?: number;
}

export function SidebarTooltip({ 
  children, 
  label, 
  showTooltip, 
  side = "right",
  badge 
}: SidebarTooltipProps) {
  if (!showTooltip) {
    return <>{children}</>;
  }

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>
        {children}
      </TooltipTrigger>
      <TooltipContent 
        side={side} 
        className={cn(
          "bg-sidebar text-sidebar-foreground border-sidebar-border",
          "flex items-center gap-2"
        )}
      >
        <span>{label}</span>
        {badge !== undefined && badge > 0 && (
          <span className="bg-destructive text-destructive-foreground text-xs font-semibold px-1.5 py-0.5 rounded-full">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
