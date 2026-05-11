import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCalculateMaterialConsumption, type MaterialConsumptionPrediction } from "@/hooks/usePMKits";
import { Package, AlertTriangle, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface TicketMaterialConsumptionProps {
  machineId?: string;
  machineBrand?: string;
  machineModel?: string;
  currentCounterBw?: number;
  currentCounterColor?: number;
  lastReadingDate?: string | null;
}

const STATUS_CONFIG = {
  ok: {
    label: "OK",
    icon: CheckCircle,
    color: "bg-green-100 text-green-800 border-green-300",
  },
  warning: {
    label: "Attenzione",
    icon: AlertTriangle,
    color: "bg-yellow-100 text-yellow-800 border-yellow-300",
  },
  critical: {
    label: "Critico",
    icon: AlertCircle,
    color: "bg-red-100 text-red-800 border-red-300",
  },
};

const CATEGORY_LABELS: Record<string, string> = {
  developer: "Developer",
  fuser: "Fusore",
  roller: "Roller",
  tbu: "TBU",
  epu: "EPU",
  filter: "Filtro",
  motor: "Motore",
  pm: "PM Kit",
  drum: "Tamburo",
  belt: "Cinghia",
  waste: "Vaschetta",
};

export function TicketMaterialConsumption({
  machineId,
  machineBrand,
  machineModel,
  currentCounterBw = 0,
  currentCounterColor = 0,
  lastReadingDate,
}: TicketMaterialConsumptionProps) {
  const { predictions, isLoading } = useCalculateMaterialConsumption(
    machineId,
    machineBrand,
    machineModel,
    currentCounterBw,
    currentCounterColor,
    lastReadingDate
  );

  if (!machineModel || !machineBrand) {
    return null;
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4" />
            Stato Materiali di Consumo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (predictions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4" />
            Stato Materiali di Consumo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-4">
            Nessun ricambio configurato per {machineBrand} {machineModel}
          </p>
          <p className="text-center text-xs text-muted-foreground">
            Configura i ricambi in Materiali → PM-KIT → Associazioni
          </p>
        </CardContent>
      </Card>
    );
  }

  // Calcola sommario
  const criticalCount = predictions.filter(p => p.status === 'critical').length;
  const warningCount = predictions.filter(p => p.status === 'warning').length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4" />
            Stato Materiali di Consumo
          </CardTitle>
          <div className="flex gap-2">
            {criticalCount > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertCircle className="h-3 w-3" />
                {criticalCount} critico
              </Badge>
            )}
            {warningCount > 0 && (
              <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-300 gap-1">
                <AlertTriangle className="h-3 w-3" />
                {warningCount} attenzione
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Materiale</TableHead>
              <TableHead>Codice</TableHead>
              <TableHead className="text-center">Stato</TableHead>
              <TableHead className="text-right">Copie Rimaste</TableHead>
              <TableHead className="text-right">Data Fine Vita</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {predictions.map((prediction) => {
              const statusConfig = STATUS_CONFIG[prediction.status];
              const StatusIcon = statusConfig.icon;
              
              return (
                <TableRow key={prediction.kitId}>
                  <TableCell>
                    <div>
                      <span className="font-medium">
                        {CATEGORY_LABELS[prediction.category] || prediction.category}
                      </span>
                      <span className="block text-xs text-muted-foreground truncate max-w-[200px]">
                        {prediction.materialName}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                      {prediction.materialCode || prediction.kitCode}
                    </code>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge 
                      variant="outline" 
                      className={`gap-1 ${statusConfig.color}`}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {prediction.estimatedDaysRemaining <= 7 
                        ? `${prediction.estimatedDaysRemaining}g`
                        : prediction.estimatedDaysRemaining <= 30
                          ? `${Math.ceil(prediction.estimatedDaysRemaining / 7)}sett`
                          : `${Math.ceil(prediction.estimatedDaysRemaining / 30)}m`
                      }
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {prediction.remainingCopies.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={prediction.status === 'critical' ? 'text-destructive font-medium' : ''}>
                      {format(prediction.estimatedReplacementDate, "d MMM yyyy", { locale: it })}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <div className="mt-4 p-3 bg-muted/50 rounded-lg">
          <p className="text-xs text-muted-foreground">
            <strong>Nota:</strong> Le date sono stimate in base al volume medio di stampa giornaliero calcolato dalle letture contatori. 
            Le previsioni assumono un utilizzo costante della macchina.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
