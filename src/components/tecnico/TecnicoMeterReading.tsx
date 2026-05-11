import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Gauge, Save, Loader2, CheckCircle } from "lucide-react";
import { useCreateMeterReading } from "@/hooks/useMeterReadings";
import { format } from "date-fns";

interface TecnicoMeterReadingProps {
  machineId: string;
  contractId?: string | null;
  currentCounterBw?: number | null;
  currentCounterColor?: number | null;
  isColorMachine?: boolean;
}

export function TecnicoMeterReading({
  machineId,
  contractId,
  currentCounterBw,
  currentCounterColor,
  isColorMachine = false,
}: TecnicoMeterReadingProps) {
  const [counterBw, setCounterBw] = useState<string>("");
  const [counterColor, setCounterColor] = useState<string>("");
  const [showTestCopies, setShowTestCopies] = useState(false);
  const [testCopiesBw, setTestCopiesBw] = useState<string>("");
  const [testCopiesColor, setTestCopiesColor] = useState<string>("");
  const [saved, setSaved] = useState(false);
  
  const createReading = useCreateMeterReading();

  const handleSave = async () => {
    const bwValue = parseInt(counterBw) || 0;
    const colorValue = isColorMachine ? (parseInt(counterColor) || 0) : 0;

    if (bwValue === 0 && colorValue === 0) {
      return;
    }

    // Validate that new readings are >= current readings
    if (currentCounterBw && bwValue < currentCounterBw) {
      return;
    }
    if (isColorMachine && currentCounterColor && colorValue < currentCounterColor) {
      return;
    }

    const testBw = showTestCopies ? (parseInt(testCopiesBw) || 0) : 0;
    const testColor = showTestCopies && isColorMachine ? (parseInt(testCopiesColor) || 0) : 0;

    await createReading.mutateAsync({
      machine_id: machineId,
      contract_id: contractId,
      reading_date: format(new Date(), "yyyy-MM-dd"),
      reading_at: new Date().toISOString(),
      counter_bw: bwValue,
      counter_color: isColorMachine ? colorValue : undefined,
      source: "manuale",
      notes: "Lettura registrata durante intervento tecnico",
      is_test_reading: showTestCopies && (testBw > 0 || testColor > 0),
      test_copies_bw: testBw,
      test_copies_color: testColor,
    });

    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const isValid = () => {
    const bwValue = parseInt(counterBw) || 0;
    const colorValue = parseInt(counterColor) || 0;

    if (bwValue === 0 && (!isColorMachine || colorValue === 0)) {
      return false;
    }

    if (currentCounterBw && bwValue > 0 && bwValue < currentCounterBw) {
      return false;
    }

    if (isColorMachine && currentCounterColor && colorValue > 0 && colorValue < currentCounterColor) {
      return false;
    }

    return true;
  };

  if (saved) {
    return (
      <Card className="border-green-500/50 bg-green-50 dark:bg-green-950/20">
        <CardContent className="py-6 text-center">
          <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
          <p className="text-sm font-medium text-green-700 dark:text-green-400">
            Lettura salvata con successo!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Gauge className="h-4 w-4" />
          Registra Lettura Contatori
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current readings info */}
        <div className="text-xs text-muted-foreground bg-muted/50 rounded-md p-2">
          <p>Letture attuali:</p>
          <p>B/N: <span className="font-medium">{currentCounterBw?.toLocaleString() ?? "N/D"}</span></p>
          {isColorMachine && (
            <p>Colore: <span className="font-medium">{currentCounterColor?.toLocaleString() ?? "N/D"}</span></p>
          )}
        </div>

        <div className="grid gap-4">
          {/* B/W Counter */}
          <div className="space-y-2">
            <Label htmlFor="counter-bw" className="text-sm">
              Contatore B/N
            </Label>
            <Input
              id="counter-bw"
              type="number"
              placeholder={currentCounterBw ? `Min: ${currentCounterBw.toLocaleString()}` : "Inserisci lettura"}
              value={counterBw}
              onChange={(e) => setCounterBw(e.target.value)}
              min={currentCounterBw || 0}
              className="text-lg font-mono"
            />
            {currentCounterBw && parseInt(counterBw) > 0 && parseInt(counterBw) < currentCounterBw && (
              <p className="text-xs text-destructive">
                Il valore deve essere ≥ {currentCounterBw.toLocaleString()}
              </p>
            )}
          </div>

          {/* Color Counter */}
          {isColorMachine && (
            <div className="space-y-2">
              <Label htmlFor="counter-color" className="text-sm">
                Contatore Colore
              </Label>
              <Input
                id="counter-color"
                type="number"
                placeholder={currentCounterColor ? `Min: ${currentCounterColor.toLocaleString()}` : "Inserisci lettura"}
                value={counterColor}
                onChange={(e) => setCounterColor(e.target.value)}
                min={currentCounterColor || 0}
                className="text-lg font-mono"
              />
              {currentCounterColor && parseInt(counterColor) > 0 && parseInt(counterColor) < currentCounterColor && (
                <p className="text-xs text-destructive">
                  Il valore deve essere ≥ {currentCounterColor.toLocaleString()}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Test copies toggle */}
        <div className="border rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="test-copies-toggle" className="text-sm font-medium cursor-pointer">
              Scatti prova
            </Label>
            <Switch
              id="test-copies-toggle"
              checked={showTestCopies}
              onCheckedChange={setShowTestCopies}
            />
          </div>

          {showTestCopies && (
            <div className="grid gap-3 pt-1">
              <p className="text-[11px] text-muted-foreground">
                Indica il numero di copie di prova effettuate (verranno escluse dalla fatturazione).
              </p>
              <div className="space-y-2">
                <Label htmlFor="test-bw" className="text-xs">Scatti prova B/N</Label>
                <Input
                  id="test-bw"
                  type="number"
                  placeholder="0"
                  value={testCopiesBw}
                  onChange={(e) => setTestCopiesBw(e.target.value)}
                  min={0}
                  className="font-mono"
                />
              </div>
              {isColorMachine && (
                <div className="space-y-2">
                  <Label htmlFor="test-color" className="text-xs">Scatti prova Colore</Label>
                  <Input
                    id="test-color"
                    type="number"
                    placeholder="0"
                    value={testCopiesColor}
                    onChange={(e) => setTestCopiesColor(e.target.value)}
                    min={0}
                    className="font-mono"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <Button
          className="w-full"
          onClick={handleSave}
          disabled={!isValid() || createReading.isPending}
        >
          {createReading.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Salva Lettura
        </Button>
      </CardContent>
    </Card>
  );
}
