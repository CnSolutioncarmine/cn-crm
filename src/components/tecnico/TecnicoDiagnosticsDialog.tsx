import { useState } from "react";
import { Activity, CheckCircle2, XCircle, MinusCircle, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { runOfflineSmokeTest, type SmokeTestResult } from "@/lib/offlineSmokeTest";

/**
 * Pannello diagnostica per il tecnico: lancia lo smoke test offline
 * (cache IndexedDB + coda mutation + telemetria) e mostra i risultati.
 */
export function TecnicoDiagnosticsDialog() {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SmokeTestResult | null>(null);

  const handleRun = async () => {
    setRunning(true);
    setResult(null);
    try {
      const r = await runOfflineSmokeTest();
      setResult(r);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <Activity className="h-4 w-4 mr-2" />
          Diagnostica offline
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Diagnostica modalità offline</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Verifica che cache locale, coda di sincronizzazione e telemetria siano funzionanti.
          </p>
          <Button onClick={handleRun} disabled={running} className="w-full">
            {running ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Test in corso…
              </>
            ) : (
              "Esegui smoke test"
            )}
          </Button>
          {result && (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Esito complessivo</span>
                <Badge variant={result.ok ? "default" : "destructive"}>
                  {result.ok ? "OK" : "FAIL"} · {result.totalMs}ms
                </Badge>
              </div>
              <ul className="space-y-1.5">
                {result.steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm border rounded-md px-2 py-1.5">
                    {s.status === "pass" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : s.status === "fail" ? (
                      <XCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                    ) : (
                      <MinusCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{s.name}</div>
                      {s.detail && (
                        <div className="text-xs text-muted-foreground break-words">{s.detail}</div>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground shrink-0">{s.durationMs}ms</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}