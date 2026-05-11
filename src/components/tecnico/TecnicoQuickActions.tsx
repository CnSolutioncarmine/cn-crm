import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Paperclip, Gauge, Package, ChevronRight, History, Wrench } from "lucide-react";

interface TecnicoQuickActionsProps {
  hasMachine: boolean;
  onOpenAttachments: () => void;
  onOpenMeterReading: () => void;
  onOpenMaterialStatus: () => void;
  onOpenPartsHistory: () => void;
}

export function TecnicoQuickActions({
  hasMachine,
  onOpenAttachments,
  onOpenMeterReading,
  onOpenMaterialStatus,
  onOpenPartsHistory,
}: TecnicoQuickActionsProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Azioni Rapide</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Foto e Allegati */}
        <Button
          variant="outline"
          className="w-full justify-between h-14"
          onClick={onOpenAttachments}
        >
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <Paperclip className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="font-medium">Foto e Allegati</span>
          </div>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </Button>

        {/* Registra Lettura Contatori - solo se c'è macchina */}
        {hasMachine && (
          <Button
            variant="outline"
            className="w-full justify-between h-14"
            onClick={onOpenMeterReading}
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Gauge className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <span className="font-medium">Registra Lettura Contatori</span>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Button>
        )}

        {/* Stato Materiali di Consumo - solo se c'è macchina */}
        {hasMachine && (
          <Button
            variant="outline"
            className="w-full justify-between h-14"
            onClick={onOpenMaterialStatus}
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <Package className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <span className="font-medium">Stato Materiali di Consumo</span>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Button>
        )}

        {/* Storico Ricambi Sostituiti - solo se c'è macchina */}
        {hasMachine && (
          <Button
            variant="outline"
            className="w-full justify-between h-14"
            onClick={onOpenPartsHistory}
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <History className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <span className="font-medium">Storico Ricambi Sostituiti</span>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
