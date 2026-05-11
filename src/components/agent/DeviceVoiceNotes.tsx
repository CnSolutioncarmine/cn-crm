import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Mic, Square, Play, Pause, Trash2, Loader2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface DeviceVoiceNotesProps {
  mpsDeviceId: string;
  serialNumber: string | null;
}

export function DeviceVoiceNotes({ mpsDeviceId, serialNumber }: DeviceVoiceNotesProps) {
  const { currentCompany } = useCompanyContext();
  const activeCompanyId = currentCompany?.id ?? null;
  const queryClient = useQueryClient();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      if (mediaRecorder.current?.state === "recording") mediaRecorder.current.stop();
    };
  }, []);

  const { data: notes = [] } = useQuery({
    queryKey: ["device-voice-notes", mpsDeviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("device_voice_notes")
        .select("*")
        .eq("mps_device_id", mpsDeviceId)
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const uploadNote = useMutation({
    mutationFn: async (blob: Blob) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Non autenticato");
      const ts = Date.now();
      const ext = blob.type.includes("webm") ? "webm" : "m4a";
      const path = `voice-notes/${mpsDeviceId}/${ts}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("ticket-attachments")
        .upload(path, blob, { contentType: blob.type, cacheControl: "3600" });
      if (uploadErr) throw uploadErr;
      const { data: urlData } = supabase.storage.from("ticket-attachments").getPublicUrl(path);
      const { error: insertErr } = await supabase.from("device_voice_notes").insert({
        mps_device_id: mpsDeviceId,
        serial_number: serialNumber,
        company_id: activeCompanyId,
        created_by: user.id,
        created_by_name: user.email,
        audio_url: urlData.publicUrl,
        duration_seconds: seconds,
      });
      if (insertErr) throw insertErr;
    },
    onSuccess: () => {
      toast.success("Nota vocale salvata");
      queryClient.invalidateQueries({ queryKey: ["device-voice-notes", mpsDeviceId] });
      setSeconds(0);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteNote = useMutation({
    mutationFn: async (note: any) => {
      const path = note.audio_url.split("/ticket-attachments/")[1];
      if (path) await supabase.storage.from("ticket-attachments").remove([path]);
      await supabase.from("device_voice_notes").delete().eq("id", note.id);
    },
    onSuccess: () => {
      toast.success("Nota eliminata");
      queryClient.invalidateQueries({ queryKey: ["device-voice-notes", mpsDeviceId] });
    },
  });

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4" });
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunks.current, { type: mr.mimeType });
        stream.getTracks().forEach((t) => t.stop());
        uploadNote.mutate(blob);
      };
      mr.start();
      mediaRecorder.current = mr;
      setRecording(true);
      setSeconds(0);
      timer.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e) {
      toast.error("Microfono non disponibile");
    }
  }, [uploadNote]);

  const stopRecording = useCallback(() => {
    if (mediaRecorder.current?.state === "recording") mediaRecorder.current.stop();
    if (timer.current) clearInterval(timer.current);
    setRecording(false);
  }, []);

  const togglePlay = (note: any) => {
    if (playingId === note.id) {
      audioRef.current?.pause();
      setPlayingId(null);
    } else {
      audioRef.current = new Audio(note.audio_url);
      audioRef.current.play();
      audioRef.current.onended = () => setPlayingId(null);
      setPlayingId(note.id);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Volume2 className="h-5 w-5" />
            Note Vocali Tecnico
          </span>
          {!recording ? (
            <Button size="sm" onClick={startRecording} disabled={uploadNote.isPending}>
              {uploadNote.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4 mr-1" />}
              {uploadNote.isPending ? "Salvataggio..." : "Registra"}
            </Button>
          ) : (
            <Button size="sm" variant="destructive" onClick={stopRecording} className="animate-pulse">
              <Square className="h-4 w-4 mr-1" />
              Stop {Math.floor(seconds / 60)}:{(seconds % 60).toString().padStart(2, "0")}
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {notes.length === 0 ? (
          <div className="text-center py-6 text-sm text-muted-foreground">
            Nessuna nota vocale. Registra una nota per i prossimi tecnici.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {notes.map((note: any) => (
              <div key={note.id} className="flex items-center gap-2 p-2 rounded-md border border-border hover:bg-muted/30">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => togglePlay(note)}
                  className="h-8 w-8 shrink-0"
                >
                  {playingId === note.id ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium truncate">{note.created_by_name || "Tecnico"}</div>
                  <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                    {format(new Date(note.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                    {note.duration_seconds && (
                      <Badge variant="outline" className="text-[9px] py-0 px-1 h-4">
                        {Math.floor(note.duration_seconds / 60)}:{(note.duration_seconds % 60).toString().padStart(2, "0")}
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => deleteNote.mutate(note)}
                  className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
