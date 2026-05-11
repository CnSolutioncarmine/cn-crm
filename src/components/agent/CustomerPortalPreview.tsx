import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Smartphone, AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";

interface CustomerPortalPreviewProps {
  machineId: string | null;
  serialNumber: string | null;
  brand: string | null;
  model: string | null;
  customerDescription: string | null;
  monthlyMono: number | null;
  monthlyColor: number | null;
  tonerLevels?: {
    black?: number | null;
    cyan?: number | null;
    magenta?: number | null;
    yellow?: number | null;
  };
  status?: string | null;
}

export function CustomerPortalPreview({
  machineId,
  serialNumber,
  brand,
  model,
  customerDescription,
  monthlyMono,
  monthlyColor,
  tonerLevels = {},
  status,
}: CustomerPortalPreviewProps) {
  const { data: clientInfo } = useQuery({
    queryKey: ["machine-client-info", machineId],
    queryFn: async () => {
      if (!machineId) return null;
      const { data } = await supabase
        .from("machines")
        .select("client_id, clients(id, name, ragione_sociale)")
        .eq("id", machineId)
        .maybeSingle();
      return data;
    },
    enabled: !!machineId,
  });

  const portalUrl = "https://portale.cnsolution.it";
  const minToner = Math.min(
    tonerLevels.black ?? 100,
    tonerLevels.cyan ?? 100,
    tonerLevels.magenta ?? 100,
    tonerLevels.yellow ?? 100
  );
  const isAlert = minToner <= 15 || status === "error";
  const lowSupply = Object.entries(tonerLevels).find(([_, v]) => v != null && v <= 15);

  return (
    <Card className="border-blue-200 dark:border-blue-900/50">
      <CardHeader className="bg-blue-50 dark:bg-blue-950/30">
        <CardTitle className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-blue-600" />
            <span>Cosa vede il cliente nel portale</span>
          </div>
          <Button variant="outline" size="sm" asChild>
            <a href={portalUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1">
              <ExternalLink className="h-3 w-3" />
              Apri portale
            </a>
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {/* Mock mobile portal preview */}
        <div className="max-w-sm mx-auto">
          <div className="border-8 border-foreground/80 rounded-[2rem] bg-background shadow-xl overflow-hidden">
            {/* Mobile bezel */}
            <div className="h-6 bg-foreground/80 flex justify-center items-center">
              <div className="w-16 h-1 bg-background/30 rounded-full" />
            </div>
            {/* Portal header */}
            <div className="bg-primary text-primary-foreground p-3">
              <div className="text-xs opacity-80">{(clientInfo?.clients as any)?.ragione_sociale || (clientInfo?.clients as any)?.name || "Cliente"}</div>
              <div className="font-bold text-sm flex items-center gap-1">
                <Smartphone className="h-3 w-3" />
                Portale CN Solution
              </div>
            </div>
            {/* Device card */}
            <div className="p-3 space-y-3">
              <div className="border rounded-lg p-3">
                <div className="flex items-start justify-between mb-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {customerDescription || `${brand || ""} ${model || ""}`.trim() || "La tua stampante"}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">S/N: {serialNumber || "—"}</div>
                  </div>
                  {isAlert ? (
                    <Badge variant="destructive" className="text-[10px] shrink-0">
                      <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                      Attenzione
                    </Badge>
                  ) : (
                    <Badge className="bg-green-600 text-white text-[10px] shrink-0">
                      <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" />
                      OK
                    </Badge>
                  )}
                </div>

                {/* Toner bars - simplified */}
                <div className="space-y-1.5 mb-2">
                  {Object.entries(tonerLevels)
                    .filter(([_, v]) => v != null)
                    .slice(0, 4)
                    .map(([color, level]) => (
                      <div key={color} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{
                          backgroundColor:
                            color === "black" ? "#1f2937" :
                            color === "cyan" ? "#06b6d4" :
                            color === "magenta" ? "#ec4899" :
                            color === "yellow" ? "#eab308" : "#9ca3af"
                        }} />
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full ${(level ?? 0) <= 15 ? "bg-destructive" : "bg-primary"}`}
                            style={{ width: `${Math.max(level ?? 0, 3)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono w-8 text-right">{level}%</span>
                      </div>
                    ))}
                </div>

                {/* Monthly usage */}
                <div className="grid grid-cols-2 gap-2 text-center pt-2 border-t">
                  <div>
                    <div className="text-[10px] text-muted-foreground">B/N mese</div>
                    <div className="text-sm font-bold">{(monthlyMono || 0).toLocaleString("it-IT")}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-muted-foreground">Colore mese</div>
                    <div className="text-sm font-bold">{(monthlyColor || 0).toLocaleString("it-IT")}</div>
                  </div>
                </div>
              </div>

              {/* Quick actions visible to customer */}
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" className="text-xs h-8" disabled>
                  📦 Richiedi toner
                </Button>
                <Button size="sm" variant="outline" className="text-xs h-8" disabled>
                  🔧 Apri ticket
                </Button>
              </div>

              {lowSupply && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded p-2 text-[10px]">
                  ⚠️ Il cliente vede l'avviso: <strong>{lowSupply[0]} al {lowSupply[1]}%</strong>
                </div>
              )}
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-2 italic">
            Anteprima della vista mobile cliente
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
