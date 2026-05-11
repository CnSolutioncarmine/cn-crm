import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Printer, AlertTriangle, CheckCircle2, Info } from "lucide-react";

/**
 * Pagina pubblica accessibile da QR scan mobile (no auth).
 * Mostra info essenziali e stato live del dispositivo.
 * Path: /ar/device/:id
 */
export default function PublicARDevice() {
  const { id } = useParams<{ id: string }>();

  // Log accesso (best-effort, non blocca)
  useEffect(() => {
    if (!id) return;
    supabase.from("device_ar_access_log").insert({
      mps_device_id: id,
      user_agent: navigator.userAgent,
    }).then(() => {});
  }, [id]);

  const { data: device, isLoading } = useQuery({
    queryKey: ["public-ar-device", id],
    queryFn: async () => {
      if (!id) return null;
      // Read from cache table that has anon-readable policies (or fall back to readings)
      const { data: reading } = await supabase
        .from("agent_readings_history")
        .select("*")
        .eq("mps_device_id", id)
        .order("reading_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return reading;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const tonerLevels = [
    { name: "Nero", value: device?.toner_black, color: "#1f2937" },
    { name: "Cyan", value: device?.toner_cyan, color: "#06b6d4" },
    { name: "Magenta", value: device?.toner_magenta, color: "#ec4899" },
    { name: "Giallo", value: device?.toner_yellow, color: "#eab308" },
  ].filter((t) => t.value != null);

  const minLevel = Math.min(...tonerLevels.map((t) => t.value || 100));
  const isAlert = minLevel <= 15;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary/10 p-4">
      <div className="max-w-md mx-auto pt-8">
        <div className="text-center mb-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-2">
            <Printer className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-xl font-bold">Stato Dispositivo</h1>
          <p className="text-xs text-muted-foreground">Powered by CN Solution</p>
        </div>

        {!device ? (
          <Card>
            <CardContent className="pt-6 text-center text-muted-foreground">
              <Info className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Dispositivo non trovato o senza letture recenti.</p>
              <p className="text-xs mt-2 font-mono">ID: {id}</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between">
                <span className="text-base">S/N {device.serial_number || "—"}</span>
                {isAlert ? (
                  <Badge variant="destructive">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    Avviso
                  </Badge>
                ) : (
                  <Badge className="bg-green-600 text-white">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    OK
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Toner */}
              {tonerLevels.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-muted-foreground mb-2">LIVELLI TONER</div>
                  <div className="space-y-2">
                    {tonerLevels.map((t) => (
                      <div key={t.name} className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                        <div className="text-xs w-16">{t.name}</div>
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full ${(t.value ?? 0) <= 15 ? "bg-destructive" : "bg-primary"}`}
                            style={{ width: `${Math.max(t.value || 0, 3)}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono w-10 text-right">{t.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Counters */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t">
                <div>
                  <div className="text-xs text-muted-foreground">Contatore B/N</div>
                  <div className="text-lg font-bold">{(device.counter_mono || 0).toLocaleString("it-IT")}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Contatore Colore</div>
                  <div className="text-lg font-bold">{(device.counter_color || 0).toLocaleString("it-IT")}</div>
                </div>
              </div>

              {/* Status */}
              {device.device_status && (
                <div className="pt-2 border-t text-xs">
                  <span className="text-muted-foreground">Stato: </span>
                  <span className="font-medium capitalize">{device.device_status}</span>
                </div>
              )}

              <div className="text-[10px] text-muted-foreground text-center pt-2 border-t">
                Ultimo aggiornamento: {device.reading_at ? new Date(device.reading_at).toLocaleString("it-IT") : "—"}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="mt-6 text-center">
          <a
            href="https://portale.cnsolution.it"
            className="inline-block text-xs text-primary hover:underline"
          >
            Apri il portale completo →
          </a>
        </div>
      </div>
    </div>
  );
}
