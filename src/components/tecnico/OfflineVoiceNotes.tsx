import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Mic, Square, Play, Pause, Trash2, Download, Clock, WifiOff } from 'lucide-react';
import { addItem, getAllItems, deleteItem, OfflineVoiceNote } from '@/utils/indexedDB';
import { useToast } from '@/hooks/use-toast';

interface OfflineVoiceNotesProps {
  ticketId: string;
  onTranscriptionAdd?: (text: string) => void;
}

export const OfflineVoiceNotes: React.FC<OfflineVoiceNotesProps> = ({ ticketId, onTranscriptionAdd }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [voiceNotes, setVoiceNotes] = useState<OfflineVoiceNote[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  const { toast } = useToast();

  // Load existing voice notes
  useEffect(() => {
    loadVoiceNotes();
  }, [ticketId]);

  const loadVoiceNotes = async () => {
    setIsLoading(true);
    try {
      const allNotes = await getAllItems<OfflineVoiceNote>('voice_notes');
      const ticketNotes = allNotes.filter(note => note.ticketId === ticketId);
      setVoiceNotes(ticketNotes.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ));
    } catch (err) {
      console.error('Error loading voice notes:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Start recording
  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { 
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 16000 // Lower sample rate for smaller files
        } 
      });
      
      // Use webm for better compression
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') 
        ? 'audio/webm;codecs=opus' 
        : 'audio/mp4';
      
      mediaRecorderRef.current = new MediaRecorder(stream, { 
        mimeType,
        audioBitsPerSecond: 32000 // Low bitrate for compression
      });
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        await saveVoiceNote(audioBlob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorderRef.current.start(1000); // Collect data every second
      setIsRecording(true);
      setRecordingTime(0);
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
    } catch (err) {
      console.error('Error starting recording:', err);
      toast({
        title: "Errore microfono",
        description: "Impossibile accedere al microfono. Verifica i permessi.",
        variant: "destructive"
      });
    }
  }, [toast]);

  // Stop recording
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [isRecording]);

  // Save voice note to IndexedDB
  const saveVoiceNote = async (audioBlob: Blob) => {
    try {
      // Convert blob to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Audio = reader.result as string;
        
        const voiceNote: OfflineVoiceNote = {
          id: crypto.randomUUID(),
          ticketId,
          audioBlob: base64Audio,
          duration: recordingTime,
          createdAt: new Date().toISOString(),
          synced: 0
        };
        
        await addItem('voice_notes', voiceNote);
        setVoiceNotes(prev => [voiceNote, ...prev]);
        
        toast({
          title: "Nota vocale salvata",
          description: `Durata: ${formatDuration(recordingTime)}`,
        });
      };
      reader.readAsDataURL(audioBlob);
    } catch (err) {
      console.error('Error saving voice note:', err);
      toast({
        title: "Errore salvataggio",
        description: "Impossibile salvare la nota vocale",
        variant: "destructive"
      });
    }
  };

  // Play voice note
  const playVoiceNote = useCallback((note: OfflineVoiceNote) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    
    if (playingId === note.id) {
      setPlayingId(null);
      return;
    }
    
    const audio = new Audio(note.audioBlob);
    audioRef.current = audio;
    
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => {
      setPlayingId(null);
      toast({
        title: "Errore riproduzione",
        description: "Impossibile riprodurre la nota vocale",
        variant: "destructive"
      });
    };
    
    audio.play();
    setPlayingId(note.id);
  }, [playingId, toast]);

  // Delete voice note
  const deleteVoiceNote = useCallback(async (id: string) => {
    try {
      await deleteItem('voice_notes', id);
      setVoiceNotes(prev => prev.filter(note => note.id !== id));
      
      if (playingId === id && audioRef.current) {
        audioRef.current.pause();
        setPlayingId(null);
      }
      
      toast({
        title: "Nota vocale eliminata",
      });
    } catch (err) {
      console.error('Error deleting voice note:', err);
    }
  }, [playingId, toast]);

  // Download voice note
  const downloadVoiceNote = useCallback((note: OfflineVoiceNote) => {
    const link = document.createElement('a');
    link.href = note.audioBlob;
    link.download = `nota_vocale_${new Date(note.createdAt).toISOString().slice(0, 10)}.webm`;
    link.click();
  }, []);

  // Format duration
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  const unsyncedCount = voiceNotes.filter(n => n.synced === 0).length;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Mic className="h-4 w-4" />
            Note Vocali
          </CardTitle>
          {unsyncedCount > 0 && (
            <Badge variant="secondary" className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" />
              {unsyncedCount} offline
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Recording Controls */}
        <div className="flex items-center justify-center gap-4">
          {isRecording ? (
            <>
              <div className="flex items-center gap-2 text-destructive">
                <div className="h-3 w-3 rounded-full bg-destructive animate-pulse" />
                <span className="font-mono text-lg">{formatDuration(recordingTime)}</span>
              </div>
              <Button
                variant="destructive"
                size="lg"
                onClick={stopRecording}
                className="rounded-full h-14 w-14"
              >
                <Square className="h-6 w-6" />
              </Button>
            </>
          ) : (
            <Button
              variant="default"
              size="lg"
              onClick={startRecording}
              className="rounded-full h-14 w-14"
            >
              <Mic className="h-6 w-6" />
            </Button>
          )}
        </div>
        
        {isRecording && (
          <p className="text-center text-sm text-muted-foreground">
            Registrazione in corso... Tocca per fermare
          </p>
        )}

        {/* Voice Notes List */}
        {voiceNotes.length > 0 && (
          <ScrollArea className="h-[200px]">
            <div className="space-y-2">
              {voiceNotes.map(note => (
                <div
                  key={note.id}
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => playVoiceNote(note)}
                      className="h-8 w-8"
                    >
                      {playingId === note.id ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      )}
                    </Button>
                    
                    <div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm font-medium">
                          {formatDuration(note.duration)}
                        </span>
                        {note.synced === 0 && (
                          <WifiOff className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(note.createdAt).toLocaleString('it-IT')}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => downloadVoiceNote(note)}
                      className="h-8 w-8"
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteVoiceNote(note.id)}
                      className="h-8 w-8 text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}

        {voiceNotes.length === 0 && !isLoading && (
          <p className="text-center text-sm text-muted-foreground py-4">
            Nessuna nota vocale. Tocca il microfono per registrare.
          </p>
        )}
      </CardContent>
    </Card>
  );
};
