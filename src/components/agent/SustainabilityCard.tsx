import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Leaf, TreeDeciduous, Droplets } from "lucide-react";

// Coefficienti standard:
// - 4.6 g CO2 / pagina A4 stampata (fonte: Carbon Trust / studi APE)
// - 1 albero assorbe ~25 kg CO2 / anno
// - 10 L acqua / pagina (produzione carta)
const CO2_PER_PAGE_G = 4.6;
const WATER_PER_PAGE_L = 10;
const CO2_PER_TREE_YEAR_KG = 25;

interface Props {
  monthlyMono?: number | null;
  monthlyColor?: number | null;
  installDate?: string | null;
}

export function SustainabilityCard({ monthlyMono, monthlyColor, installDate }: Props) {
  const stats = useMemo(() => {
    const mono = monthlyMono || 0;
    const color = monthlyColor || 0;
    const monthlyTotal = mono + color;
    if (monthlyTotal === 0) return null;

    // Mesi di vita stimati (default 12 se mancante)
    const months = installDate
      ? Math.max(1, (Date.now() - new Date(installDate).getTime()) / (1000 * 60 * 60 * 24 * 30))
      : 12;
    const totalPages = monthlyTotal * months;

    const co2Kg = (totalPages * CO2_PER_PAGE_G) / 1000;
    const waterL = totalPages * WATER_PER_PAGE_L;
    const treesEquivalent = co2Kg / CO2_PER_TREE_YEAR_KG;

    // Risparmio rispetto a stampa centralizzata (ipotesi: 25% in più di consumo)
    const co2SavedKg = co2Kg * 0.25;
    const treesSaved = co2SavedKg / CO2_PER_TREE_YEAR_KG;

    return {
      monthlyTotal,
      totalPages: Math.round(totalPages),
      co2Kg: Math.round(co2Kg),
      waterL: Math.round(waterL),
      treesEquivalent: treesEquivalent.toFixed(1),
      co2SavedKg: Math.round(co2SavedKg),
      treesSaved: treesSaved.toFixed(1),
    };
  }, [monthlyMono, monthlyColor, installDate]);

  if (!stats) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Leaf className="h-4 w-4 text-green-600" />
            Sostenibilità & ESG
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">Dati di volume insufficienti</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-green-200 dark:border-green-900/50 bg-gradient-to-br from-green-50/50 to-transparent dark:from-green-950/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Leaf className="h-4 w-4 text-green-600" />
          Sostenibilità & ESG
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center p-2 rounded-md bg-background/60">
            <div className="text-lg font-bold text-green-700 dark:text-green-400">
              {stats.co2Kg.toLocaleString()}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">kg CO₂ tot</div>
          </div>
          <div className="text-center p-2 rounded-md bg-background/60">
            <div className="text-lg font-bold text-blue-700 dark:text-blue-400">
              {(stats.waterL / 1000).toFixed(1)}k
            </div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">L acqua</div>
          </div>
          <div className="text-center p-2 rounded-md bg-background/60">
            <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
              {stats.treesEquivalent}
            </div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">alberi equiv.</div>
          </div>
        </div>

        <div className="border-t border-green-200 dark:border-green-900/50 pt-2">
          <div className="flex items-start gap-2">
            <TreeDeciduous className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-green-700 dark:text-green-400">
                {stats.co2SavedKg} kg CO₂ risparmiati
              </p>
              <p className="text-muted-foreground">
                vs stampa centralizzata = ~{stats.treesSaved} alberi piantati
              </p>
            </div>
          </div>
        </div>

        <div className="text-[10px] text-muted-foreground border-t pt-2 flex items-center gap-1">
          <Droplets className="h-3 w-3" />
          Calcolato su {stats.totalPages.toLocaleString()} pagine stimate
        </div>
      </CardContent>
    </Card>
  );
}
