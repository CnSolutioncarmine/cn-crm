import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Warehouse, AlertTriangle, Package, ArrowRight } from "lucide-react";
import { useMagazzinoData } from "@/hooks/useMagazzinoData";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

export function WarehouseWidget() {
  const navigate = useNavigate();
  const { stats, lowStockAlerts, isLoading } = useMagazzinoData();

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Warehouse className="w-4 h-4" />
            Magazzino
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-2">
            <div className="h-8 bg-muted rounded w-1/2" />
            <div className="h-4 bg-muted rounded w-3/4" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Warehouse className="w-4 h-4" />
            Magazzino
          </CardTitle>
          {stats.lowStockCount > 0 && (
            <Badge variant="destructive" className="text-xs">
              {stats.lowStockCount} alert
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="text-center p-2 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-foreground">{stats.totalWarehouses}</div>
            <div className="text-xs text-muted-foreground">Magazzini</div>
          </div>
          <div className="text-center p-2 bg-muted/50 rounded-lg">
            <div className="text-2xl font-bold text-foreground">{stats.totalItems}</div>
            <div className="text-xs text-muted-foreground">Articoli</div>
          </div>
        </div>

        {lowStockAlerts.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-xs font-medium text-destructive">
              <AlertTriangle className="w-3 h-3" />
              Sotto scorta
            </div>
            {lowStockAlerts.slice(0, 2).map((alert: any) => (
              <div 
                key={alert.id} 
                className="flex items-center justify-between text-xs bg-destructive/10 p-2 rounded"
              >
                <span className="truncate flex-1">{alert.consumables?.name}</span>
                <Badge variant="outline" className="text-destructive text-[10px]">
                  {alert.quantity}/{alert.min_quantity}
                </Badge>
              </div>
            ))}
          </div>
        )}

        <Button 
          variant="ghost" 
          size="sm" 
          className="w-full text-xs"
          onClick={() => navigate('/magazzino')}
        >
          Vai al Magazzino
          <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      </CardContent>
    </Card>
  );
}
