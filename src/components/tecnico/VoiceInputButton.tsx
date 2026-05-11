import { useState, useRef, useCallback } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { hapticFeedback } from "@/lib/haptics";
import { cn } from "@/lib/utils";

interface VoiceInputButtonProps {
  /** Called with the trascribed text. Caller decides where to append. */
  onTranscribed: (text: string) => void;
  className?: string;
  size?: "sm" | "icon";
  label?: string;
}

/**
 * Pulsante riusabile per dettatura vocale → testo.
 * Registra audio dal microfono, lo invia all'edge function `elevenlabs-transcribe`
 * e restituisce il testo trascritto al chiamante.
 */
export function VoiceInputButton({
  onTranscribed,
  className,
  size = "icon",
  label,
}: VoiceInputButtonProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const stopAndTranscribe = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    recorder.stop();
  }, []);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const mime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        if (blob.size < 500) {
          toast.warning("Registrazione troppo breve");
          setIsRecording(false);
          return;
        }
        setIsRecording(false);
        setIsTranscribing(true);
        try {
          const formData = new FormData();
          const ext = blob.type.includes("webm") ? "webm" : "m4a";
          formData.append("audio", blob, `voice.${ext}`);
          const res = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-transcribe`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
              },
              body: formData,
            }
          );
          if (!res.ok) throw new Error("Trascrizione fallita");
          const data = await res.json();
          const text = (data?.text || "").trim();
          if (text) {
            onTranscribed(text);
            hapticFeedback.success();
            toast.success("Testo trascritto");
          } else {
            toast.warning("Nessun testo riconosciuto");
          }
        } catch (err: any) {
          toast.error(err?.message || "Errore trascrizione");
        } finally {
          setIsTranscribing(false);
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      hapticFeedback.medium();
    } catch {
      toast.error("Microfono non disponibile");
    }
  }, [onTranscribed]);

  const busy = isRecording || isTranscribing;

  return (
    <Button
      type="button"
      size={size}
      variant={isRecording ? "destructive" : "outline"}
      className={cn(className, isRecording && "animate-pulse")}
      onClick={isRecording ? stopAndTranscribe : start}
      disabled={isTranscribing}
      title={isRecording ? "Ferma registrazione" : "Detta nota vocale"}
    >
      {isTranscribing ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : isRecording ? (
        <Square className="h-4 w-4" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
      {label && <span className="ml-1.5 text-xs">{busy ? "…" : label}</span>}
    </Button>
  );
}