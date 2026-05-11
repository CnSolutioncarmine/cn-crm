import { PricingAnalyticsDashboard } from "@/components/analytics/PricingAnalyticsDashboard";

export default function EcommercePricingIntelligence() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pricing Intelligence</h1>
        <p className="text-muted-foreground">Monitora margini, analizza prezzi e gestisci scaglioni automatici</p>
      </div>
      <PricingAnalyticsDashboard />
    </div>
  );
}
