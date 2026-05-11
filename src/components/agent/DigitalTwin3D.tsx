import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Box, Info } from "lucide-react";

interface DigitalTwin3DProps {
  brand: string | null;
  model: string | null;
  toner: {
    black?: number | null;
    cyan?: number | null;
    magenta?: number | null;
    yellow?: number | null;
  };
  drum?: {
    black?: number | null;
    cyan?: number | null;
    magenta?: number | null;
    yellow?: number | null;
  };
  wasteToner?: number | null;
  status?: string | null;
}

function statusColor(level: number | null | undefined): string {
  if (level == null) return "hsl(var(--muted-foreground))";
  if (level <= 5) return "hsl(var(--destructive))";
  if (level <= 15) return "#f59e0b";
  if (level <= 30) return "#eab308";
  return "#22c55e";
}

function ComponentDot({
  cx, cy, label, level, colorHex,
}: { cx: number; cy: number; label: string; level: number | null | undefined; colorHex?: string }) {
  const fill = colorHex || statusColor(level);
  const isAlert = level != null && level <= 15;
  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip>
        <TooltipTrigger asChild>
          <g className="cursor-pointer">
            {isAlert && (
              <circle cx={cx} cy={cy} r="14" fill={fill} opacity="0.3" className="animate-ping" />
            )}
            <circle cx={cx} cy={cy} r="9" fill={fill} stroke="hsl(var(--background))" strokeWidth="2.5" />
            <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9" fontWeight="bold" fill="white">
              {level != null ? `${level}` : "?"}
            </text>
          </g>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          <div className="font-semibold">{label}</div>
          <div>Livello: {level != null ? `${level}%` : "n/d"}</div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function DigitalTwin3D({ brand, model, toner, drum = {}, wasteToner, status }: DigitalTwin3DProps) {
  const isMultifunction = (model || "").toLowerCase().match(/mfp|wf-c|m\d{4}|c\d{4}|multifunction/);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between flex-wrap gap-2">
          <span className="flex items-center gap-2">
            <Box className="h-5 w-5" />
            Digital Twin
          </span>
          <Badge variant="outline" className="text-xs">
            {brand} {model}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="bg-gradient-to-b from-muted/30 to-muted/10 rounded-lg p-4">
          <svg viewBox="0 0 280 240" className="w-full max-w-sm mx-auto" style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.15))" }}>
            {/* Body — isometric-ish printer */}
            {/* Top tray (output) */}
            <path d="M 50 70 L 230 70 L 250 90 L 30 90 Z" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1.5" />
            {/* Front face */}
            <rect x="30" y="90" width="220" height="110" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" rx="3" />
            {/* Side */}
            <path d="M 250 90 L 250 200 L 230 215 L 230 105 Z" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1.5" />
            {/* Bottom paper tray */}
            <rect x="40" y="200" width="200" height="30" fill="hsl(var(--muted))" stroke="hsl(var(--border))" strokeWidth="1.5" rx="2" />

            {/* Display panel (status) */}
            <rect x="50" y="105" width="60" height="35" rx="3"
              fill={status === "error" ? "hsl(var(--destructive))" : status === "warning" ? "#f59e0b" : "#22c55e"}
              opacity="0.9" />
            <text x="80" y="127" textAnchor="middle" fontSize="9" fontWeight="bold" fill="white">
              {status === "error" ? "ERRORE" : status === "warning" ? "AVVISO" : "OK"}
            </text>

            {/* MFP scanner top */}
            {isMultifunction && (
              <rect x="50" y="40" width="180" height="30" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" rx="3" />
            )}
            {isMultifunction && <text x="140" y="58" textAnchor="middle" fontSize="9" fill="hsl(var(--muted-foreground))">SCANNER</text>}

            {/* Toner cartridges row */}
            <text x="140" y="160" textAnchor="middle" fontSize="9" fill="hsl(var(--muted-foreground))" fontWeight="600">TONER</text>
            <ComponentDot cx={140} cy={175} label="Toner Nero" level={toner.black} colorHex="#1f2937" />
            {toner.cyan != null && <ComponentDot cx={165} cy={175} label="Toner Cyan" level={toner.cyan} colorHex="#06b6d4" />}
            {toner.magenta != null && <ComponentDot cx={185} cy={175} label="Toner Magenta" level={toner.magenta} colorHex="#ec4899" />}
            {toner.yellow != null && <ComponentDot cx={205} cy={175} label="Toner Giallo" level={toner.yellow} colorHex="#eab308" />}

            {/* Drum row */}
            {(drum.black != null || drum.cyan != null) && (
              <>
                <text x="80" y="160" textAnchor="middle" fontSize="8" fill="hsl(var(--muted-foreground))">DRUM</text>
                <ComponentDot cx={80} cy={175} label="Drum" level={drum.black ?? drum.cyan} />
              </>
            )}

            {/* Waste toner */}
            {wasteToner != null && (
              <>
                <text x="40" y="220" fontSize="8" fill="hsl(var(--muted-foreground))">VASCH.</text>
                <ComponentDot cx={50} cy={215} label="Vaschetta recupero" level={wasteToner} />
              </>
            )}

            {/* Paper tray indicator */}
            <text x="240" y="220" textAnchor="end" fontSize="8" fill="hsl(var(--muted-foreground))">CASSETTO</text>
          </svg>

          {/* Legend */}
          <div className="mt-3 flex justify-center gap-3 text-[10px] text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#22c55e" }} /> OK
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#eab308" }} /> &lt;30%
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#f59e0b" }} /> &lt;15%
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-destructive" /> Critico
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground text-center mt-2 italic flex items-center justify-center gap-1">
            <Info className="h-3 w-3" />
            Passa il mouse sui componenti per i dettagli
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
