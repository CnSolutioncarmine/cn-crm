import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Download, CheckCircle2, AlertTriangle, Server, Network, KeyRound, Search, ShieldCheck, Wrench } from "lucide-react";

const PDF_URL = "/docs/CN-Agent-QuickStart.pdf";
const DOWNLOAD_PAGE = "https://crmcnsolution.lovable.app/download-agent";

export default function AgentInstallDocs() {
  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      <header className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">v5.6.0</Badge>
            <Badge variant="outline">Quick Start</Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">CN Agent — Guida Installazione</h1>
          <p className="text-muted-foreground mt-2">
            Documento di riferimento per il tecnico installatore. Tempo stimato: <strong>10–15 minuti</strong>.
          </p>
        </div>
        <Button asChild size="lg" className="shrink-0">
          <a href={PDF_URL} download>
            <Download className="mr-2 h-4 w-4" />
            Scarica PDF stampabile
          </a>
        </Button>
      </header>

      {/* Prerequisites */}
      <Card className="p-6 mb-8 border-primary/20">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Prerequisiti</h2>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {[
            { icon: Server, t: "PC Windows", d: "Windows 10 / 11 / Server 2016+ (64-bit), 100 MB liberi" },
            { icon: KeyRound, t: "Account", d: "Diritti amministratore locali sul PC dove si installa" },
            { icon: Network, t: "Rete", d: "Stessa LAN delle stampanti (no VLAN segmentate)" },
            { icon: Network, t: "Porte uscita", d: "443/TCP verso *.lovable.app, *.supabase.co · 8883/TCP HiveMQ" },
            { icon: Network, t: "Porte LAN", d: "161/UDP (SNMP) verso stampanti, 80/443/TCP scraping panel" },
            { icon: KeyRound, t: "Codice attivazione", d: "8 caratteri, generato dall'admin sul CRM (validità 24h)" },
          ].map((p) => (
            <div key={p.t} className="flex gap-3 items-start">
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">{p.t}</p>
                <p className="text-sm text-muted-foreground">{p.d}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Steps */}
      <h2 className="text-2xl font-bold mb-4">Installazione in 5 passi</h2>
      <div className="space-y-4 mb-10">
        <Step n={1} title="Generazione codice attivazione (lato CRM)" icon={KeyRound}>
          <p>
            L'amministratore accede al CRM &gt; <strong>Impostazioni &gt; Agent</strong> &gt; <strong>Nuovo Agent</strong>.
            Compila azienda di destinazione e clicca <strong>Genera codice</strong>.
          </p>
          <p>
            Annota il codice di 8 caratteri (es. <code className="bg-muted px-1.5 py-0.5 rounded text-sm">A7K9-X3M2</code>)
            e comunicalo al tecnico. Il codice scade dopo 24 ore o al primo utilizzo.
          </p>
        </Step>

        <Step n={2} title="Download e installazione" icon={Download}>
          <p>Sul PC del cliente, apri il browser e vai su:</p>
          <a href={DOWNLOAD_PAGE} target="_blank" rel="noreferrer"
             className="block bg-muted px-3 py-2 rounded font-mono text-sm text-primary hover:underline">
            {DOWNLOAD_PAGE}
          </a>
          <p>
            Scarica <strong>CN-Agent-Setup-latest.exe</strong>. Esegui come amministratore
            (tasto destro &gt; <em>Esegui come amministratore</em>).
          </p>
          <div className="bg-muted border border-border rounded p-3 flex gap-2">
            <AlertTriangle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              Se compare l'avviso SmartScreen, clicca <strong>Ulteriori informazioni &gt; Esegui comunque</strong>
              (l'eseguibile non è ancora firmato digitalmente).
            </p>
          </div>
          <div className="text-sm space-y-1 text-muted-foreground">
            <p>L'installer crea automaticamente:</p>
            <ul className="list-disc list-inside ml-2 space-y-0.5">
              <li>servizio Windows <code className="bg-muted px-1 rounded">CNAgent</code> con auto-restart (NSSM)</li>
              <li>cartella <code className="bg-muted px-1 rounded">C:\CN-Agent</code> (junction)</li>
              <li>web admin su <code className="bg-muted px-1 rounded">http://localhost:17001</code></li>
            </ul>
          </div>
        </Step>

        <Step n={3} title="Attivazione" icon={KeyRound}>
          <p>
            Apri il browser e vai su <code className="bg-muted px-1.5 py-0.5 rounded text-sm">http://localhost:17001</code>.
            Inserisci il codice di attivazione di 8 caratteri ricevuto al passo 1.
          </p>
          <p>
            L'agent si registra al CRM e riceve la configurazione (subnet da scansionare, intervalli, OID).
          </p>
          <p className="text-sm text-primary font-medium">
            ✓ Verifica visiva: nel pannello compare <strong>Agent attivato</strong> con hostname e versione.
          </p>
        </Step>

        <Step n={4} title="Prima discovery" icon={Search}>
          <p>
            Dal pannello locale, clicca <strong>Avvia Discovery</strong> oppure attendi il primo scan automatico (entro 15 minuti).
            L'agent scansiona la subnet, identifica le stampanti via SNMP/MAC fingerprinting e invia l'inventario al CRM.
          </p>
          <div className="text-sm text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Tempi tipici:</p>
            <ul className="list-disc list-inside ml-2">
              <li>/24 (254 IP) con 50 stampanti: ~2 minuti</li>
              <li>/23 (510 IP): ~5 minuti</li>
              <li>/22 (1022 IP): ~10 minuti</li>
            </ul>
          </div>
        </Step>

        <Step n={5} title="Verifica lato CRM" icon={CheckCircle2}>
          <p>Sul CRM vai in <strong>Agent &gt; [nome agent]</strong>. Verifica:</p>
          <ul className="list-disc list-inside ml-2 space-y-1">
            <li><strong>Heartbeat</strong>: aggiornato negli ultimi 5 minuti</li>
            <li><strong>Stampanti scoperte</strong>: numero coerente con quelle presenti</li>
            <li><strong>Letture</strong>: contatori e livelli toner popolati per ogni dispositivo</li>
            <li><strong>Email notifiche</strong>: configurate (o fallback automatico su admin azienda)</li>
          </ul>
        </Step>
      </div>

      {/* Troubleshooting */}
      <Card className="p-6 mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Wrench className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Troubleshooting rapido</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-2 font-semibold">Sintomo</th>
                <th className="text-left p-2 font-semibold">Causa probabile</th>
                <th className="text-left p-2 font-semibold">Soluzione</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Pannello localhost:17001 non risponde", "Servizio non avviato",
                 "Apri services.msc, cerca 'CNAgent', tasto destro > Avvia. Oppure C:\\CN-Agent\\repair-service.bat"],
                ["Codice attivazione 'non valido'", "Scaduto (>24h) o già usato", "Genera nuovo codice dal CRM"],
                ["Discovery trova 0 stampanti", "Subnet errata o SNMP bloccato",
                 "Verifica subnet nel pannello. Testa SNMP: nmap -sU -p 161 <ip>"],
                ["Heartbeat non arriva al CRM", "Firewall blocca uscita 443",
                 "Apri 443/TCP verso *.lovable.app e *.supabase.co"],
                ["SmartScreen blocca .exe", "Binario non firmato digitalmente",
                 "Ulteriori informazioni > Esegui comunque (in attesa di code signing)"],
              ].map((row, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="p-2 font-medium align-top">{row[0]}</td>
                  <td className="p-2 text-muted-foreground align-top">{row[1]}</td>
                  <td className="p-2 text-muted-foreground align-top">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Separator className="my-6" />
      <p className="text-xs text-muted-foreground text-center">
        Documento generato per CN Solution Srl. Riservato uso interno tecnici.
        <br />
        Supporto: <a href="mailto:assistenza@cnsolution.it" className="text-primary hover:underline">assistenza@cnsolution.it</a>
      </p>
    </div>
  );
}

function Step({ n, title, icon: Icon, children }: { n: number; title: string; icon: any; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-start gap-4">
        <div className="flex flex-col items-center shrink-0">
          <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-lg">
            {n}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-3">
            <Icon className="h-4 w-4 text-primary" />
            <h3 className="font-semibold text-lg">{title}</h3>
          </div>
          <div className="space-y-3 text-sm">{children}</div>
        </div>
      </div>
    </Card>
  );
}