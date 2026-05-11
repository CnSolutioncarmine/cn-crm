import { LayoutGrid, Save, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddWidgetDialog } from "./AddWidgetDialog";
import { WidgetConfig } from "@/hooks/useDashboardLayout";

interface DashboardToolbarProps {
  isEditing: boolean;
  onToggleEdit: () => void;
  onSave: () => void;
  onReset: () => void;
  onAddWidget: (widgetId: string) => void;
  hiddenWidgets: string[];
  isSaving?: boolean;
  widgets: WidgetConfig[];
}

export function DashboardToolbar({
  isEditing,
  onToggleEdit,
  onSave,
  onReset,
  onAddWidget,
  hiddenWidgets,
  isSaving,
  widgets,
}: DashboardToolbarProps) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold">Dashboard</h1>
        {isEditing && (
          <p className="text-sm text-muted-foreground">
            Trascina i widget per riordinarli
          </p>
        )}
      </div>
      <div className="flex gap-2">
        {isEditing ? (
          <>
            <AddWidgetDialog
              hiddenWidgets={hiddenWidgets}
              onAdd={onAddWidget}
            />
            <Button variant="outline" size="sm" onClick={onReset}>
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
            <Button variant="outline" size="sm" onClick={onToggleEdit}>
              <X className="w-4 h-4 mr-2" />
              Annulla
            </Button>
            <Button size="sm" onClick={onSave} disabled={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? "Salvataggio..." : "Salva"}
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" onClick={onToggleEdit}>
            <LayoutGrid className="w-4 h-4 mr-2" />
            Personalizza
          </Button>
        )}
      </div>
    </div>
  );
}
