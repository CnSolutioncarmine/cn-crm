import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Loader2, Store, Percent, Truck, CreditCard, Server, ShoppingCart, BarChart3, Ticket, Megaphone } from "lucide-react";
import { useEcommerceSettingsWithDefault } from "@/hooks/useEcommerceSettings";
import { EcommerceGeneralSettings } from "./EcommerceGeneralSettings";
import { EcommerceMarkupSettings } from "./EcommerceMarkupSettings";
import { EcommerceShippingSettings } from "./EcommerceShippingSettings";
import { EcommercePaymentSettings } from "./EcommercePaymentSettings";
import { EcommerceFtpSettings } from "./EcommerceFtpSettings";
import { EcommerceAttributeSyncStatus } from "./EcommerceAttributeSyncStatus";
import { EcommerceSearchAnalytics } from "./EcommerceSearchAnalytics";
import { EcommerceCouponManager } from "./EcommerceCouponManager";
import { EcommercePixelSettings } from "./EcommercePixelSettings";

export function EcommerceSettingsTab() {
  const { settings, isLoading, initializeSettings, isInitializing } = useEcommerceSettingsWithDefault();
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    if (!isLoading && !settings && !hasInitialized && !isInitializing) {
      setHasInitialized(true);
      initializeSettings();
    }
  }, [isLoading, settings, hasInitialized, isInitializing, initializeSettings]);

  if (isLoading || isInitializing) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!settings) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            E-Commerce
          </CardTitle>
          <CardDescription>
            Configura le impostazioni per il tuo negozio online
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={initializeSettings} disabled={isInitializing}>
            {isInitializing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Inizializzazione...
              </>
            ) : (
              "Inizializza Impostazioni E-Commerce"
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Impostazioni E-Commerce
          </CardTitle>
          <CardDescription>
            Configura markup, spedizioni, pagamenti e sincronizzazione prodotti
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="generale" className="w-full">
            <TabsList className="grid w-full grid-cols-8 mb-6">
              <TabsTrigger value="generale" className="flex items-center gap-2 text-xs sm:text-sm">
                <Store className="w-4 h-4" />
                <span className="hidden sm:inline">Generale</span>
              </TabsTrigger>
              <TabsTrigger value="markup" className="flex items-center gap-2 text-xs sm:text-sm">
                <Percent className="w-4 h-4" />
                <span className="hidden sm:inline">Markup</span>
              </TabsTrigger>
              <TabsTrigger value="spedizioni" className="flex items-center gap-2 text-xs sm:text-sm">
                <Truck className="w-4 h-4" />
                <span className="hidden sm:inline">Spedizioni</span>
              </TabsTrigger>
              <TabsTrigger value="pagamenti" className="flex items-center gap-2 text-xs sm:text-sm">
                <CreditCard className="w-4 h-4" />
                <span className="hidden sm:inline">Pagamenti</span>
              </TabsTrigger>
              <TabsTrigger value="ftp" className="flex items-center gap-2 text-xs sm:text-sm">
                <Server className="w-4 h-4" />
                <span className="hidden sm:inline">FTP</span>
              </TabsTrigger>
              <TabsTrigger value="analytics" className="flex items-center gap-2 text-xs sm:text-sm">
                <BarChart3 className="w-4 h-4" />
                <span className="hidden sm:inline">Analytics</span>
              </TabsTrigger>
              <TabsTrigger value="coupon" className="flex items-center gap-2 text-xs sm:text-sm">
                <Ticket className="w-4 h-4" />
                <span className="hidden sm:inline">Coupon</span>
              </TabsTrigger>
              <TabsTrigger value="pixel" className="flex items-center gap-2 text-xs sm:text-sm">
                <Megaphone className="w-4 h-4" />
                <span className="hidden sm:inline">Pixel & Feed</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="generale">
              <EcommerceGeneralSettings settings={settings} />
            </TabsContent>

            <TabsContent value="markup">
              <EcommerceMarkupSettings settings={settings} />
            </TabsContent>

            <TabsContent value="spedizioni">
              <EcommerceShippingSettings settings={settings} />
            </TabsContent>

            <TabsContent value="pagamenti">
              <EcommercePaymentSettings settings={settings} />
            </TabsContent>

            <TabsContent value="ftp">
              <EcommerceFtpSettings />
              <div className="mt-6">
                <EcommerceAttributeSyncStatus />
              </div>
            </TabsContent>

            <TabsContent value="analytics">
              <EcommerceSearchAnalytics companyId={settings.company_id} />
            </TabsContent>

            <TabsContent value="coupon">
              <EcommerceCouponManager companyId={settings.company_id} />
            </TabsContent>

            <TabsContent value="pixel">
              <EcommercePixelSettings settings={settings} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
