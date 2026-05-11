import { Card } from "@/components/ui/card";
import { Cpu, AlertTriangle, Zap, Activity } from "lucide-react";

interface Props {
  deviceCount: number;
  alertCount: number;
  estimatedKwhMonth?: number;
  healthScore?: number;
}

export function AgentHeroStatus({ deviceCount, alertCount, estimatedKwhMonth = 0, healthScore = 0 }: Props) {
  const kpis = [
    { label: "Dispositivi", value: deviceCount, icon: Cpu, accent: "from-primary/20 to-primary/5" },
    { label: "Alert aperti", value: alertCount, icon: AlertTriangle, accent: "from-destructive/20 to-destructive/5" },
    { label: "kWh / mese", value: estimatedKwhMonth.toFixed(0), icon: Zap, accent: "from-success/20 to-success/5" },
    { label: "Health score", value: `${healthScore}/100`, icon: Activity, accent: "from-accent/20 to-accent/5" },
  ];

  return (
    <Card className="overflow-hidden border-0 bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground shadow-lg">
      <div className="p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Centro di Controllo</h1>
          <p className="text-primary-foreground/80 text-sm mt-1">
            Panoramica live di rete, dispositivi e sostenibilità
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {kpis.map((k) => (
            <div
              key={k.label}
              className={`rounded-lg bg-gradient-to-br ${k.accent} bg-background/10 backdrop-blur-sm border border-primary-foreground/10 p-4`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-primary-foreground/80 mb-1">{k.label}</p>
                  <p className="text-2xl md:text-3xl font-bold">{k.value}</p>
                </div>
                <k.icon className="h-5 w-5 text-primary-foreground/60" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
