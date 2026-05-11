import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { 
  ClipboardList, Plus, Loader2, CheckCircle2 
} from "lucide-react";
import { 
  useTicketChecklist, 
  useToggleChecklistItem, 
  useAddChecklistItem,
  ChecklistItem 
} from "@/hooks/useTicketContext";
import { toast } from "sonner";

interface TicketChecklistProps {
  ticketId: string;
  companyId: string;
  readOnly?: boolean;
}

export function TicketChecklist({ ticketId, companyId, readOnly = false }: TicketChecklistProps) {
  const [newItem, setNewItem] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const { data: items = [], isLoading } = useTicketChecklist(ticketId);
  const toggleItem = useToggleChecklistItem();
  const addItem = useAddChecklistItem();

  const completedCount = items.filter(item => item.is_completed).length;
  const progress = items.length > 0 ? (completedCount / items.length) * 100 : 0;

  const handleToggle = async (item: ChecklistItem) => {
    if (readOnly) return;
    try {
      await toggleItem.mutateAsync({ id: item.id, isCompleted: !item.is_completed });
    } catch (error) {
      toast.error("Errore nell'aggiornamento");
    }
  };

  const handleAddItem = async () => {
    if (!newItem.trim()) return;
    setIsAdding(true);
    try {
      await addItem.mutateAsync({
        ticketId,
        companyId,
        description: newItem.trim()
      });
      setNewItem("");
      toast.success("Elemento aggiunto");
    } catch (error) {
      toast.error("Errore nell'aggiunta");
    } finally {
      setIsAdding(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Checklist Intervento
          </CardTitle>
          {items.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {completedCount}/{items.length} completati
            </span>
          )}
        </div>
        {items.length > 0 && (
          <Progress value={progress} className="h-2 mt-2" />
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-2">
            Nessun elemento nella checklist
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex items-start gap-3 p-2 rounded-lg transition-colors ${
                  item.is_completed 
                    ? 'bg-green-50 dark:bg-green-950/30' 
                    : 'bg-muted/30 hover:bg-muted/50'
                }`}
              >
                <Checkbox
                  checked={item.is_completed}
                  onCheckedChange={() => handleToggle(item)}
                  disabled={readOnly || toggleItem.isPending}
                  className="mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${item.is_completed ? 'line-through text-muted-foreground' : ''}`}>
                    {item.description}
                  </p>
                  {item.is_completed && item.completed_at && (
                    <p className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1 mt-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Completato
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Add new item */}
        {!readOnly && (
          <div className="flex gap-2 pt-2 border-t">
            <Input
              placeholder="Aggiungi elemento..."
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddItem()}
              disabled={isAdding}
            />
            <Button 
              size="icon" 
              onClick={handleAddItem}
              disabled={isAdding || !newItem.trim()}
            >
              {isAdding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
