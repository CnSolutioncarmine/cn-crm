import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Copy, ExternalLink, CheckCircle2 } from "lucide-react";
import { useUpdateEcommerceSettings, type EcommerceSettings } from "@/hooks/useEcommerceSettings";
import { toast } from "sonner";

interface EcommercePixelSettingsProps {
  settings: EcommerceSettings;
}

export function EcommercePixelSettings({ settings }: EcommercePixelSettingsProps) {
  const updateSettings = useUpdateEcommerceSettings();
  const [fbPixelId, setFbPixelId] = useState(settings.fb_pixel_id || "");
  const [fbAccessToken, setFbAccessToken] = useState(settings.fb_access_token || "");
  const [tiktokPixelId, setTiktokPixelId] = useState(settings.tiktok_pixel_id || "");
  const [tiktokAccessToken, setTiktokAccessToken] = useState(settings.tiktok_access_token || "");
  const [feedEnabled, setFeedEnabled] = useState(settings.feed_enabled || false);

  const feedUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/product-feed?company_id=${settings.company_id}`;
  const fbFeedUrl = `${feedUrl}&platform=facebook&format=xml`;
  const ttFeedUrl = `${feedUrl}&platform=tiktok&format=xml`;
  const csvFeedUrl = `${feedUrl}&platform=facebook&format=csv`;

  const handleSave = () => {
    updateSettings.mutate({
      id: settings.id,
      fb_pixel_id: fbPixelId || null,
      fb_access_token: fbAccessToken || null,
      tiktok_pixel_id: tiktokPixelId || null,
      tiktok_access_token: tiktokAccessToken || null,
      feed_enabled: feedEnabled,
    } as any);
  };

  const copyUrl = (url: string, label: string) => {
    navigator.clipboard.writeText(url);
    toast.success(`URL ${label} copiato!`);
  };

  return (
    <div className="space-y-6">
      {/* Facebook Pixel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <div className="w-6 h-6 bg-primary rounded flex items-center justify-center text-primary-foreground text-xs font-bold">f</div>
            Facebook Pixel & Conversions API
          </CardTitle>
          <CardDescription>
            Traccia eventi e sincronizza il catalogo con Facebook/Meta Shop
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Facebook Pixel ID</Label>
              <Input
                placeholder="123456789012345"
                value={fbPixelId}
                onChange={(e) => setFbPixelId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Lo trovi in Events Manager → Origini dei dati → Pixel
              </p>
            </div>
            <div className="space-y-2">
              <Label>Access Token (Conversions API)</Label>
              <Input
                type="password"
                placeholder="EAAxxxxxxxxx..."
                value={fbAccessToken}
                onChange={(e) => setFbAccessToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Events Manager → Impostazioni → Genera token di accesso
              </p>
            </div>
          </div>
          {fbPixelId && (
            <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary" />
              <span className="text-sm text-primary">Pixel configurato — eventi: PageView, ViewContent, AddToCart, Purchase</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* TikTok Pixel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <div className="w-6 h-6 bg-foreground rounded flex items-center justify-center text-background text-xs font-bold">♪</div>
            TikTok Pixel & Events API
          </CardTitle>
          <CardDescription>
            Traccia eventi e sincronizza il catalogo con TikTok Shop
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>TikTok Pixel ID</Label>
              <Input
                placeholder="CXXXXXXXXXXXXXXXXX"
                value={tiktokPixelId}
                onChange={(e) => setTiktokPixelId(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                TikTok Ads Manager → Assets → Events → Web Events
              </p>
            </div>
            <div className="space-y-2">
              <Label>Access Token (Events API)</Label>
              <Input
                type="password"
                placeholder="Token di accesso server-side"
                value={tiktokAccessToken}
                onChange={(e) => setTiktokAccessToken(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                TikTok for Business → My Apps → Access Token
              </p>
            </div>
          </div>
          {tiktokPixelId && (
            <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-primary" />
              <span className="text-sm text-primary">Pixel configurato — eventi: Pageview, ViewContent, AddToCart, CompletePayment</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Product Feed */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Product Feed (Catalogo Prodotti)</CardTitle>
          <CardDescription>
            URL dei feed XML/CSV da inserire in Facebook Commerce Manager e TikTok Catalog Manager
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Abilita Product Feed</Label>
              <p className="text-xs text-muted-foreground">I feed saranno accessibili pubblicamente per la sincronizzazione</p>
            </div>
            <Switch checked={feedEnabled} onCheckedChange={setFeedEnabled} />
          </div>

          {feedEnabled && (
            <div className="space-y-3 pt-2">
              <FeedUrlRow label="Facebook XML Feed" url={fbFeedUrl} onCopy={copyUrl} />
              <FeedUrlRow label="TikTok XML Feed" url={ttFeedUrl} onCopy={copyUrl} />
              <FeedUrlRow label="CSV Feed (universale)" url={csvFeedUrl} onCopy={copyUrl} />

              <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-2">
                <p className="font-medium">Come configurare:</p>
                <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                  <li><strong>Facebook:</strong> Commerce Manager → Catalogo → Origini dei dati → Aggiungi feed → URL pianificato → incolla l'URL XML Facebook</li>
                  <li><strong>TikTok:</strong> TikTok Shop → Catalogo → Aggiungi prodotti → Feed file → URL → incolla l'URL XML TikTok</li>
                  <li>Imposta aggiornamento automatico ogni 24h</li>
                </ol>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={updateSettings.isPending}>
          {updateSettings.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Salvataggio...
            </>
          ) : (
            "Salva Impostazioni Pixel & Feed"
          )}
        </Button>
      </div>
    </div>
  );
}

function FeedUrlRow({ label, url, onCopy }: { label: string; url: string; onCopy: (url: string, label: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Badge variant="outline" className="shrink-0 text-xs">{label}</Badge>
      <Input value={url} readOnly className="text-xs font-mono" />
      <Button variant="outline" size="icon" onClick={() => onCopy(url, label)}>
        <Copy className="w-4 h-4" />
      </Button>
      <Button variant="outline" size="icon" asChild>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="w-4 h-4" />
        </a>
      </Button>
    </div>
  );
}
