import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const STEPS = [
  "Analizzo la descrizione...",
  "Verifico pertinenza con il ticket...",
  "Controllo contesto contrattuale...",
  "Genero feedback...",
];

const ESTIMATED_DURATION = 8; // seconds (gpt-5-nano is faster)

export function AIValidationProgress() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed((prev) => prev + 0.1);
    }, 100);
    return () => clearInterval(interval);
  }, []);

  const progress = Math.min((elapsed / ESTIMATED_DURATION) * 100, 95);
  const stepIndex = Math.min(
    Math.floor((elapsed / ESTIMATED_DURATION) * STEPS.length),
    STEPS.length - 1
  );

  return (
    <div className="mt-3 p-3 rounded-lg border bg-muted/30 space-y-2">
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
        <p className="text-xs text-muted-foreground flex-1">
          {STEPS[stepIndex]}
        </p>
        <span className="text-[10px] tabular-nums text-muted-foreground">
          {Math.ceil(Math.max(ESTIMATED_DURATION - elapsed, 0))}s
        </span>
      </div>
      <Progress value={progress} className="h-1.5" />
    </div>
  );
}
