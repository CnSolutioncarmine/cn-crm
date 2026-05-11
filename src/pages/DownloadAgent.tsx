
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Download, Monitor, Shield, Zap, Loader2, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AgentVersion {
  version: string;
  download_url: string | null;
  release_notes: string | null;
  created_at: string;
  file_size_bytes: number | null;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function DownloadAgent() {
  const [latest, setLatest] = useState<AgentVersion | null>(null);
  const [changelog, setChangelog] = useState<AgentVersion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase
        .from("agent_versions")
        .select("version, download_url, release_notes, created_at, file_size_bytes")
        .eq("channel", "stable")
        .eq("is_latest", true)
        .maybeSingle(),
      supabase
        .from("agent_versions")
        .select("version, download_url, release_notes, created_at, file_size_bytes")
        .eq("channel", "stable")
        .order("created_at", { ascending: false })
        .limit(10),
    ]).then(([latestRes, changelogRes]) => {
      setLatest(latestRes.data);
      setChangelog(changelogRes.data ?? []);
      setLoading(false);
    });
  }, []);

  const downloadUrl = latest?.download_url
    ?? `${SUPABASE_URL}/storage/v1/object/public/agent-releases/CN-Agent-Setup-latest.exe`;

  const fileSize = latest?.file_size_bytes
    ? `${(latest.file_size_bytes / 1024 / 1024).toFixed(0)} MB`
    : "~110 MB";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Hero */}
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="inline-flex items-center gap-2 bg-primary/20 text-primary px-4 py-1.5 rounded-full text-sm font-medium mb-6">
          <Monitor className="h-4 w-4" />
          CN Agent — Monitoraggio Stampanti
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          Scarica CN Agent
        </h1>
        <p className="text-lg text-slate-300 max-w-2xl mx-auto mb-8">
          Installa l'agent sul PC della rete del cliente per monitorare automaticamente
          tutte le stampanti via SNMP. Zero configurazione richiesta.
        </p>

        {/* Download Button */}
        <Card className="max-w-md mx-auto bg-white/10 border-white/20 backdrop-blur">
          <CardContent className="p-6">
            {loading ? (
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            ) : (
              <>
                <Button size="lg" className="w-full text-lg py-6" asChild>
                  <a href={downloadUrl} download>
                    <Download className="h-5 w-5 mr-2" />
                    Scarica per Windows ({fileSize})
                  </a>
                </Button>
                {latest && (
                  <p className="text-xs text-slate-400 mt-3">
                    Versione {latest.version} • {new Date(latest.created_at).toLocaleDateString("it-IT")}
                  </p>
                )}
                <p className="text-xs text-slate-500 mt-1">
                  Windows 10/11 • 64-bit • Nessun prerequisito
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Features */}
      <div className="max-w-4xl mx-auto px-4 pb-16">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: Zap,
              title: "Plug & Play",
              desc: "Estrai, avvia, inserisci il codice di attivazione. L'agent è operativo in 30 secondi.",
            },
            {
              icon: Shield,
              title: "Sicuro",
              desc: "Comunicazione cifrata HTTPS/MQTT. Nessuna porta in ingresso aperta. Solo traffico SNMP in uscita.",
            },
            {
              icon: Monitor,
              title: "Monitoraggio Completo",
              desc: "Toner, contatori, stato dispositivo, drum. Tutto inviato automaticamente al pannello.",
            },
          ].map((f) => (
            <Card key={f.title} className="bg-white/5 border-white/10">
              <CardContent className="p-6 text-center">
                <f.icon className="h-8 w-8 text-primary mx-auto mb-3" />
                <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-slate-400">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Steps */}
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-center mb-8">Come funziona</h2>
          <div className="space-y-4 max-w-lg mx-auto">
            {[
              "Scarica e avvia CN Agent",
              "Inserisci il codice di attivazione fornito dal tuo amministratore",
              "L'agent scansiona la rete e inizia il monitoraggio automatico",
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-bold">
                  {i + 1}
                </div>
                <p className="text-slate-300 pt-1">{step}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Changelog */}
        {changelog.length > 0 && (
          <div className="mt-16">
            <div className="flex items-center justify-center gap-2 mb-8">
              <History className="h-5 w-5 text-primary" />
              <h2 className="text-2xl font-bold text-center">Changelog</h2>
            </div>
            <div className="max-w-2xl mx-auto space-y-4">
              {changelog.map((v, i) => (
                <div
                  key={v.version}
                  className="relative pl-8 border-l-2 border-white/10"
                >
                  <div className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-baseline gap-3 mb-1">
                    <span className="font-mono font-bold text-lg">
                      v{v.version}
                    </span>
                    <span className="text-xs text-slate-500">
                      {new Date(v.created_at).toLocaleDateString("it-IT", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                    {i === 0 && (
                      <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full font-medium">
                        Ultima
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-400">
                    {v.release_notes || "Aggiornamento di manutenzione."}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-12 text-center text-sm text-slate-500">
          <p>© {new Date().getFullYear()} CN Solution — Tutti i diritti riservati</p>
        </div>
      </div>
    </div>
  );
}
