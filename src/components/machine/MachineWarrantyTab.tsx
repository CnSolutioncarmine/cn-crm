import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ShieldCheck, ShieldX, ShieldAlert, CalendarIcon, Save, Loader2, Trash2 } from "lucide-react";
import { format, addMonths, isAfter } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface MachineWarrantyTabProps {
  machineId: string;
  brand: string;
  category: string;
  modelId?: string | null;
  currentWarrantyId?: string | null;
  currentWarrantyStartDate?: string | null;
  currentWarrantyEndDate?: string | null;
  currentWarrantyType?: string | null;
  currentWarrantyNotes?: string | null;
}

// Map machine categories to device types for warranty filtering
function getDeviceType(category: string): string {
  const map: Record<string, string> = {
    stampante: "printing",
    multifunzione: "printing",
    plotter: "printing",
    computer: "computing",
    server: "computing",
    all_in_one: "computing",
    firewall: "networking",
    switch: "networking",
    access_point: "networking",
    nas: "networking",
  };
  return map[category] || "other";
}

export function MachineWarrantyTab({
  machineId,
  brand,
  category,
  modelId,
  currentWarrantyId,
  currentWarrantyStartDate,
  currentWarrantyEndDate,
  currentWarrantyType,
  currentWarrantyNotes,
}: MachineWarrantyTabProps) {
  const queryClient = useQueryClient();
  const deviceType = getDeviceType(category);

  const [warrantyId, setWarrantyId] = useState<string>(currentWarrantyId || "");
  const [startDate, setStartDate] = useState<Date | undefined>(
    currentWarrantyStartDate ? new Date(currentWarrantyStartDate) : undefined
  );
  const [notes, setNotes] = useState(currentWarrantyNotes || "");
  const [saving, setSaving] = useState(false);

  // Fetch available warranties filtered by device type and brand
  const { data: warranties = [], isLoading } = useQuery({
    queryKey: ["warranties_for_machine", deviceType, brand],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("warranties")
        .select("*")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      // Filter by device type and brand (same logic as wizard)
      return (data || []).filter((w: any) => {
        if (w.applicable_device_types?.length > 0 && !w.applicable_device_types.includes(deviceType)) return false;
        if (w.applicable_brands?.length > 0 && !w.applicable_brands.some((b: string) => b.toLowerCase() === brand.toLowerCase())) return false;
        if (w.applicable_model_ids?.length > 0 && modelId && !w.applicable_model_ids.includes(modelId)) return false;
        return true;
      });
    },
  });

  const selectedWarranty = warranties.find((w: any) => w.id === warrantyId);
  const calculatedEndDate = startDate && selectedWarranty
    ? addMonths(startDate, selectedWarranty.duration_months || 0)
    : currentWarrantyEndDate ? new Date(currentWarrantyEndDate) : null;

  const isActive = calculatedEndDate ? isAfter(calculatedEndDate, new Date()) : false;
  const isExpired = calculatedEndDate ? !isActive : false;

  // Reset local state when props change
  useEffect(() => {
    setWarrantyId(currentWarrantyId || "");
    setStartDate(currentWarrantyStartDate ? new Date(currentWarrantyStartDate) : undefined);
    setNotes(currentWarrantyNotes || "");
  }, [currentWarrantyId, currentWarrantyStartDate, currentWarrantyNotes]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await (supabase.from("machines") as any)
        .update({
          warranty_id: warrantyId || null,
          warranty_start_date: startDate ? format(startDate, "yyyy-MM-dd") : null,
          warranty_end_date: calculatedEndDate ? format(calculatedEndDate, "yyyy-MM-dd") : null,
          warranty_type: selectedWarranty?.name || null,
          warranty_notes: notes || null,
        })
        .eq("id", machineId);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["machine", machineId] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      toast.success("Garanzia aggiornata con successo");
    } catch (e) {
      toast.error("Errore nel salvataggio della garanzia");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveWarranty = async () => {
    setSaving(true);
    try {
      const { error } = await (supabase.from("machines") as any)
        .update({
          warranty_id: null,
          warranty_start_date: null,
          warranty_end_date: null,
          warranty_type: null,
          warranty_notes: null,
        })
        .eq("id", machineId);
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["machine", machineId] });
      queryClient.invalidateQueries({ queryKey: ["machines"] });
      setWarrantyId("");
      setStartDate(undefined);
      setNotes("");
      toast.success("Garanzia rimossa");
    } catch (e) {
      toast.error("Errore nella rimozione della garanzia");
    } finally {
      setSaving(false);
    }
  };

  const hasChanges =
    warrantyId !== (currentWarrantyId || "") ||
    (startDate ? format(startDate, "yyyy-MM-dd") : "") !== (currentWarrantyStartDate || "") ||
    notes !== (currentWarrantyNotes || "");

  return (
    <div className="space-y-4 mt-4">
      {/* Status Badge */}
      <div className="flex items-center gap-3">
        {calculatedEndDate ? (
          isActive ? (
            <Badge className="bg-emerald-500/20 text-emerald-700 border-emerald-500/30 gap-1.5 px-3 py-1">
              <ShieldCheck className="h-4 w-4" />
              Garanzia Attiva — scade il {format(calculatedEndDate, "dd/MM/yyyy")}
            </Badge>
          ) : (
            <Badge variant="destructive" className="gap-1.5 px-3 py-1">
              <ShieldX className="h-4 w-4" />
              Garanzia Scaduta il {format(calculatedEndDate, "dd/MM/yyyy")}
            </Badge>
          )
        ) : (
          <Badge variant="secondary" className="gap-1.5 px-3 py-1">
            <ShieldAlert className="h-4 w-4" />
            Nessuna garanzia configurata
          </Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Configurazione Garanzia
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Warranty Select */}
          <div className="space-y-1.5">
            <Label>Garanzia</Label>
            <Select value={warrantyId} onValueChange={setWarrantyId}>
              <SelectTrigger>
                <SelectValue placeholder={isLoading ? "Caricamento..." : "Seleziona garanzia..."} />
              </SelectTrigger>
              <SelectContent>
                {warranties.map((w: any) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.name} — {w.duration_months} mesi
                    {w.cost > 0 && ` (€${w.cost})`}
                  </SelectItem>
                ))}
                {warranties.length === 0 && !isLoading && (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Nessuna garanzia disponibile per questo dispositivo
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Start Date */}
          <div className="space-y-1.5">
            <Label>Data inizio garanzia</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !startDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {startDate ? format(startDate, "PPP", { locale: it }) : "Seleziona data..."}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate}
                  onSelect={setStartDate}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Calculated End Date (read-only) */}
          {calculatedEndDate && (
            <div className="space-y-1.5">
              <Label>Data fine garanzia (calcolata)</Label>
              <div className="flex items-center gap-2 rounded-md border px-3 py-2 bg-muted/50">
                <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{format(calculatedEndDate, "PPP", { locale: it })}</span>
                {selectedWarranty && (
                  <span className="text-xs text-muted-foreground ml-auto">
                    ({selectedWarranty.duration_months} mesi)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Coverage info */}
          {selectedWarranty?.description && (
            <div className="rounded-lg border border-accent bg-accent/50 p-3">
              <p className="text-xs font-medium mb-1">Copertura</p>
              <p className="text-xs text-muted-foreground">{selectedWarranty.description}</p>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label>Note garanzia</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note aggiuntive sulla garanzia..."
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={saving || !hasChanges} className="flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Salva Garanzia
            </Button>
            {currentWarrantyId && (
              <Button variant="outline" onClick={handleRemoveWarranty} disabled={saving} className="text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
