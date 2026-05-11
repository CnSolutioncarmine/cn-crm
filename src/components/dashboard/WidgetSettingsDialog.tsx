import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { WidgetConfig, WidgetSettings, AVAILABLE_WIDGETS } from "@/hooks/useDashboardLayout";

interface WidgetSettingsDialogProps {
  widget: WidgetConfig | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (widgetId: string, settings: WidgetSettings) => void;
}

export function WidgetSettingsDialog({
  widget,
  open,
  onOpenChange,
  onSave,
}: WidgetSettingsDialogProps) {
  const [settings, setSettings] = useState<WidgetSettings>(widget?.settings || {});

  const widgetInfo = AVAILABLE_WIDGETS.find((w) => w.id === widget?.id);

  const handleSave = () => {
    if (widget) {
      onSave(widget.id, settings);
      onOpenChange(false);
    }
  };

  const renderFields = () => {
    if (!widget) return null;

    switch (widget.id) {
      case 'alerts':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="maxItems">Numero massimo alert</Label>
              <Input
                id="maxItems"
                type="number"
                min={1}
                max={10}
                value={settings.maxItems || 3}
                onChange={(e) =>
                  setSettings({ ...settings, maxItems: parseInt(e.target.value) || 3 })
                }
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="compact">Modalità compatta</Label>
              <Switch
                id="compact"
                checked={settings.compact ?? true}
                onCheckedChange={(checked) =>
                  setSettings({ ...settings, compact: checked })
                }
              />
            </div>
          </>
        );

      case 'contracts-expiring':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="daysAhead">Giorni anticipo scadenza</Label>
              <Input
                id="daysAhead"
                type="number"
                min={7}
                max={90}
                value={settings.daysAhead || 30}
                onChange={(e) =>
                  setSettings({ ...settings, daysAhead: parseInt(e.target.value) || 30 })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxItems">Numero massimo contratti</Label>
              <Input
                id="maxItems"
                type="number"
                min={1}
                max={10}
                value={settings.maxItems || 5}
                onChange={(e) =>
                  setSettings({ ...settings, maxItems: parseInt(e.target.value) || 5 })
                }
              />
            </div>
          </>
        );

      case 'recent-quotes':
      case 'clients-overview':
        return (
          <div className="space-y-2">
            <Label htmlFor="maxItems">Numero massimo elementi</Label>
            <Input
              id="maxItems"
              type="number"
              min={1}
              max={10}
              value={settings.maxItems || 5}
              onChange={(e) =>
                setSettings({ ...settings, maxItems: parseInt(e.target.value) || 5 })
              }
            />
          </div>
        );

      case 'payments-due':
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="daysAhead">Giorni da visualizzare</Label>
              <Input
                id="daysAhead"
                type="number"
                min={1}
                max={30}
                value={settings.daysAhead || 7}
                onChange={(e) =>
                  setSettings({ ...settings, daysAhead: parseInt(e.target.value) || 7 })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxItems">Numero massimo elementi</Label>
              <Input
                id="maxItems"
                type="number"
                min={1}
                max={10}
                value={settings.maxItems || 5}
                onChange={(e) =>
                  setSettings({ ...settings, maxItems: parseInt(e.target.value) || 5 })
                }
              />
            </div>
          </>
        );

      case 'decision-support':
        return (
          <div className="flex items-center justify-between">
            <Label htmlFor="compact">Modalità compatta</Label>
            <Switch
              id="compact"
              checked={settings.compact ?? true}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, compact: checked })
              }
            />
          </div>
        );

      default:
        return (
          <p className="text-sm text-muted-foreground">
            Nessuna impostazione disponibile per questo widget.
          </p>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Impostazioni: {widgetInfo?.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">{renderFields()}</div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSave}>Salva</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
