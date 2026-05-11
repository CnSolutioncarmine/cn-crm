import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface StatCardProps {
  title: string;
  value: string;
  change?: {
    value: string;
    trend: "up" | "down";
  };
  icon: ReactNode;
  variant?: "default" | "primary" | "accent";
  loading?: boolean;
}

export function StatCard({ title, value, change, icon, variant = "default", loading }: StatCardProps) {
  if (loading) {
    return (
      <div className={cn(
        "relative overflow-hidden rounded-xl p-6 animate-fade-in",
        variant === "default" && "bg-card shadow-card",
        variant === "primary" && "bg-gradient-primary text-primary-foreground",
        variant === "accent" && "bg-gradient-accent text-secondary-foreground"
      )}>
        <div className="relative">
          <div className="flex items-center justify-between mb-4">
            <Skeleton className="w-10 h-10 rounded-lg" />
            <Skeleton className="w-16 h-5" />
          </div>
          <Skeleton className="w-20 h-4 mb-2" />
          <Skeleton className="w-24 h-8" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "relative overflow-hidden rounded-xl p-6 transition-all duration-300 hover:shadow-lg animate-fade-in",
      variant === "default" && "bg-card shadow-card",
      variant === "primary" && "bg-gradient-primary text-primary-foreground",
      variant === "accent" && "bg-gradient-accent text-secondary-foreground"
    )}>
      {/* Background decoration */}
      <div className={cn(
        "absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-10",
        variant === "default" && "bg-primary",
        variant === "primary" && "bg-primary-foreground",
        variant === "accent" && "bg-secondary-foreground"
      )} />
      
      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className={cn(
            "p-2.5 rounded-lg",
            variant === "default" && "bg-muted",
            variant === "primary" && "bg-primary-foreground/20",
            variant === "accent" && "bg-secondary-foreground/20"
          )}>
            {icon}
          </div>
          
          {change && (
            <div className={cn(
              "flex items-center gap-1 text-sm font-medium",
              change.trend === "up" && variant === "default" && "text-success",
              change.trend === "down" && variant === "default" && "text-destructive",
              variant !== "default" && "opacity-80"
            )}>
              {change.trend === "up" ? (
                <ArrowUpRight className="w-4 h-4" />
              ) : (
                <ArrowDownRight className="w-4 h-4" />
              )}
              {change.value}
            </div>
          )}
        </div>
        
        <p className={cn(
          "text-sm font-medium mb-1",
          variant === "default" && "text-muted-foreground"
        )}>
          {title}
        </p>
        <p className="text-3xl font-heading font-bold">{value}</p>
      </div>
    </div>
  );
}
