import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Clock, 
  User, 
  CheckCircle, 
  AlertTriangle,
  Wrench,
  ChevronRight,
  Plus,
  XCircle
} from "lucide-react";
import { LogTicket, useCloseActivity } from "@/hooks/useLogs";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { CloseActivityDialog, CloseAction } from "./CloseActivityDialog";

interface ActivityListProps {
  activities: LogTicket[];
  onActivityClick?: (activity: LogTicket) => void;
  onAddActivity?: () => void;
  showAddButton?: boolean;
  showCloseButton?: boolean;
}

const priorityConfig = {
  fermo_macchina: { label: 'Fermo Macchina', color: 'bg-red-600 text-white' },
  alta: { label: 'Alta', color: 'bg-orange-500 text-white' },
  normale: { label: 'Normale', color: 'bg-blue-500 text-white' },
  bassa: { label: 'Bassa', color: 'bg-green-500 text-white' },
};

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  aperto: { label: 'Aperto', color: 'bg-yellow-500', icon: AlertTriangle },
  assegnato: { label: 'Assegnato', color: 'bg-blue-500', icon: User },
  in_lavorazione: { label: 'In Lavorazione', color: 'bg-purple-500', icon: Wrench },
  in_attesa_ricambi: { label: 'Attesa Ricambi', color: 'bg-orange-500', icon: Clock },
  risolto: { label: 'Risolto', color: 'bg-green-500', icon: CheckCircle },
  chiuso: { label: 'Chiuso', color: 'bg-gray-500', icon: CheckCircle },
};

export function ActivityList({ 
  activities, 
  onActivityClick, 
  onAddActivity,
  showAddButton = true,
  showCloseButton = true
}: ActivityListProps) {
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<LogTicket | null>(null);
  const closeActivity = useCloseActivity();

  const handleCloseClick = (e: React.MouseEvent, activity: LogTicket) => {
    e.stopPropagation();
    setSelectedActivity(activity);
    setCloseDialogOpen(true);
  };

  const handleClose = async (action: CloseAction, notes?: string, nextActivitySubject?: string) => {
    if (!selectedActivity) return;
    
    await closeActivity.mutateAsync({
      activity: selectedActivity,
      action,
      notes,
      nextActivitySubject,
    });
  };

  if (activities.length === 0 && !showAddButton) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Wrench className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p>Nessuna attività per questo LOG</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {/* Add activity button */}
        {showAddButton && onAddActivity && (
          <Button 
            variant="outline" 
            className="w-full border-dashed"
            onClick={onAddActivity}
          >
            <Plus className="h-4 w-4 mr-2" />
            Nuova Attività
          </Button>
        )}

        {/* Activity list */}
        {activities.map((activity) => {
          const priority = priorityConfig[activity.priority as keyof typeof priorityConfig] || priorityConfig.normale;
          const status = statusConfig[activity.status] || statusConfig.aperto;
          const StatusIcon = status.icon;
          const isCompleted = activity.status === 'chiuso' || activity.status === 'risolto';
          const canClose = !isCompleted && showCloseButton;

          return (
            <Card
              key={activity.id}
              className={cn(
                "p-3 cursor-pointer hover:bg-muted/50 transition-colors",
                isCompleted && "opacity-75"
              )}
              onClick={() => onActivityClick?.(activity)}
            >
              <div className="flex items-start gap-3">
                {/* Status indicator */}
                <div className={cn(
                  "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
                  status.color,
                  "text-white"
                )}>
                  <StatusIcon className="h-4 w-4" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-muted-foreground">
                      {activity.ticket_number}
                    </span>
                    <Badge className={cn("text-xs", priority.color)} variant="secondary">
                      {priority.label}
                    </Badge>
                    {isCompleted && (
                      <Badge variant="outline" className="text-xs">
                        {status.label}
                      </Badge>
                    )}
                  </div>
                  
                  <h4 className="font-medium text-sm line-clamp-1">
                    {activity.subject}
                  </h4>

                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    {activity.assignee && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {activity.assignee.first_name} {activity.assignee.last_name}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {isCompleted && activity.closed_at
                        ? format(new Date(activity.closed_at), "d MMM HH:mm", { locale: it })
                        : formatDistanceToNow(new Date(activity.created_at), { addSuffix: true, locale: it })
                      }
                    </span>
                  </div>
                </div>

                {/* Close button or chevron */}
                {canClose ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex-shrink-0 text-muted-foreground hover:text-foreground"
                    onClick={(e) => handleCloseClick(e, activity)}
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Chiudi
                  </Button>
                ) : (
                  <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                )}
              </div>
            </Card>
          );
        })}

        {/* Empty state with add button */}
        {activities.length === 0 && showAddButton && (
          <div className="text-center py-8 space-y-3">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Wrench className="h-7 w-7 text-primary" />
            </div>
            <div>
              <p className="font-medium text-sm">Nessuna attività</p>
              <p className="text-xs text-muted-foreground mt-1">Crea la prima attività per questo LOG</p>
            </div>
            {onAddActivity && (
              <Button onClick={onAddActivity} className="gap-2">
                <Plus className="h-4 w-4" />
                Crea Attività
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Close Activity Dialog */}
      <CloseActivityDialog
        open={closeDialogOpen}
        onOpenChange={setCloseDialogOpen}
        activity={selectedActivity}
        onClose={handleClose}
        isPending={closeActivity.isPending}
      />
    </>
  );
}
