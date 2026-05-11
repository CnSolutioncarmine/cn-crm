import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useOpportunityActivities, useCompleteActivity, useDeleteActivity } from "@/hooks/useOpportunityActivities";
import { Check, Trash2, Phone, Mail, Users, Monitor, FileText, CheckSquare, Clock } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface ActivityTimelineProps {
  opportunityId: string;
}

const ACTIVITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  chiamata: Phone,
  email: Mail,
  meeting: Users,
  demo: Monitor,
  nota: FileText,
  task: CheckSquare,
};

const ACTIVITY_COLORS: Record<string, string> = {
  chiamata: "bg-blue-500",
  email: "bg-green-500",
  meeting: "bg-purple-500",
  demo: "bg-orange-500",
  nota: "bg-gray-500",
  task: "bg-cyan-500",
};

export function ActivityTimeline({ opportunityId }: ActivityTimelineProps) {
  const { data: activities, isLoading } = useOpportunityActivities(opportunityId);
  const completeActivity = useCompleteActivity();
  const deleteActivity = useDeleteActivity();

  if (isLoading) {
    return <div className="text-center py-4 text-muted-foreground">Caricamento...</div>;
  }

  if (!activities?.length) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Nessuna attività registrata
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activities.map((activity, index) => {
        const Icon = ACTIVITY_ICONS[activity.activity_type] || FileText;
        const isCompleted = activity.is_completed;
        const isScheduled = activity.scheduled_at && !isCompleted;

        return (
          <div key={activity.id} className="relative flex gap-3">
            {/* Timeline Line */}
            {index < activities.length - 1 && (
              <div className="absolute left-4 top-8 w-0.5 h-full bg-border" />
            )}

            {/* Icon */}
            <div
              className={cn(
                "relative z-10 flex items-center justify-center w-8 h-8 rounded-full shrink-0",
                isCompleted ? "bg-muted" : ACTIVITY_COLORS[activity.activity_type]
              )}
            >
              <Icon className={cn("w-4 h-4", isCompleted ? "text-muted-foreground" : "text-white")} />
            </div>

            {/* Content */}
            <div className={cn("flex-1 pb-4", isCompleted && "opacity-60")}>
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className={cn("font-medium text-sm", isCompleted && "line-through")}>
                    {activity.title}
                  </p>
                  {activity.description && (
                    <p className="text-xs text-muted-foreground">{activity.description}</p>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>
                      {format(new Date(activity.created_at), "d MMM yyyy, HH:mm", { locale: it })}
                    </span>
                    {isScheduled && (
                      <Badge variant="outline" className="text-xs gap-1">
                        <Clock className="w-3 h-3" />
                        {format(new Date(activity.scheduled_at!), "d MMM, HH:mm", { locale: it })}
                      </Badge>
                    )}
                    {isCompleted && (
                      <Badge variant="secondary" className="text-xs">
                        Completata
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1">
                  {!isCompleted && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => completeActivity.mutate({ 
                        id: activity.id, 
                        opportunity_id: opportunityId 
                      })}
                    >
                      <Check className="w-3 h-3" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => deleteActivity.mutate({ 
                      id: activity.id, 
                      opportunity_id: opportunityId 
                    })}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
