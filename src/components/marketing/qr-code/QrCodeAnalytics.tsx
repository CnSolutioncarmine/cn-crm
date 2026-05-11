import { useMemo } from "react";
import { useQrCodeScans, type QrCode } from "@/hooks/useQrCodes";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Eye } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface Props { qr: QrCode | null; }

export function QrCodeAnalytics({ qr }: Props) {
  const { data: scans = [], isLoading } = useQrCodeScans(qr?.id || null);

  const dailyData = useMemo(() => {
    const map = new Map<string, number>();
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      map.set(format(d, "yyyy-MM-dd"), 0);
    }
    scans.forEach((s: any) => {
      const k = format(new Date(s.scanned_at), "yyyy-MM-dd");
      if (map.has(k)) map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries());
  }, [scans]);

  const max = Math.max(1, ...dailyData.map(([, v]) => v));

  if (!qr) return null;
  if (!qr.is_dynamic) {
    return (
      <Card className="p-6 text-center text-sm text-muted-foreground">
        I QR statici non tracciano le scansioni.
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold">Scansioni ultimi 30 giorni</h4>
          <span className="text-xs text-muted-foreground">Totale: {qr.scan_count}</span>
        </div>
        <div className="flex items-end gap-1 h-32">
          {dailyData.map(([day, val]) => (
            <div
              key={day}
              className="flex-1 bg-primary/70 rounded-t hover:bg-primary transition-colors relative group"
              style={{ height: `${(val / max) * 100}%`, minHeight: 2 }}
              title={`${day}: ${val}`}
            />
          ))}
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-muted-foreground">
          <span>{format(new Date(dailyData[0][0]), "d MMM", { locale: it })}</span>
          <span>{format(new Date(dailyData[dailyData.length - 1][0]), "d MMM", { locale: it })}</span>
        </div>
      </Card>

      <Card className="p-4">
        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Eye className="w-4 h-4" /> Ultime scansioni
        </h4>
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : scans.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Nessuna scansione ancora</p>
        ) : (
          <ScrollArea className="h-64">
            <div className="space-y-2">
              {scans.slice(0, 50).map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1.5 border-b last:border-0">
                  <span>{format(new Date(s.scanned_at), "d MMM yyyy HH:mm", { locale: it })}</span>
                  <span className="text-muted-foreground truncate max-w-[200px]">
                    {s.country || "?"} · {s.user_agent?.split(" ")[0] || "Browser"}
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </Card>
    </div>
  );
}