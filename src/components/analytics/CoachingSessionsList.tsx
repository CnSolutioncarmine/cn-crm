import { useState } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  ChevronDown,
  ChevronRight,
  Calendar,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  MessageSquare,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  useCoachingSessions,
  useCoachingActions,
  useToggleCoachingAction,
  useCreateCoachingAction,
  useDeleteCoachingAction,
  COACHING_AREAS,
  EVALUATION_APPROACHING,
  EVALUATION_RATING,
  type CoachingSession,
} from "@/hooks/useCoachingSessions";

interface SessionActionsProps {
  session: CoachingSession;
}

function SessionActions({ session }: SessionActionsProps) {
  const { data: actions, isLoading } = useCoachingActions(session.id);
  const toggleAction = useToggleCoachingAction();
  const createAction = useCreateCoachingAction();
  const deleteAction = useDeleteCoachingAction();
  const [newActionArea, setNewActionArea] = useState<string | null>(null);
  const [newActionText, setNewActionText] = useState("");

  if (isLoading) {
    return <Skeleton className="h-20 w-full" />;
  }

  const actionsByArea = COACHING_AREAS.map((area) => ({
    ...area,
    actions: actions?.filter((a) => a.area === area.value) || [],
  }));

  const handleAddAction = async (area: string) => {
    if (!newActionText.trim()) return;
    
    await createAction.mutateAsync({
      session_id: session.id,
      area: area as "organizzazione" | "gestione_controllo" | "vendite_scalare",
      description: newActionText,
      completed: false,
      completed_at: null,
    });
    
    setNewActionText("");
    setNewActionArea(null);
  };

  return (
    <div className="space-y-4">
      {/* Successes */}
      {session.successes && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-lg">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300 mb-1">
            <MessageSquare className="w-4 h-4" />
            Successi della Settimana
          </div>
          <p className="text-sm text-emerald-600 dark:text-emerald-400">{session.successes}</p>
        </div>
      )}

      {/* Actions by Area */}
      <div className="grid gap-3">
        {actionsByArea.map((area) => (
          <div key={area.value} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={cn("w-3 h-3 rounded-full", area.color)} />
                <span className="text-sm font-medium">{area.label}</span>
                <Badge variant="secondary" className="text-xs">
                  {area.actions.filter((a) => a.completed).length}/{area.actions.length}
                </Badge>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setNewActionArea(newActionArea === area.value ? null : area.value)}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Actions List */}
            <div className="pl-5 space-y-1">
              {area.actions.map((action) => (
                <div
                  key={action.id}
                  className="flex items-center gap-2 group py-1"
                >
                  <Checkbox
                    checked={action.completed || false}
                    onCheckedChange={(checked) =>
                      toggleAction.mutate({
                        id: action.id,
                        completed: !!checked,
                        session_id: session.id,
                      })
                    }
                  />
                  <span
                    className={cn(
                      "text-sm flex-1",
                      action.completed && "line-through text-muted-foreground"
                    )}
                  >
                    {action.description}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100"
                    onClick={() =>
                      deleteAction.mutate({ id: action.id, session_id: session.id })
                    }
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))}

              {/* Add New Action */}
              {newActionArea === area.value && (
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    placeholder="Nuova azione..."
                    value={newActionText}
                    onChange={(e) => setNewActionText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleAddAction(area.value);
                      if (e.key === "Escape") setNewActionArea(null);
                    }}
                    className="h-8 text-sm"
                    autoFocus
                  />
                  <Button
                    size="sm"
                    onClick={() => handleAddAction(area.value)}
                    disabled={!newActionText.trim()}
                  >
                    Aggiungi
                  </Button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Evaluations */}
      {(session.evaluation_approaching || session.evaluation_rating) && (
        <div className="flex gap-4 pt-2 border-t">
          {session.evaluation_approaching && (
            <div className="text-sm">
              <span className="text-muted-foreground">Avvicinamento: </span>
              <span className={cn(
                "font-medium",
                EVALUATION_APPROACHING.find(e => e.value === session.evaluation_approaching)?.color
              )}>
                {EVALUATION_APPROACHING.find(e => e.value === session.evaluation_approaching)?.label}
              </span>
            </div>
          )}
          {session.evaluation_rating && (
            <div className="text-sm">
              <span className="text-muted-foreground">Valutazione: </span>
              <span className={cn(
                "font-medium",
                EVALUATION_RATING.find(e => e.value === session.evaluation_rating)?.color
              )}>
                {EVALUATION_RATING.find(e => e.value === session.evaluation_rating)?.label}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface CoachingSessionsListProps {
  onAddSession?: () => void;
}

export function CoachingSessionsList({ onAddSession }: CoachingSessionsListProps) {
  const { data: sessions, isLoading } = useCoachingSessions();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
        </CardHeader>
        <CardContent className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Sessioni di Coaching
          </CardTitle>
          {onAddSession && (
            <Button size="sm" onClick={onAddSession}>
              <Plus className="w-4 h-4 mr-1" />
              Nuova Sessione
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {sessions?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Nessuna sessione di coaching registrata</p>
            <Button variant="link" onClick={onAddSession}>
              Aggiungi la prima sessione
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {sessions?.map((session) => (
              <Collapsible
                key={session.id}
                open={expandedId === session.id}
                onOpenChange={(open) => setExpandedId(open ? session.id : null)}
              >
                <CollapsibleTrigger asChild>
                  <div
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors",
                      expandedId === session.id
                        ? "bg-muted border-primary"
                        : "hover:bg-muted/50"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      {expandedId === session.id ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                      <div>
                        <p className="font-medium">Sessione n.{session.session_number}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(session.week_start), "d MMM", { locale: it })} -{" "}
                          {format(new Date(session.week_end), "d MMM yyyy", { locale: it })}
                        </p>
                      </div>
                    </div>
                    {session.next_appointment && (
                      <Badge variant="outline" className="text-xs">
                        Prossimo: {format(new Date(session.next_appointment), "d/M HH:mm")}
                      </Badge>
                    )}
                  </div>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="p-4 border-x border-b rounded-b-lg bg-muted/30">
                    <SessionActions session={session} />
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
