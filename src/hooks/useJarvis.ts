import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type JarvisMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  proposals?: any[];
  sources?: Array<{ idx: number; type: string; label: string; url?: string | null; similarity?: number }>;
  serverId?: string; // id su jarvis_messages, per feedback
  feedback?: "up" | "down";
};

export type JarvisStatus = "idle" | "listening" | "thinking" | "speaking";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-chat`;
const TTS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-tts`;
const EXEC_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-execute-action`;
const FEEDBACK_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-feedback`;
const LEARN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-learn`;
const STT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/jarvis-stt-whisper`;

export function useJarvis() {
  const [messages, setMessages] = useState<JarvisMessage[]>([]);
  const [status, setStatus] = useState<JarvisStatus>("idle");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  // Preferenze persistite per dispositivo/browser (localStorage)
  const WAKE_PREF_KEY = "jarvis.wakeWordEnabled";
  const HANDS_PREF_KEY = "jarvis.handsFreeEnabled";
  const readBoolPref = (k: string): boolean | null => {
    if (typeof window === "undefined") return null;
    try {
      const v = window.localStorage.getItem(k);
      if (v === null) return null;
      return v === "1" || v === "true";
    } catch { return null; }
  };
  const writeBoolPref = (k: string, v: boolean) => {
    try { window.localStorage.setItem(k, v ? "1" : "0"); } catch {}
  };
  const [wakeWordEnabled, _setWakeWordEnabled] = useState<boolean>(() => readBoolPref(WAKE_PREF_KEY) ?? false);
  const setWakeWordEnabled = useCallback((v: boolean | ((p: boolean) => boolean)) => {
    _setWakeWordEnabled((prev) => {
      const next = typeof v === "function" ? (v as any)(prev) : v;
      writeBoolPref(WAKE_PREF_KEY, !!next);
      return next;
    });
  }, []);
  const wakeAutoStartedRef = useRef(false);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeAutoTriedRef = useRef(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Array<{ id: string; title: string; summary: string | null; last_message_at: string | null; updated_at: string }>>([]);
  const [memoryCount, setMemoryCount] = useState<number>(0);
  const [insights, setInsights] = useState<Array<any>>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const handsFreeRef = useRef(false);
  const audioUnlockedRef = useRef(false);
  const persistentAudioRef = useRef<HTMLAudioElement | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const vadStreamRef = useRef<MediaStream | null>(null);
  const startHandsFreeListenRef = useRef<(() => void) | null>(null);
  useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);

  // Rilevamento supporto Web Speech (input vocale).
  // iOS Safari espone webkitSpeechRecognition ma poi risponde sempre
  // "service-not-allowed": lo trattiamo come non supportato per evitare
  // toast di errore inutili.
  const speechSupported = (() => {
    if (typeof window === "undefined") return false;
    const hasSR = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    if (!hasSR) return false;
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && (navigator as any).maxTouchPoints > 1);
    if (isIOS) return false;
    return true;
  })();

  const isIOSorSafari = (() => {
    if (typeof window === "undefined") return false;
    const ua = navigator.userAgent || "";
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && (navigator as any).maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua);
    return isIOS || isSafari;
  })();

  const speak = useCallback(async (text: string) => {
    if (!voiceEnabled || !text.trim()) return;
    const speakBrowser = () => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "it-IT";
        u.rate = 1.0;
        u.onend = () => { setStatus("idle"); if (handsFreeRef.current) startHandsFreeListenRef.current?.(); };
        u.onerror = () => { setStatus("idle"); if (handsFreeRef.current) startHandsFreeListenRef.current?.(); };
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch {
        setStatus("idle");
      }
    };
    try {
      setStatus("speaking");
      const { data: sess } = await supabase.auth.getSession();
      const r = await fetch(TTS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sess.session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ text }),
      });
      if (!r.ok) { speakBrowser(); return; }
      const ct = r.headers.get("Content-Type") || "";
      if (ct.includes("application/json")) {
        speakBrowser();
        return;
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      // Riutilizza l'<audio> sbloccato dal tap iniziale (necessario per iOS Safari).
      const audio = persistentAudioRef.current ?? new Audio();
      audio.src = url;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        setStatus("idle");
        if (handsFreeRef.current) startHandsFreeListenRef.current?.();
      };
      audio.onerror = () => { setStatus("idle"); if (handsFreeRef.current) startHandsFreeListenRef.current?.(); };
      try { await audio.play(); } catch { speakBrowser(); }
    } catch (e) {
      console.error(e);
      speakBrowser();
    }
  }, [voiceEnabled]);

  const sendText = useCallback(async (text: string, opts?: { viaVoice?: boolean }) => {
    if (!text.trim()) return;
    const viaVoice = opts?.viaVoice === true || handsFreeRef.current || voiceEnabled;
    const userMsg: JarvisMessage = { id: crypto.randomUUID(), role: "user", content: text };
    setMessages((p) => [...p, userMsg]);
    setStatus("thinking");

    const apiMessages = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
    let assistantText = "";
    let proposals: any[] = [];
    const assistantId = crypto.randomUUID();
    setMessages((p) => [...p, { id: assistantId, role: "assistant", content: "" }]);

    try {
      const { data: sess } = await supabase.auth.getSession();
      const r = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sess.session?.access_token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ messages: apiMessages, conversation_id: conversationId, voice_mode: viaVoice }),
      });
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);

      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.error) {
              toast.error(parsed.error);
              continue;
            }
            if (parsed.conversation_id) {
              setConversationId(parsed.conversation_id);
              continue;
            }
            if (parsed.assistant_message_id) {
              setMessages((p) => p.map((m) => (m.id === assistantId ? { ...m, serverId: parsed.assistant_message_id } : m)));
              continue;
            }
            if (parsed.tool_proposals) {
              proposals = [...proposals, ...parsed.tool_proposals];
              setMessages((p) => p.map((m) => (m.id === assistantId ? { ...m, proposals } : m)));
              continue;
            }
            if (parsed.sources) {
              setMessages((p) => p.map((m) => (m.id === assistantId ? { ...m, sources: parsed.sources } : m)));
              continue;
            }
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantText += delta;
              setMessages((p) => p.map((m) => (m.id === assistantId ? { ...m, content: assistantText } : m)));
            }
          } catch {}
        }
      }

      if (assistantText) await speak(assistantText);
      else setStatus("idle");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore Jarvis");
      setStatus("idle");
    }
  }, [messages, speak, conversationId, voiceEnabled]);

  const sendFeedback = useCallback(async (messageId: string, rating: "up" | "down", correction?: string) => {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg?.serverId) { toast.error("Risposta non ancora salvata, riprova"); return; }
    try {
      const { data: sess } = await supabase.auth.getSession();
      const r = await fetch(FEEDBACK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token ?? ""}` },
        body: JSON.stringify({ message_id: msg.serverId, rating, correction }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setMessages((p) => p.map((m) => (m.id === messageId ? { ...m, feedback: rating } : m)));
      toast.success(rating === "up" ? "Grazie del feedback!" : "Annotato, imparerò.");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore feedback");
    }
  }, [messages]);

  const newConversation = useCallback(async () => {
    if (conversationId) {
      // Trigger learn in background
      try {
        const { data: sess } = await supabase.auth.getSession();
        fetch(LEARN_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token ?? ""}` },
          body: JSON.stringify({ conversation_id: conversationId }),
        }).catch(() => {});
      } catch {}
    }
    setMessages([]);
    setConversationId(null);
  }, [conversationId]);

  const startListening = useCallback(async () => {
    if (!speechSupported) {
      // Silenzioso: il pulsante mic è nascosto quando non supportato.
      return;
    }
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      return;
    }
    // Verifica contesto sicuro (HTTPS richiesto per Web Speech)
    if (typeof window !== "undefined" && window.isSecureContext === false) {
      toast.error("Il riconoscimento vocale richiede una connessione sicura (HTTPS).");
      return;
    }
    // Pre-richiedi il permesso microfono in modo esplicito (necessario su molti browser)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // chiudi subito: SpeechRecognition apre il proprio stream
      stream.getTracks().forEach((t) => t.stop());
      setMicError(null);
    } catch (err: any) {
      console.error("Mic permission error", err);
      toast.error("Permesso microfono negato. Abilitalo nelle impostazioni del browser.");
      setMicError(err?.name === "NotAllowedError" ? "denied" : (err?.message ?? "unavailable"));
      return;
    }
    try { recognitionRef.current?.stop?.(); } catch {}
    const rec = new SR();
    rec.lang = "it-IT";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalText = "";
    rec.onresult = (ev: any) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) finalText += res[0].transcript;
      }
    };
    // Auto-stop dopo silenzio prolungato (~1.5s dopo l'ultimo speech event)
    let silenceTimer: number | null = null;
    const armSilence = () => {
      if (silenceTimer) window.clearTimeout(silenceTimer);
      silenceTimer = window.setTimeout(() => { try { rec.stop(); } catch {} }, 1500);
    };
    rec.onspeechstart = () => { armSilence(); };
    rec.onspeechend = () => { try { rec.stop(); } catch {} };
    rec.onsoundend = () => { armSilence(); };
    rec.onerror = (ev: any) => {
      console.error("SpeechRecognition error", ev?.error, ev);
      const map: Record<string, string> = {
        "not-allowed": "Permesso microfono negato.",
        "no-speech": "Non ho sentito nulla, riprova.",
        "audio-capture": "Microfono non trovato.",
        "network": "Errore di rete sul riconoscimento vocale.",
      };
      // service-not-allowed e aborted: silenziosi (browser non supportato o stop volontario)
      if (ev?.error && ev.error !== "aborted" && ev.error !== "service-not-allowed") {
        toast.error(map[ev.error] ?? `Errore vocale: ${ev.error}`);
      }
      if (ev?.error === "not-allowed") setMicError("denied");
      else if (ev?.error === "audio-capture") setMicError("no-device");
      setStatus("idle");
    };
    rec.onend = () => {
      if (silenceTimer) { window.clearTimeout(silenceTimer); silenceTimer = null; }
      setStatus((s) => (s === "listening" ? "idle" : s));
      const t = finalText.trim();
      if (t) sendText(t, { viaVoice: true });
    };
    try {
      rec.start();
      recognitionRef.current = rec;
      setStatus("listening");
    } catch (e: any) {
      console.error("rec.start failed", e);
      toast.error("Impossibile avviare il microfono");
      setStatus("idle");
    }
  }, [sendText, speechSupported]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop?.();
    setStatus("idle");
  }, []);

  // Phase 4: Whisper STT (fallback iOS/Safari)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const startWhisperRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicError(null);
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const mr = new MediaRecorder(stream, { mimeType: mime });
      recordedChunksRef.current = [];
      mr.ondataavailable = (ev) => { if (ev.data.size) recordedChunksRef.current.push(ev.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mime });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const b64 = String(reader.result || "").split(",")[1] || "";
          try {
            setStatus("thinking");
            const { data: sess } = await supabase.auth.getSession();
            const r = await fetch(STT_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token ?? ""}` },
              body: JSON.stringify({ audio_base64: b64, mime }),
            });
            const j = await r.json();
            if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
            if (j.text?.trim()) sendText(j.text.trim(), { viaVoice: true });
            else { toast.error("Non ho capito l'audio"); setStatus("idle"); }
          } catch (e: any) {
            toast.error(e?.message ?? "Errore trascrizione");
            setStatus("idle");
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setStatus("listening");

      // VAD: stop dopo 1.2s di silenzio dopo il primo parlato, hard cap 15s
      try {
        if (!audioCtxRef.current) {
          const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current!;
        if (ctx.state === "suspended") await ctx.resume();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const buf = new Uint8Array(analyser.fftSize);
        const startedAt = Date.now();
        let lastVoiceAt = Date.now();
        let hasSpoken = false;
        const tick = () => {
          if (mr.state !== "recording") return;
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / buf.length);
          if (rms > 0.04) { lastVoiceAt = Date.now(); hasSpoken = true; }
          const elapsed = Date.now() - startedAt;
          if (elapsed > 15000) { try { mr.stop(); } catch {} return; }
          if (hasSpoken && Date.now() - lastVoiceAt > 1200) { try { mr.stop(); } catch {} return; }
          if (!hasSpoken && elapsed > 5000) { try { mr.stop(); } catch {} return; }
          window.setTimeout(tick, 100);
        };
        window.setTimeout(tick, 200);
      } catch (e) {
        console.warn("Whisper VAD setup failed", e);
      }
    } catch (e: any) {
      toast.error(e?.message ?? "Microfono non disponibile");
      setMicError(e?.name === "NotAllowedError" ? "denied" : (e?.message ?? "unavailable"));
    }
  }, [sendText]);

  const stopWhisperRecording = useCallback(() => {
    try { mediaRecorderRef.current?.stop(); } catch {}
  }, []);

  // ============================================================
  // Modalità hands-free (iPhone/Safari friendly)
  // ============================================================
  // Loop: registra finché non rileva silenzio prolungato (~1.2s),
  // poi invia a Whisper. Quando arriva la risposta + TTS, riascolta.
  const startHandsFreeListen = useCallback(async () => {
    if (!handsFreeRef.current) return;
    if (status === "thinking" || status === "speaking") return;
    try {
      const stream = vadStreamRef.current ?? await navigator.mediaDevices.getUserMedia({ audio: true });
      vadStreamRef.current = stream;

      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "";
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
      mr.onstop = async () => {
        const blob = new Blob(chunks, { type: mime || "audio/webm" });
        if (blob.size < 4000) {
          // troppo corto: riascolta subito
          if (handsFreeRef.current) setTimeout(() => startHandsFreeListenRef.current?.(), 150);
          return;
        }
        const reader = new FileReader();
        reader.onloadend = async () => {
          const b64 = String(reader.result || "").split(",")[1] || "";
          try {
            setStatus("thinking");
            const { data: sess } = await supabase.auth.getSession();
            const r = await fetch(STT_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${sess.session?.access_token ?? ""}` },
              body: JSON.stringify({ audio_base64: b64, mime: mime || "audio/webm" }),
            });
            const j = await r.json();
            if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
            const t = (j.text || "").trim();
            if (t && t.length > 1) {
              sendText(t, { viaVoice: true });
            } else {
              setStatus("idle");
              if (handsFreeRef.current) setTimeout(() => startHandsFreeListenRef.current?.(), 150);
            }
          } catch (e: any) {
            console.error("hands-free STT error", e);
            setStatus("idle");
            if (handsFreeRef.current) setTimeout(() => startHandsFreeListenRef.current?.(), 500);
          }
        };
        reader.readAsDataURL(blob);
      };

      // Setup VAD via AnalyserNode
      try {
        if (!audioCtxRef.current) {
          const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
          audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current!;
        if (ctx.state === "suspended") await ctx.resume();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        analyserRef.current = analyser;
      } catch (e) {
        console.warn("VAD setup failed, falling back to fixed window", e);
      }

      mediaRecorderRef.current = mr;
      mr.start();
      setStatus("listening");

      const startedAt = Date.now();
      let lastVoiceAt = Date.now();
      let hasSpoken = false;
      const buf = new Uint8Array(analyserRef.current?.fftSize ?? 1024);

      const tick = () => {
        if (!handsFreeRef.current || mr.state !== "recording") return;
        const elapsed = Date.now() - startedAt;
        // Hard cap 15s
        if (elapsed > 15000) { try { mr.stop(); } catch {} return; }

        if (analyserRef.current) {
          analyserRef.current.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) {
            const v = (buf[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / buf.length);
          if (rms > 0.04) { lastVoiceAt = Date.now(); hasSpoken = true; }
          // Stop dopo 1.2s di silenzio se ha parlato, oppure dopo 4s se silenzio totale
          if (hasSpoken && Date.now() - lastVoiceAt > 1200) { try { mr.stop(); } catch {} return; }
          if (!hasSpoken && elapsed > 4000) { try { mr.stop(); } catch {} return; }
        } else if (elapsed > 5000) {
          try { mr.stop(); } catch {}
          return;
        }
        silenceTimerRef.current = window.setTimeout(tick, 100);
      };
      silenceTimerRef.current = window.setTimeout(tick, 200);
    } catch (e: any) {
      console.error("hands-free start error", e);
      toast.error(e?.name === "NotAllowedError" ? "Permesso microfono negato" : (e?.message ?? "Microfono non disponibile"));
      setMicError(e?.name === "NotAllowedError" ? "denied" : (e?.message ?? "unavailable"));
      setHandsFree(false);
    }
  }, [sendText, status]);

  useEffect(() => { startHandsFreeListenRef.current = startHandsFreeListen; }, [startHandsFreeListen]);

  const startHandsFree = useCallback(async () => {
    // DEVE essere chiamata da un tap utente: sblocca audio + chiede mic permission
    try {
      // 1) Sblocca audio: crea/play un audio silenzioso
      if (!persistentAudioRef.current) {
        const a = new Audio();
        a.setAttribute("playsinline", "true");
        (a as any).playsInline = true;
        persistentAudioRef.current = a;
      }
      try {
        const a = persistentAudioRef.current!;
        a.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
        await a.play().catch(() => {});
        a.pause();
        a.currentTime = 0;
        audioUnlockedRef.current = true;
      } catch {}

      // 2) Sblocca AudioContext per VAD
      try {
        const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (Ctx && !audioCtxRef.current) audioCtxRef.current = new Ctx();
        if (audioCtxRef.current?.state === "suspended") await audioCtxRef.current.resume();
      } catch {}

      // 3) Permesso mic (riusato in seguito)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      vadStreamRef.current = stream;
      setMicError(null);

      setHandsFree(true);
      handsFreeRef.current = true;
      setVoiceEnabled(true);
      // Avvia il primo ascolto
      setTimeout(() => startHandsFreeListenRef.current?.(), 50);
      toast.success("Modalità voce attiva — parla pure");
    } catch (e: any) {
      console.error("startHandsFree error", e);
      toast.error(e?.name === "NotAllowedError" ? "Permesso microfono negato. Abilitalo nelle impostazioni Safari." : (e?.message ?? "Impossibile avviare"));
      setMicError(e?.name === "NotAllowedError" ? "denied" : (e?.message ?? "unavailable"));
    }
  }, []);

  const stopHandsFree = useCallback(() => {
    setHandsFree(false);
    handsFreeRef.current = false;
    if (silenceTimerRef.current) { window.clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    try { mediaRecorderRef.current?.state === "recording" && mediaRecorderRef.current.stop(); } catch {}
    try { vadStreamRef.current?.getTracks().forEach((t) => t.stop()); } catch {}
    vadStreamRef.current = null;
    try { audioRef.current?.pause(); } catch {}
    try { persistentAudioRef.current?.pause(); } catch {}
    try { window.speechSynthesis.cancel(); } catch {}
    setStatus("idle");
  }, []);

  // Wake-word semplice (continuous Web Speech) — opzionale
  useEffect(() => {
    if (!wakeWordEnabled) return;
    const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    let stopped = false;
    const rec = new SR();
    rec.lang = "it-IT";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev: any) => {
      const text = Array.from(ev.results).map((r: any) => r[0].transcript).join(" ").toLowerCase();
      // Match "hey jarvis", "ehi jarvis", "ei jarvis" o semplicemente "jarvis"
      const matched = /\b(hey|ehi|ei|hei|ehy)\s+jarvis\b/.test(text) || /\bjarvis\b/.test(text);
      if (matched && status === "idle" && !handsFreeRef.current) {
        try { rec.stop(); } catch {}
        // Avvia direttamente la modalità hands-free: l'ascolto si autoferma
        // sul silenzio e il loop riparte dopo la risposta.
        startHandsFree();
      }
    };
    rec.onend = () => {
      if (!stopped && wakeWordEnabled && status === "idle") {
        try { rec.start(); } catch {}
      }
    };
    try { rec.start(); } catch {}
    return () => {
      stopped = true;
      try { rec.stop(); } catch {}
    };
  }, [wakeWordEnabled, status, startHandsFree]);

  const confirmAction = useCallback(async (proposal: any) => {
    try {
      const { data: sess } = await supabase.auth.getSession();
      const r = await fetch(EXEC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sess.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ action_type: proposal.name, payload: proposal.arguments }),
      });
      const out = await r.json();
      if (!r.ok || out.error) throw new Error(out.error || "Errore");
      toast.success("Azione eseguita");
      return out;
    } catch (e: any) {
      toast.error(e?.message ?? "Errore");
      throw e;
    }
  }, []);

  const clear = useCallback(() => setMessages([]), []);

  const refreshConversations = useCallback(async () => {
    const { data } = await supabase
      .from("jarvis_conversations")
      .select("id,title,summary,last_message_at,updated_at")
      .eq("archived", false)
      .order("updated_at", { ascending: false })
      .limit(30);
    setConversations((data ?? []) as any);
  }, []);

  const refreshMemoryCount = useCallback(async () => {
    const { count } = await supabase
      .from("jarvis_user_memory")
      .select("id", { count: "exact", head: true });
    setMemoryCount(count ?? 0);
  }, []);

  const refreshInsights = useCallback(async () => {
    const { data } = await supabase
      .from("jarvis_insights")
      .select("*")
      .eq("status", "active")
      .or(`snoozed_until.is.null,snoozed_until.lt.${new Date().toISOString()}`)
      .order("severity", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);
    setInsights((data ?? []) as any);
  }, []);

  const dismissInsight = useCallback(async (id: string) => {
    await supabase.from("jarvis_insights").update({ status: "dismissed", dismissed_at: new Date().toISOString() }).eq("id", id);
    refreshInsights();
  }, [refreshInsights]);

  const snoozeInsight = useCallback(async (id: string, hours = 24) => {
    const until = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    await supabase.from("jarvis_insights").update({ status: "snoozed", snoozed_until: until }).eq("id", id);
    refreshInsights();
  }, [refreshInsights]);

  const actOnInsight = useCallback(async (id: string, prompt: string) => {
    await supabase.from("jarvis_insights").update({ status: "acted", acted_at: new Date().toISOString() }).eq("id", id);
    refreshInsights();
    sendText(prompt);
  }, [refreshInsights, sendText]);

  const loadConversation = useCallback(async (id: string) => {
    const { data, error } = await supabase
      .from("jarvis_messages")
      .select("id,role,content")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    if (error) { toast.error(error.message); return; }
    setConversationId(id);
    setMessages(
      (data ?? [])
        .filter((m: any) => m.role === "user" || m.role === "assistant")
        .map((m: any) => ({ id: crypto.randomUUID(), role: m.role, content: m.content || "", serverId: m.id }))
    );
  }, []);

  const deleteConversation = useCallback(async (id: string) => {
    const { error } = await supabase.from("jarvis_conversations").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    if (conversationId === id) { setConversationId(null); setMessages([]); }
    refreshConversations();
  }, [conversationId, refreshConversations]);

  useEffect(() => { refreshConversations(); refreshMemoryCount(); refreshInsights(); }, [refreshConversations, refreshMemoryCount, refreshInsights]);
  useEffect(() => { if (conversationId) refreshConversations(); }, [conversationId, messages.length, refreshConversations]);

  // Auto-attiva il wake-word "Hey Jarvis" su desktop (Chrome/Edge): l'utente
  // entra in /jarvis e può subito parlare senza toccare nulla.
  // Rispetta la preferenza salvata: se l'utente l'ha disattivato in passato,
  // non lo riaccendiamo. Se l'ha attivato, viene già ripristinato dallo stato iniziale.
  // Su iOS/Safari speechSupported è false → resta solo il bottone hands-free.
  useEffect(() => {
    if (wakeAutoStartedRef.current) return;
    if (!speechSupported || isIOSorSafari) return;
    wakeAutoStartedRef.current = true;
    const stored = readBoolPref(WAKE_PREF_KEY);
    if (stored === null) {
      // Nessuna preferenza esplicita → default ON su desktop e salvalo
      setWakeWordEnabled(true);
    }
  }, [speechSupported, isIOSorSafari, setWakeWordEnabled]);

  // Wrappers per persistere la preferenza hands-free per dispositivo/browser
  const startHandsFreePersisted = useCallback(async () => {
    writeBoolPref(HANDS_PREF_KEY, true);
    await startHandsFree();
  }, [startHandsFree]);

  const stopHandsFreePersisted = useCallback(() => {
    writeBoolPref(HANDS_PREF_KEY, false);
    stopHandsFree();
  }, [stopHandsFree]);

  // Ripristina automaticamente la modalità hands-free se era attiva su questo
  // dispositivo/browser. Su iOS senza gesture l'unlock audio può fallire: in
  // quel caso la modalità non parte e l'utente userà di nuovo il pulsante.
  useEffect(() => {
    if (handsFreeAutoTriedRef.current) return;
    handsFreeAutoTriedRef.current = true;
    if (readBoolPref(HANDS_PREF_KEY) !== true) return;
    if (isIOSorSafari) return; // su iOS serve gesture esplicito
    startHandsFree().catch(() => {});
  }, [isIOSorSafari, startHandsFree]);

  return {
    messages, status, voiceEnabled, setVoiceEnabled,
    wakeWordEnabled, setWakeWordEnabled,
    sendText, startListening, stopListening,
    startWhisperRecording, stopWhisperRecording,
    handsFree,
    startHandsFree: startHandsFreePersisted,
    stopHandsFree: stopHandsFreePersisted,
    isIOSorSafari,
    confirmAction, clear, speechSupported,
    sendFeedback, newConversation, conversationId,
    conversations, loadConversation, deleteConversation, refreshConversations,
    memoryCount, refreshMemoryCount,
    insights, refreshInsights, dismissInsight, snoozeInsight, actOnInsight,
    stopSpeaking: () => { try { window.speechSynthesis.cancel(); } catch {} setStatus("idle"); },
    speak,
    micError,
    clearMicError: () => setMicError(null),
  };
}
