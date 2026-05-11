import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Lightbulb, 
  TrendingUp, 
  DollarSign,
  Zap,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Printer,
  Recycle,
  BarChart3,
  Target
} from "lucide-react";
import { FleetDevice, FleetStats } from "@/hooks/useMPSFleetStats";
import { FleetHealthScore } from "./FleetHealthScore";
import { cn } from "@/lib/utils";

interface FleetOptimizationTabProps {
  devices: FleetDevice[];
  stats: FleetStats;
  isLoading?: boolean;
}

interface Recommendation {
  id: string;
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  category: "cost" | "efficiency" | "maintenance" | "upgrade";
  savings: number;
  effort: "easy" | "medium" | "hard";
  affectedDevices: number;
}

export function FleetOptimizationTab({ devices, stats, isLoading }: FleetOptimizationTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const recommendations = useMemo((): Recommendation[] => {
    const recs: Recommendation[] = [];
    
    // Check for offline devices
    const offlineDevices = devices.filter(d => d.is_offline);
    if (offlineDevices.length > 0) {
      recs.push({
        id: "offline-devices",
        title: "Riattiva dispositivi offline",
        description: `${offlineDevices.length} dispositivi sono offline. Verifica la connettività e riattivali per migliorare l'utilizzo della flotta.`,
        impact: "high",
        category: "maintenance",
        savings: offlineDevices.length * 50,
        effort: "easy",
        affectedDevices: offlineDevices.length
      });
    }

    // Check for critical toner
    const criticalTonerDevices = devices.filter(d => {
      const min = Math.min(
        d.toner_black ?? 100,
        d.toner_cyan ?? 100,
        d.toner_magenta ?? 100,
        d.toner_yellow ?? 100
      );
      return min < 10;
    });
    if (criticalTonerDevices.length > 0) {
      recs.push({
        id: "critical-toner",
        title: "Rifornimento toner urgente",
        description: `${criticalTonerDevices.length} dispositivi hanno toner critico. Pianifica ordini immediati per evitare interruzioni.`,
        impact: "high",
        category: "maintenance",
        savings: criticalTonerDevices.length * 100,
        effort: "easy",
        affectedDevices: criticalTonerDevices.length
      });
    }

    // Check for low-usage devices
    const lowUsageDevices = devices.filter(d => {
      const monthly = ((d.counter_mono || 0) + (d.counter_color || 0)) / 12;
      return monthly < 500;
    });
    if (lowUsageDevices.length >= 3) {
      recs.push({
        id: "consolidate-low-usage",
        title: "Consolida dispositivi a basso utilizzo",
        description: `${lowUsageDevices.length} dispositivi hanno un utilizzo molto basso. Considera la redistribuzione o rimozione.`,
        impact: "medium",
        category: "cost",
        savings: lowUsageDevices.length * 75,
        effort: "medium",
        affectedDevices: lowUsageDevices.length
      });
    }

    // Check for high-usage devices
    const highUsageDevices = devices.filter(d => {
      const total = (d.counter_mono || 0) + (d.counter_color || 0);
      return total > 300000;
    });
    if (highUsageDevices.length > 0) {
      recs.push({
        id: "replace-high-usage",
        title: "Pianifica sostituzione dispositivi",
        description: `${highUsageDevices.length} dispositivi hanno un alto numero di pagine. Valuta la sostituzione preventiva.`,
        impact: "medium",
        category: "upgrade",
        savings: highUsageDevices.length * 200,
        effort: "hard",
        affectedDevices: highUsageDevices.length
      });
    }

    // Color vs Mono optimization
    const colorRatio = stats.totalPagesColor / (stats.totalPages || 1);
    if (colorRatio > 0.5) {
      recs.push({
        id: "optimize-color",
        title: "Ottimizza stampe a colori",
        description: `Il ${Math.round(colorRatio * 100)}% delle stampe sono a colori. Imposta policy per ridurre i costi.`,
        impact: "high",
        category: "cost",
        savings: Math.round(stats.totalPagesColor * 0.02 / 12),
        effort: "easy",
        affectedDevices: devices.length
      });
    }

    // Predictive maintenance
    recs.push({
      id: "predictive-maintenance",
      title: "Attiva manutenzione predittiva",
      description: "Configura alert automatici basati sui pattern di utilizzo per prevenire guasti.",
      impact: "medium",
      category: "efficiency",
      savings: devices.length * 30,
      effort: "medium",
      affectedDevices: devices.length
    });

    // Fleet standardization
    const modelCount = Object.keys(stats.devicesByModel).length;
    if (modelCount > 5) {
      recs.push({
        id: "standardize-fleet",
        title: "Standardizza la flotta",
        description: `Hai ${modelCount} modelli diversi. Standardizzare riduce costi di gestione e ricambi.`,
        impact: "low",
        category: "efficiency",
        savings: modelCount * 20,
        effort: "hard",
        affectedDevices: devices.length
      });
    }

    return recs;
  }, [devices, stats]);

  const filteredRecommendations = selectedCategory === "all" 
    ? recommendations 
    : recommendations.filter(r => r.category === selectedCategory);

  const totalPotentialSavings = recommendations.reduce((sum, r) => sum + r.savings, 0);
  const highImpactCount = recommendations.filter(r => r.impact === "high").length;

  const getImpactBadge = (impact: Recommendation["impact"]) => {
    switch (impact) {
      case "high": return <Badge className="bg-red-100 text-red-700">Alto Impatto</Badge>;
      case "medium": return <Badge className="bg-amber-100 text-amber-700">Medio Impatto</Badge>;
      case "low": return <Badge className="bg-blue-100 text-blue-700">Basso Impatto</Badge>;
    }
  };

  const getCategoryIcon = (category: Recommendation["category"]) => {
    switch (category) {
      case "cost": return <DollarSign className="h-5 w-5 text-green-500" />;
      case "efficiency": return <Zap className="h-5 w-5 text-blue-500" />;
      case "maintenance": return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case "upgrade": return <TrendingUp className="h-5 w-5 text-purple-500" />;
    }
  };

  const getEffortBadge = (effort: Recommendation["effort"]) => {
    switch (effort) {
      case "easy": return <Badge variant="outline" className="text-green-600"><Clock className="h-3 w-3 mr-1" />Facile</Badge>;
      case "medium": return <Badge variant="outline" className="text-amber-600"><Clock className="h-3 w-3 mr-1" />Medio</Badge>;
      case "hard": return <Badge variant="outline" className="text-red-600"><Clock className="h-3 w-3 mr-1" />Complesso</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-6 h-32 bg-muted" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Fleet Health Score Section */}
      <FleetHealthScore devices={devices} isLoading={isLoading} />

      {/* Optimization Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-2 border-primary/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Risparmio Potenziale
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <DollarSign className="h-6 w-6 text-green-500" />
              <span className="text-3xl font-bold text-green-600">
                €{totalPotentialSavings.toLocaleString("it-IT")}
              </span>
              <span className="text-sm text-muted-foreground">/mese</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Raccomandazioni Attive
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-6 w-6 text-amber-500" />
              <span className="text-3xl font-bold">{recommendations.length}</span>
              <Badge variant="destructive" className="ml-2">
                {highImpactCount} urgenti
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Punteggio Ottimizzazione
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Target className="h-6 w-6 text-primary" />
              <span className="text-3xl font-bold">
                {Math.max(0, 100 - recommendations.length * 10)}%
              </span>
            </div>
            <Progress 
              value={Math.max(0, 100 - recommendations.length * 10)} 
              className="mt-2"
            />
          </CardContent>
        </Card>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        {[
          { key: "all", label: "Tutte", icon: BarChart3 },
          { key: "cost", label: "Costi", icon: DollarSign },
          { key: "efficiency", label: "Efficienza", icon: Zap },
          { key: "maintenance", label: "Manutenzione", icon: AlertTriangle },
          { key: "upgrade", label: "Upgrade", icon: TrendingUp },
        ].map(cat => (
          <Button
            key={cat.key}
            variant={selectedCategory === cat.key ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedCategory(cat.key)}
            className="gap-2"
          >
            <cat.icon className="h-4 w-4" />
            {cat.label}
          </Button>
        ))}
      </div>

      {/* Recommendations List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-500" />
            Raccomandazioni di Ottimizzazione
          </CardTitle>
          <CardDescription>
            Azioni suggerite per migliorare efficienza e ridurre costi
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {filteredRecommendations.map((rec) => (
              <div 
                key={rec.id}
                className="flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-muted">
                  {getCategoryIcon(rec.category)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold">{rec.title}</h4>
                    {getImpactBadge(rec.impact)}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {rec.description}
                  </p>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1 text-green-600">
                      <DollarSign className="h-4 w-4" />
                      <span>€{rec.savings}/mese</span>
                    </div>
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Printer className="h-4 w-4" />
                      <span>{rec.affectedDevices} dispositivi</span>
                    </div>
                    {getEffortBadge(rec.effort)}
                  </div>
                </div>
                <Button variant="ghost" size="icon">
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {filteredRecommendations.length === 0 && (
              <div className="flex items-center gap-3 p-6 rounded-lg border border-green-200 bg-green-50">
                <CheckCircle2 className="h-6 w-6 text-green-500" />
                <div>
                  <p className="font-medium text-green-700">Nessuna raccomandazione in questa categoria</p>
                  <p className="text-sm text-green-600">La flotta è ottimizzata per questo aspetto</p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Recycle className="h-5 w-5 text-primary" />
            Azioni Rapide
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Button variant="outline" className="h-auto p-4 flex flex-col gap-2">
              <AlertTriangle className="h-6 w-6 text-amber-500" />
              <span>Ordina Toner Critici</span>
              <span className="text-xs text-muted-foreground">
                {devices.filter(d => {
                  const min = Math.min(d.toner_black ?? 100, d.toner_cyan ?? 100, d.toner_magenta ?? 100, d.toner_yellow ?? 100);
                  return min < 10;
                }).length} dispositivi
              </span>
            </Button>
            <Button variant="outline" className="h-auto p-4 flex flex-col gap-2">
              <Zap className="h-6 w-6 text-blue-500" />
              <span>Verifica Dispositivi Offline</span>
              <span className="text-xs text-muted-foreground">
                {devices.filter(d => d.is_offline).length} dispositivi
              </span>
            </Button>
            <Button variant="outline" className="h-auto p-4 flex flex-col gap-2">
              <BarChart3 className="h-6 w-6 text-primary" />
              <span>Genera Report Completo</span>
              <span className="text-xs text-muted-foreground">
                Esporta analisi flotta
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
