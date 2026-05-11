import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useActivitiesByLog, useCloseActivity, LogTicket } from "@/hooks/useLogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Clock, User, Wrench, Loader2, Plus, MapPin, Monitor, Building2, Download, XCircle, ExternalLink, FileText } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import { downloadBlankRapportino } from "@/lib/blankRapportinoGenerator";
import { toast } from "sonner";
import { CloseActivityDialog, CloseAction } from "./CloseActivityDialog";

interface ExpandedActivitiesRowProps {
  logId: string;
  onAddActivity?: () => void;
  onActivityClick?: (activity: any) => void;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  aperto: { label: 'Aperto', color: 'text-yellow-700', bgColor: 'bg-yellow-100' },
  assegnato: { label: 'Assegnato', color: 'text-blue-700', bgColor: 'bg-blue-100' },
  in_lavorazione: { label: 'In Lavorazione', color: 'text-purple-700', bgColor: 'bg-purple-100' },
  in_attesa_ricambi: { label: 'Attesa Ricambi', color: 'text-orange-700', bgColor: 'bg-orange-100' },
  risolto: { label: 'Risolto', color: 'text-green-700', bgColor: 'bg-green-100' },
  chiuso: { label: 'Chiuso', color: 'text-slate-700', bgColor: 'bg-slate-100' },
};

const priorityConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  fermo_macchina: { label: 'FM', color: 'text-red-700', bgColor: 'bg-red-100' },
  alta: { label: 'Alta', color: 'text-orange-700', bgColor: 'bg-orange-100' },
  normale: { label: 'Normale', color: 'text-blue-700', bgColor: 'bg-blue-100' },
  bassa: { label: 'Bassa', color: 'text-slate-700', bgColor: 'bg-slate-100' },
};

export function ExpandedActivitiesRow({ logId, onAddActivity, onActivityClick }: ExpandedActivitiesRowProps) {
  const { data: activities = [], isLoading } = useActivitiesByLog(logId);
  const navigate = useNavigate();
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

  if (isLoading) {
    return (
      <div className="py-4 px-6 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Caricamento attività...
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-6 space-y-3">
        <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
          <Wrench className="h-6 w-6 text-primary" />
        </div>
        <div>
          <p className="font-medium text-sm">Nessuna attività</p>
          <p className="text-xs text-muted-foreground mt-1">Crea la prima attività per questo LOG</p>
        </div>
        {onAddActivity && (
          <Button size="sm" onClick={onAddActivity} className="gap-2">
            <Plus className="h-4 w-4" />
            Crea Attività
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="py-3 px-6 space-y-2">
        <div className="text-xs font-medium text-muted-foreground uppercase mb-2">
          Attività ({activities.length})
        </div>
        {activities.map((activity) => {
          const status = statusConfig[activity.status] || statusConfig.aperto;
          const priority = priorityConfig[activity.priority] || priorityConfig.normale;
          const isCompleted = activity.status === 'chiuso' || activity.status === 'risolto';
          const canClose = !isCompleted;
          
          return (
            <div 
              key={activity.id}
              className={cn(
                "rounded-md border bg-background",
                isCompleted && "opacity-60",
                onActivityClick && "cursor-pointer hover:bg-muted/50 transition-colors"
              )}
              onClick={() => onActivityClick?.(activity)}
            >
              <div className="flex items-center gap-3 p-2 flex-wrap">
              <span className="font-mono text-xs font-semibold text-muted-foreground min-w-[80px]">
                {activity.ticket_number}
              </span>
              <Badge className={cn("text-xs", priority.bgColor, priority.color)} variant="outline">
                {priority.label}
              </Badge>
              <span className="flex-1 text-sm truncate">{activity.subject}</span>
              {(activity as any).intervention_type && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  {(activity as any).intervention_type === 'on_site' ? <MapPin className="h-3 w-3" /> : 
                   (activity as any).intervention_type === 'remote' ? <Monitor className="h-3 w-3" /> : 
                   <Building2 className="h-3 w-3" />}
                  {(activity as any).intervention_type === 'on_site' ? 'On-site' : 
                   (activity as any).intervention_type === 'remote' ? 'Remoto' : 'Lab'}
                </span>
              )}
              {(activity as any).labor_hours > 0 && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {(activity as any).labor_hours}h
                </span>
              )}
              <Badge className={cn("text-xs", status.bgColor, status.color)}>
                {status.label}
              </Badge>
              {activity.assignee && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {activity.assignee.first_name}
                </span>
              )}
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true, locale: it })}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {canClose && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={(e) => handleCloseClick(e, activity)}
                    title="Chiudi attività"
                  >
                    <XCircle className="h-3 w-3 mr-1" />
                    Chiudi
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs text-primary hover:text-primary"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/ticket/${activity.id}`);
                  }}
                  title="Elabora Attività"
                >
                  <ExternalLink className="h-3 w-3 mr-1" />
                  Elabora
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  onClick={async (e) => {
                    e.stopPropagation();
                    try {
                      await downloadBlankRapportino(activity.id);
                      toast.success('PDF attività scaricato');
                    } catch {
                      toast.error('Errore nel download');
                    }
                  }}
                  title="Scarica PDF Attività"
                >
                  <Download className="h-3 w-3" />
                </Button>
              </div>
              </div>
              {(activity as any).intervention_notes && (
                <div className="px-2 pb-2">
                  <div className="bg-muted/40 border rounded-md p-2">
                    <div className="flex items-center gap-1.5 mb-1">
                      <FileText className="h-3 w-3 text-muted-foreground" />
                      <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Note intervento</span>
                    </div>
                    <p className="text-xs whitespace-pre-wrap line-clamp-3 leading-relaxed">
                      {(activity as any).intervention_notes}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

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
