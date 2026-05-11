import { Plus, TrendingUp, FileText, Users, Zap, Package, CreditCard, Bell, Lightbulb, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { AVAILABLE_WIDGETS } from "@/hooks/useDashboardLayout";
import { useState } from "react";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  TrendingUp,
  FileText,
  Users,
  Zap,
  Package,
  CreditCard,
  Bell,
  Lightbulb,
  Calendar,
};

interface AddWidgetDialogProps {
  hiddenWidgets: string[];
  onAdd: (widgetId: string) => void;
}

export function AddWidgetDialog({ hiddenWidgets, onAdd }: AddWidgetDialogProps) {
  const [open, setOpen] = useState(false);

  const availableToAdd = AVAILABLE_WIDGETS.filter((w) =>
    hiddenWidgets.includes(w.id)
  );

  if (availableToAdd.length === 0) {
    return null;
  }

  const handleAdd = (widgetId: string) => {
    onAdd(widgetId);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Plus className="w-4 h-4 mr-2" />
          Aggiungi Widget
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Aggiungi Widget</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 mt-4">
          {availableToAdd.map((widget) => {
            const IconComponent = iconMap[widget.icon];
            return (
              <Card
                key={widget.id}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => handleAdd(widget.id)}
              >
                <CardContent className="p-4 text-center">
                  {IconComponent && (
                    <IconComponent className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                  )}
                  <p className="font-medium text-sm">{widget.name}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
