import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Zap, Save, Loader2, X } from "lucide-react";
import {
  useAutoApplySettings,
  useUpdateAutoApplySettings,
  useRunAutoApply,
} from "@/hooks/useSalesStrategySuggestions";
import { TRAINING_TYPES, SalesTrainingType } from "@/hooks/useAISalesTraining";

interface AutoApplySettingsProps {
  onClose: () => void;
}

export function AutoApplySettings({ onClose }: AutoApplySettingsProps) {
  const { data: settings, isLoading } = useAutoApplySettings();
  const updateMutation = useUpdateAutoApplySettings();
  const runAutoApplyMutation = useRunAutoApply();

  const [isEnabled, setIsEnabled] = useState(false);
  const [threshold, setThreshold] = useState(80);
  const [allowedTypes, setAllowedTypes] = useState<SalesTrainingType[]>(['upsell', 'crosssell', 'bundle']);
  const [dailyLimit, setDailyLimit] = useState(3);
  const [notifyOnApply, setNotifyOnApply] = useState(true);
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (settings) {
      setIsEnabled(settings.is_enabled);
      setThreshold(settings.min_confidence_threshold);
      setAllowedTypes(settings.allowed_types as SalesTrainingType[]);
      setDailyLimit(settings.daily_limit);
      setNotifyOnApply(settings.notify_on_apply);
      setEmail(settings.notification_email || "");
    }
  }, [settings]);

  const handleTypeToggle = (type: SalesTrainingType, checked: boolean) => {
    if (checked) {
      setAllowedTypes(prev => [...prev, type]);
    } else {
      setAllowedTypes(prev => prev.filter(t => t !== type));
    }
  };

  const handleSave = async () => {
    await updateMutation.mutateAsync({
      is_enabled: isEnabled,
      min_confidence_threshold: threshold,
      allowed_types: allowedTypes,
      daily_limit: dailyLimit,
      notify_on_apply: notifyOnApply,
      notification_email: email || null,
    });
  };

  const handleRunNow = async () => {
    await runAutoApplyMutation.mutateAsync();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className="border-dashed">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <CardTitle className="text-base">Auto-Applicazione Suggerimenti</CardTitle>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <CardDescription>
          Applica automaticamente i suggerimenti ad alta confidenza
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Enable Toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label>Abilita Auto-Apply</Label>
            <p className="text-xs text-muted-foreground">
              Le strategie verranno create automaticamente
            </p>
          </div>
          <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
        </div>

        <Separator />

        {/* Confidence Threshold */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Soglia Minima Confidenza</Label>
            <Badge variant="outline">{threshold}%</Badge>
          </div>
          <Slider
            value={[threshold]}
            onValueChange={([v]) => setThreshold(v)}
            min={50}
            max={95}
            step={5}
            disabled={!isEnabled}
          />
          <p className="text-xs text-muted-foreground">
            Solo suggerimenti con confidenza ≥{threshold}% saranno applicati
          </p>
        </div>

        <Separator />

        {/* Allowed Types */}
        <div className="space-y-2">
          <Label>Tipi di Strategia Ammessi</Label>
          <div className="grid grid-cols-2 gap-2">
            {TRAINING_TYPES.map((type) => (
              <div key={type.value} className="flex items-center space-x-2">
                <Checkbox
                  id={`type-${type.value}`}
                  checked={allowedTypes.includes(type.value)}
                  onCheckedChange={(checked) => handleTypeToggle(type.value, !!checked)}
                  disabled={!isEnabled}
                />
                <Label
                  htmlFor={`type-${type.value}`}
                  className="text-sm font-normal cursor-pointer"
                >
                  {type.icon} {type.label}
                </Label>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        {/* Daily Limit */}
        <div className="space-y-2">
          <Label>Limite Giornaliero</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              value={dailyLimit}
              onChange={(e) => setDailyLimit(parseInt(e.target.value) || 1)}
              min={1}
              max={10}
              className="w-20"
              disabled={!isEnabled}
            />
            <span className="text-sm text-muted-foreground">strategie/giorno</span>
          </div>
        </div>

        <Separator />

        {/* Notifications */}
        <div className="space-y-3">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="notify"
              checked={notifyOnApply}
              onCheckedChange={(checked) => setNotifyOnApply(!!checked)}
              disabled={!isEnabled}
            />
            <Label htmlFor="notify" className="text-sm font-normal cursor-pointer">
              Notifica quando vengono applicate strategie
            </Label>
          </div>
          {notifyOnApply && (
            <Input
              type="email"
              placeholder="Email per notifiche (opzionale)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={!isEnabled}
            />
          )}
        </div>

        <Separator />

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={handleRunNow}
            disabled={!isEnabled || runAutoApplyMutation.isPending}
          >
            {runAutoApplyMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Zap className="h-4 w-4 mr-2" />
            )}
            Esegui Ora
          </Button>
          <Button
            className="flex-1"
            onClick={handleSave}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Salva
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
