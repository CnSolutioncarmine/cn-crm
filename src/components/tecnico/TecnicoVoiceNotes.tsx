import { useState, useRef, useCallback } from "react";
import { Mic, Square, Play, Pause, Trash2, Upload, Loader2, FileText, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatDuration } from "@/lib/geoUtils";
import { hapticFeedback } from "@/lib/haptics";

interface VoiceNote {
  url: string;
  transcription?: string;
}

interface TecnicoVoiceNotesProps {
  sessionId: string;
  ticketId: string;
  existingNotes?: VoiceNote[];
  onNotesChange?: (notes: VoiceNote[]) => void;
  onTranscriptionAdd?: (text: string) => void;
}

export function TecnicoVoiceNotes({ 
  sessionId, 
  ticketId, 
  existingNotes = [],
  onNotesChange,
  onTranscriptionAdd
}: TecnicoVoiceNotesProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [pendingTranscription, setPendingTranscription] = useState<string | null>(null);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>(existingNotes);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { toast } = useToast();

  // Transcribe audio using ElevenLabs
  const transcribeAudio = useCallback(async (blob: Blob): Promise<string | null> => {
    try {
      const formData = new FormData();
      const extension = blob.type.includes('webm') ? 'webm' 
        : blob.type.includes('mp4') ? 'm4a' 
        : 'wav';
      formData.append("audio", blob, `voice-note.${extension}`);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-transcribe`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: formData,
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Transcription failed");
      }

      const result = await response.json();
      return result.text?.trim() || null;
    } catch (error) {
      console.error("Transcription error:", error);
      return null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        } 
      });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { 
          type: mediaRecorder.mimeType 
        });
        setAudioBlob(audioBlob);
        setAudioUrl(URL.createObjectURL(audioBlob));
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());

        // Auto-transcribe
        setIsTranscribing(true);
        const transcription = await transcribeAudio(audioBlob);
        setPendingTranscription(transcription);
        setIsTranscribing(false);
        
        if (transcription) {
          hapticFeedback.success();
          toast({
            title: "Trascrizione completata",
            description: transcription.length > 50 ? transcription.substring(0, 50) + "..." : transcription,
          });
        }
      };

      mediaRecorder.start(1000);
      setIsRecording(true);
      setRecordingTime(0);
      hapticFeedback.medium();

      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (error) {
      console.error("Error accessing microphone:", error);
      toast({
        title: "Errore",
        description: "Impossibile accedere al microfono. Verifica i permessi.",
        variant: "destructive",
      });
    }
  }, [toast, transcribeAudio]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      hapticFeedback.medium();
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isRecording]);

  const playAudio = useCallback(() => {
    if (audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play();
        setIsPlaying(true);
      }
    }
  }, [audioUrl, isPlaying]);

  const discardRecording = useCallback(() => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingTime(0);
    setIsPlaying(false);
    setPendingTranscription(null);
  }, [audioUrl]);

  const addTranscriptionToNotes = useCallback(() => {
    if (pendingTranscription && onTranscriptionAdd) {
      onTranscriptionAdd(pendingTranscription);
      hapticFeedback.success();
      toast({
        title: "Trascrizione aggiunta",
        description: "Il testo è stato aggiunto alle note intervento",
      });
    }
  }, [pendingTranscription, onTranscriptionAdd, toast]);

  const uploadRecording = useCallback(async () => {
    if (!audioBlob) return;

    setIsUploading(true);
    try {
      const timestamp = Date.now();
      const extension = audioBlob.type.includes('webm') ? 'webm' : 'm4a';
      const fileName = `voice-notes/${ticketId}/${sessionId}_${timestamp}.${extension}`;

      const { error } = await supabase.storage
        .from('ticket-attachments')
        .upload(fileName, audioBlob, {
          contentType: audioBlob.type,
          upsert: false,
        });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('ticket-attachments')
        .getPublicUrl(fileName);

      const newNote: VoiceNote = {
        url: urlData.publicUrl,
        transcription: pendingTranscription || undefined,
      };
      const newNotes = [...voiceNotes, newNote];
      setVoiceNotes(newNotes);
      onNotesChange?.(newNotes);

      discardRecording();

      toast({
        title: "Nota vocale salvata",
        description: "La registrazione è stata caricata correttamente",
      });
    } catch (error) {
      console.error("Error uploading voice note:", error);
      toast({
        title: "Errore",
        description: "Impossibile caricare la nota vocale",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  }, [audioBlob, ticketId, sessionId, voiceNotes, pendingTranscription, onNotesChange, discardRecording, toast]);

  const deleteVoiceNote = useCallback(async (note: VoiceNote, index: number) => {
    try {
      const urlParts = note.url.split('/ticket-attachments/');
      if (urlParts.length > 1) {
        const filePath = urlParts[1];
        await supabase.storage.from('ticket-attachments').remove([filePath]);
      }

      const newNotes = voiceNotes.filter((_, i) => i !== index);
      setVoiceNotes(newNotes);
      onNotesChange?.(newNotes);

      toast({
        title: "Nota vocale eliminata",
      });
    } catch (error) {
      console.error("Error deleting voice note:", error);
      toast({
        title: "Errore",
        description: "Impossibile eliminare la nota vocale",
        variant: "destructive",
      });
    }
  }, [voiceNotes, onNotesChange, toast]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Mic className="h-4 w-4" />
          Note Vocali
          {isTranscribing && (
            <span className="text-xs text-muted-foreground font-normal flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              Trascrizione...
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recording controls */}
        <div className="flex flex-col items-center gap-4 p-4 rounded-lg bg-muted/50">
          {!audioBlob ? (
            <>
              <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                  isRecording 
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse' 
                    : 'bg-primary hover:bg-primary/90'
                }`}
              >
                {isRecording ? (
                  <Square className="h-8 w-8 text-white" />
                ) : (
                  <Mic className="h-8 w-8 text-primary-foreground" />
                )}
              </button>
              <p className="text-sm text-muted-foreground">
                {isRecording 
                  ? `Registrazione in corso... ${formatDuration(Math.floor(recordingTime / 60))}:${(recordingTime % 60).toString().padStart(2, '0')}`
                  : 'Tocca per registrare'
                }
              </p>
            </>
          ) : (
            <>
              <audio 
                ref={audioRef} 
                src={audioUrl || undefined}
                onEnded={() => setIsPlaying(false)}
                className="hidden"
              />
              
              <div className="flex items-center gap-3">
                <Button
                  size="icon"
                  variant="outline"
                  onClick={playAudio}
                  className="h-12 w-12 rounded-full"
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="h-5 w-5" />
                  )}
                </Button>
                
                <div className="text-center">
                  <p className="font-medium">
                    {formatDuration(Math.floor(recordingTime / 60))}:{(recordingTime % 60).toString().padStart(2, '0')}
                  </p>
                  <p className="text-xs text-muted-foreground">Durata</p>
                </div>
              </div>

              {/* Transcription preview */}
              {isTranscribing ? (
                <div className="w-full p-3 rounded-lg bg-background border flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Trascrizione in corso...
                </div>
              ) : pendingTranscription ? (
                <div className="w-full space-y-2">
                  <div className="p-3 rounded-lg bg-background border">
                    <div className="flex items-start gap-2">
                      <FileText className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <p className="text-sm leading-relaxed">{pendingTranscription}</p>
                    </div>
                  </div>
                  {onTranscriptionAdd && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={addTranscriptionToNotes}
                    >
                      <Wand2 className="h-4 w-4 mr-2" />
                      Aggiungi alle note intervento
                    </Button>
                  )}
                </div>
              ) : null}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={discardRecording}
                  disabled={isUploading || isTranscribing}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Elimina
                </Button>
                <Button
                  size="sm"
                  onClick={uploadRecording}
                  disabled={isUploading || isTranscribing}
                >
                  {isUploading ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4 mr-1" />
                  )}
                  Salva
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Saved voice notes list */}
        {voiceNotes.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Note salvate ({voiceNotes.length})</p>
            {voiceNotes.map((note, index) => (
              <div
                key={index}
                className="flex flex-col gap-2 p-3 rounded-lg bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  <audio 
                    src={note.url} 
                    controls 
                    className="flex-1 h-8"
                    style={{ minWidth: 0 }}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive shrink-0"
                    onClick={() => deleteVoiceNote(note, index)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {note.transcription && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground bg-background/50 p-2 rounded">
                    <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <p className="leading-relaxed">{note.transcription}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
