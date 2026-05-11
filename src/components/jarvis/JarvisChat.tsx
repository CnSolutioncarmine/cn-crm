import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Mic, MicOff, Send, Volume2, VolumeX, Sparkles, CheckCircle2, XCircle, Trash2, ThumbsUp, ThumbsDown, Plus, Brain, BookOpen, Radio, Square, Zap, AlertTriangle, Pause, ShieldAlert } from "lucide-react";
import { useJarvis } from "@/hooks/useJarvis";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const ACTION_LABELS: Record<string, string> = {
  draft_quote: "Bozza preventivo",
  draft_email: "Bozza email",
  create_followup_task: "Follow-up",
  start_cura_checklist: "Checklist CURA",
  send_email: "Invio email reale",
  create_ticket: "Nuovo ticket",
  book_intervention: "Pianifica intervento",
  discharge_carnet_hours: "Scarico carnet ore",
  schedule_followup: "Promemoria follow-up",
};

export function JarvisChat({ compact = false, jarvis }: { compact?: boolean; jarvis?: ReturnType<typeof useJarvis> }) {
  const internal = useJarvis();
  const j = jarvis ?? internal;
  const [input, setInput] = useState("");
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correction, setCorrection] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [j.messages]);

  // Permesso microfono (Permissions API quando disponibile)
  const [micPermission, setMicPermission] = useState<"granted" | "denied" | "prompt" | "unknown">("unknown");
  useEffect(() => {
    let cancelled = false;
    let statusRef: any = null;
    const handler = () => { if (!cancelled && statusRef) setMicPermission(statusRef.state as any); };
    (async () => {
      try {
        // @ts-ignore: alcuni browser non tipizzano "microphone"
        const status = await navigator.permissions?.query?.({ name: "microphone" as PermissionName });
        if (!status || cancelled) return;
        statusRef = status;
        setMicPermission(status.state as any);
        status.addEventListener?.("change", handler);
      } catch {
        // Permissions API non supportata (es. Safari): ignora
      }
    })();
    return () => { cancelled = true; statusRef?.removeEventListener?.("change", handler); };
  }, [j.micError]);

  const submit = () => {
    if (!input.trim()) return;
    j.sendText(input);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b bg-gradient-to-r from-[hsl(209_86%_27%)] to-[hsl(209_86%_35%)]">
        <div className="flex items-center gap-2.5 text-white min-w-0">
          <div className="relative shrink-0 h-9 w-9 rounded-full bg-white/15 flex items-center justify-center">
            <Sparkles className={cn("h-4.5 w-4.5", j.status === "thinking" && "animate-pulse")} />
            {j.status === "speaking" && (
              <span className="absolute -bottom-0.5 -right-0.5 flex gap-0.5 bg-white/20 rounded-full px-1 py-0.5">
                <span className="w-0.5 h-2 bg-white rounded-full animate-pulse" />
                <span className="w-0.5 h-2.5 bg-white rounded-full animate-pulse" style={{ animationDelay: "0.15s" }} />
                <span className="w-0.5 h-2 bg-white rounded-full animate-pulse" style={{ animationDelay: "0.3s" }} />
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm leading-tight">JARVIS</div>
            <div className="text-[10px] opacity-80 truncate">Assistente vocale</div>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {j.memoryCount > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="bg-white/15 text-white hover:bg-white/25 border-0 gap-1 px-2 h-7 cursor-default mr-1">
                  <Brain className="h-3 w-3" /> {j.memoryCount}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>Memorie attive che influenzano questa sessione</TooltipContent>
            </Tooltip>
          )}
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 h-8 w-8 rounded-full" onClick={j.newConversation} title="Nuova conversazione">
            <Plus className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className={cn("text-white hover:bg-white/10 h-8 w-8 rounded-full", j.voiceEnabled && "bg-white/20")} onClick={() => j.setVoiceEnabled(!j.voiceEnabled)} title={j.voiceEnabled ? "Silenzia voce" : "Attiva voce"}>
            {j.voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </Button>
          {j.speechSupported && (
            <Button variant="ghost" size="icon" className={cn("text-white hover:bg-white/10 h-8 w-8 rounded-full", j.wakeWordEnabled && "bg-white/20")} onClick={() => j.setWakeWordEnabled(!j.wakeWordEnabled)} title='Attiva con "Hey Jarvis"'>
              {j.wakeWordEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </Button>
          )}
          <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 h-8 w-8 rounded-full" onClick={j.clear} title="Pulisci">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
        {j.messages.length === 0 && (
          <div className="text-center py-6 space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-[hsl(209_86%_27%/0.15)] to-[hsl(209_86%_45%/0.05)] ring-1 ring-[hsl(209_86%_27%/0.2)]">
              <Sparkles className="h-10 w-10" style={{ color: "hsl(209 86% 27%)" }} />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-lg">Ciao, sono Jarvis</h3>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto">Parla o scrivi: cerco clienti, controllo ticket e ti aiuto sul lavoro.</p>
              {j.wakeWordEnabled && !j.handsFree && (
                <p className="text-[11px] text-muted-foreground/80 max-w-xs mx-auto inline-flex items-center gap-1">
                  <Radio className="h-3 w-3 text-[hsl(209_86%_27%)]" /> Di' <strong>"Hey Jarvis"</strong> per attivarmi.
                </p>
              )}
              {j.isIOSorSafari && !j.handsFree && (
                <p className="text-[11px] text-muted-foreground/80 max-w-xs mx-auto">
                  Su iPhone tocca il pulsante <Radio className="inline h-3 w-3 text-[hsl(209_86%_27%)]" /> per la modalità hands-free.
                </p>
              )}
            </div>
            {!compact && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 max-w-md mx-auto">
                {["Cerca cliente Rossi", "Ticket aperti oggi", "Consigliami una stampante A4 colore", "Avvia checklist CURA"].map((q) => (
                  <Button key={q} variant="outline" size="sm" className="rounded-full text-xs h-9 justify-start" onClick={() => j.sendText(q)}>
                    <Sparkles className="h-3 w-3 mr-1.5 opacity-60" />{q}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {j.messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn(
              "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
              m.role === "user"
                ? "text-white rounded-br-md"
                : "bg-card border rounded-bl-md text-foreground"
            )} style={m.role === "user" ? { background: "hsl(209 86% 27%)" } : undefined}>
              {m.role === "assistant" ? (
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown>{m.content || (j.status === "thinking" ? "…" : "")}</ReactMarkdown>
                </div>
              ) : (
                <div className="whitespace-pre-wrap">{m.content}</div>
              )}
              {m.proposals && m.proposals.length > 0 && (
                <div className="mt-3 space-y-2">
                  {m.proposals.map((p) => (
                    <ProposalCard key={p.tool_call_id} proposal={p} confirmed={confirmed.has(p.tool_call_id)} onConfirm={async () => {
                      try { await j.confirmAction(p); setConfirmed((s) => new Set([...s, p.tool_call_id])); } catch {}
                    }} onReject={() => setConfirmed((s) => new Set([...s, p.tool_call_id]))} />
                  ))}
                </div>
              )}
              {m.role === "assistant" && m.sources && m.sources.length > 0 && (
                <div className="mt-3 pt-2 border-t border-border/50">
                  <div className="text-[10px] uppercase font-semibold text-muted-foreground mb-1 flex items-center gap-1">
                    <BookOpen className="h-3 w-3" /> Fonti
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {m.sources.map((s) => (
                      <Badge key={s.idx} variant="outline" className="text-[10px] gap-1" title={`${s.type} · ${(s.similarity || 0).toFixed(2)}`}>
                        [{s.idx}] {s.label?.slice(0, 40) || s.type}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {m.role === "assistant" && m.serverId && (
                <div className="mt-2 flex items-center gap-1 opacity-70 hover:opacity-100 transition">
                  {m.content && (
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => j.speak(m.content)} title="Riascolta">
                      <Volume2 className="h-3 w-3" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" className="h-6 w-6" disabled={!!m.feedback} onClick={() => j.sendFeedback(m.id, "up")} title="Risposta utile">
                    <ThumbsUp className={cn("h-3 w-3", m.feedback === "up" && "text-green-600")} />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-6 w-6" disabled={!!m.feedback} onClick={() => { setCorrectingId(m.id); setCorrection(""); }} title="Risposta da correggere">
                    <ThumbsDown className={cn("h-3 w-3", m.feedback === "down" && "text-destructive")} />
                  </Button>
                  {correctingId === m.id && (
                    <div className="flex items-center gap-1 ml-1">
                      <Input value={correction} onChange={(e) => setCorrection(e.target.value)} placeholder="Cosa dovrebbe ricordare?" className="h-6 text-xs w-48" />
                      <Button size="sm" className="h-6 px-2 text-xs" onClick={async () => { await j.sendFeedback(m.id, "down", correction || undefined); setCorrectingId(null); }}>OK</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {j.status === "thinking" && j.messages[j.messages.length - 1]?.role === "user" && (
          <div className="flex justify-start">
            <div className="bg-card border rounded-2xl rounded-bl-md px-4 py-3 shadow-sm">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce" />
                <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: "0.15s" }} />
                <span className="w-1.5 h-1.5 bg-muted-foreground/60 rounded-full animate-bounce" style={{ animationDelay: "0.3s" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t p-2.5 sm:p-3 bg-background">
        <MicStatusBar j={j} micPermission={micPermission} />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button
            type="button"
            variant={j.handsFree ? "destructive" : "default"}
            size="icon"
            onClick={j.handsFree ? j.stopHandsFree : j.startHandsFree}
            className={cn("rounded-full h-11 w-11 shrink-0", j.handsFree && "animate-pulse")}
            title={j.handsFree ? "Ferma modalità voce" : "Avvia modalità voce hands-free"}
            style={!j.handsFree ? { background: "hsl(209 86% 27%)" } : undefined}
          >
            <Radio className={cn("h-5 w-5", !j.handsFree && "text-white")} />
          </Button>
          {j.speechSupported && !j.handsFree && (
            <Button
              type="button"
              variant={j.status === "listening" ? "destructive" : "outline"}
              size="icon"
              onClick={j.status === "listening" ? j.stopListening : j.startListening}
              className={cn("rounded-full h-11 w-11 shrink-0", j.status === "listening" && "animate-pulse")}
              title="Dettatura una tantum"
            >
              {j.status === "listening" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
          )}
          {!j.speechSupported && !j.handsFree && (
            <Button
              type="button"
              variant={j.status === "listening" ? "destructive" : "outline"}
              size="icon"
              onClick={j.status === "listening" ? j.stopWhisperRecording : j.startWhisperRecording}
              className={cn("rounded-full h-11 w-11 shrink-0", j.status === "listening" && "animate-pulse")}
              title="Registra audio"
            >
              {j.status === "listening" ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
          )}
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Scrivi o parla a Jarvis…"
            disabled={j.status === "thinking"}
            className="rounded-full h-11 text-base sm:text-sm px-4"
          />
          <Button size="icon" onClick={submit} disabled={!input.trim() || j.status === "thinking"} className="rounded-full h-11 w-11 shrink-0" style={{ background: "hsl(209 86% 27%)" }}>
            <Send className="h-4 w-4 text-white" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function MicStatusBar({ j, micPermission }: { j: ReturnType<typeof useJarvis>; micPermission: "granted" | "denied" | "prompt" | "unknown" }) {
  // Errore permessi: prioritario, sempre visibile
  const denied = j.micError === "denied" || micPermission === "denied";
  const noDevice = j.micError === "no-device";

  if (denied) {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-destructive/10 border border-destructive/40 text-destructive max-w-full">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Microfono bloccato — abilita il permesso nelle impostazioni del browser</span>
          <button
            onClick={() => { j.clearMicError(); j.startHandsFree(); }}
            className="ml-1 underline hover:no-underline shrink-0"
          >
            Riprova
          </button>
        </div>
      </div>
    );
  }

  if (noDevice) {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/40 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Nessun microfono rilevato
          <button onClick={j.clearMicError} className="ml-1 underline hover:no-underline">Chiudi</button>
        </div>
      </div>
    );
  }

  if (j.micError) {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-destructive/10 border border-destructive/40 text-destructive">
          <AlertTriangle className="h-3.5 w-3.5" />
          Errore microfono: {j.micError}
          <button onClick={j.clearMicError} className="ml-1 underline hover:no-underline">Chiudi</button>
        </div>
      </div>
    );
  }

  if (j.status === "listening") {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-destructive/10 border border-destructive/40 text-destructive">
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 rounded-full bg-destructive animate-ping opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive" />
          </span>
          <Mic className="h-3.5 w-3.5" /> Sto ascoltando…
        </div>
      </div>
    );
  }

  if (j.status === "thinking") {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-muted/70 border text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Sto pensando…
        </div>
      </div>
    );
  }

  if (j.status === "speaking") {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-[hsl(209_86%_27%/0.1)] border border-[hsl(209_86%_27%/0.4)] text-[hsl(209_86%_27%)]">
          <Volume2 className="h-3.5 w-3.5" /> Sto parlando…
          <button onClick={j.stopSpeaking} className="ml-1 inline-flex items-center gap-0.5 text-destructive hover:underline">
            <Square className="h-2.5 w-2.5 fill-current" /> Stop
          </button>
        </div>
      </div>
    );
  }

  if (j.handsFree) {
    // hands-free attivo ma in attesa (status idle = pausa tra un turno e l'altro)
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-[hsl(209_86%_27%/0.08)] border border-[hsl(209_86%_27%/0.3)] text-[hsl(209_86%_27%)]">
          <Pause className="h-3.5 w-3.5" /> In pausa — parla quando vuoi
        </div>
      </div>
    );
  }

  if (j.wakeWordEnabled) {
    return (
      <div className="flex justify-center mb-2">
        <div className="inline-flex items-center gap-2 text-[11px] px-2.5 py-1 rounded-full bg-muted/50 border text-muted-foreground">
          <Radio className="h-3 w-3 text-[hsl(209_86%_27%)]" /> In ascolto wake-word "Hey Jarvis"
        </div>
      </div>
    );
  }

  return null;
}

function ProposalCard({ proposal, confirmed, onConfirm, onReject }: any) {
  return (
    <Card className="p-3 bg-background text-foreground border" style={{ borderColor: "hsl(209 86% 27% / 0.4)" }}>
      <div className="text-xs font-semibold uppercase mb-1.5 flex items-center gap-1" style={{ color: "hsl(209 86% 27%)" }}>
        <Zap className="h-3 w-3" /> {ACTION_LABELS[proposal.name] ?? proposal.name}
      </div>
      <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-40">{JSON.stringify(proposal.arguments, null, 2)}</pre>
      {!confirmed ? (
        <div className="flex flex-col sm:flex-row gap-2 mt-2">
          <Button size="sm" onClick={onConfirm} style={{ background: "hsl(209 86% 27%)" }} className="text-white flex-1">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Conferma
          </Button>
          <Button size="sm" variant="outline" onClick={onReject} className="sm:w-auto">
            <XCircle className="h-3 w-3 mr-1" /> Rifiuta
          </Button>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground mt-2 text-center">✓ Gestita</div>
      )}
    </Card>
  );
}
