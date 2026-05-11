import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PricingKPICards } from "./PricingKPICards";
import { MarginDistributionChart } from "./MarginDistributionChart";
import { CriticalProductsTable } from "./CriticalProductsTable";
import { WeeklyPriceTrendChart } from "./WeeklyPriceTrendChart";
import { BulkPricingDialog } from "../products/BulkPricingDialog";
import { RefreshCw, Zap, Clock, Settings } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { TieredPricingRulesManager } from "@/components/ecommerce/TieredPricingRulesManager";

export function PricingAnalyticsDashboard() {
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["pricing-analytics-summary"] });
    queryClient.invalidateQueries({ queryKey: ["margin-distribution"] });
    queryClient.invalidateQueries({ queryKey: ["critical-products"] });
    queryClient.invalidateQueries({ queryKey: ["weekly-price-trends"] });
    toast({
      title: "Dati aggiornati",
      description: "Le statistiche sono state ricaricate.",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header con Quick Actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Pricing Intelligence</h2>
          <p className="text-sm text-muted-foreground">
            Monitora margini, identifica criticità e ottimizza i prezzi
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Aggiorna
          </Button>
          <Button size="sm" onClick={() => setBulkDialogOpen(true)}>
            <Zap className="w-4 h-4 mr-2" />
            Ottimizza Prezzi
          </Button>
        </div>
      </div>

      {/* Automation Status Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">Aggiornamento Automatico</p>
                <p className="text-sm text-muted-foreground">
                  Ogni domenica alle 02:00 - Margine minimo 10%
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="border-primary text-primary">
                <div className="w-2 h-2 rounded-full bg-primary mr-1.5 animate-pulse" />
                Attivo
              </Badge>
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <PricingKPICards />

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MarginDistributionChart />
        <WeeklyPriceTrendChart />
      </div>

      {/* Critical Products Table */}
      <CriticalProductsTable />

      {/* Tiered Pricing Rules */}
      <TieredPricingRulesManager />

      {/* Bulk Pricing Dialog */}
      <BulkPricingDialog
        open={bulkDialogOpen}
        onOpenChange={setBulkDialogOpen}
        triggerButton={false}
      />
    </div>
  );
}
