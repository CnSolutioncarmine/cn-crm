import { useState, useRef } from "react";
import { AlertTriangle, Camera, Loader2, X, ImageIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useRequestAssistance } from "@/hooks/useTecnicoChat";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface TecnicoAssistanceRequestProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId?: string;
  ticketId?: string;
}

const PROBLEM_TYPES = [
  { value: "spare_part", label: "Ricambio mancante/urgente" },
  { value: "technical", label: "Problema tecnico complesso" },
  { value: "customer", label: "Cliente insoddisfatto" },
  { value: "authorization", label: "Necessito autorizzazione" },
  { value: "other", label: "Altro" },
];

export function TecnicoAssistanceRequest({
  open,
  onOpenChange,
  conversationId,
  ticketId,
}: TecnicoAssistanceRequestProps) {
  const [problemType, setProblemType] = useState<string>("");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState<{ file_name: string; file_url: string; file_type: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const requestAssistance = useRequestAssistance();

  const handleSubmit = async () => {
    if (!problemType || !description.trim() || !conversationId) {
      toast({
        title: "Dati mancanti",
        description: "Seleziona il tipo di problema e inserisci una descrizione",
        variant: "destructive",
      });
      return;
    }

    try {
      const problemLabel = PROBLEM_TYPES.find(p => p.value === problemType)?.label || problemType;
      
      await requestAssistance.mutateAsync({
        conversationId,
        ticketId,
        problemType: problemLabel,
        description: description.trim(),
        attachments: attachments.length > 0 ? attachments : undefined,
      });

      toast({
        title: "Richiesta inviata",
        description: "Il back-office è stato notificato della tua richiesta",
      });

      // Reset form
      setProblemType("");
      setDescription("");
      setAttachments([]);
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile inviare la richiesta",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const uploadedFiles: { file_name: string; file_url: string; file_type: string }[] = [];

      for (const file of Array.from(files)) {
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `chat-attachments/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('chat-attachments')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('chat-attachments')
          .getPublicUrl(filePath);

        uploadedFiles.push({
          file_name: file.name,
          file_url: publicUrl,
          file_type: file.type,
        });
      }

      setAttachments(prev => [...prev, ...uploadedFiles]);
    } catch (error) {
      toast({
        title: "Errore upload",
        description: "Impossibile caricare il file",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-orange-600">
            <AlertTriangle className="h-5 w-5" />
            Richiedi Assistenza
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {ticketId && (
            <div className="text-sm text-muted-foreground bg-muted p-2 rounded">
              Ticket collegato: {ticketId.slice(0, 8)}...
            </div>
          )}

          <div>
            <Label className="text-sm font-medium mb-2 block">Tipo problema</Label>
            <RadioGroup value={problemType} onValueChange={setProblemType}>
              {PROBLEM_TYPES.map((type) => (
                <div key={type.value} className="flex items-center space-x-2">
                  <RadioGroupItem value={type.value} id={type.value} />
                  <Label htmlFor={type.value} className="font-normal cursor-pointer">
                    {type.label}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div>
            <Label htmlFor="description" className="text-sm font-medium mb-2 block">
              Descrizione
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrivi il problema in dettaglio..."
              rows={4}
            />
          </div>

          {/* Attachments */}
          <div>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              multiple
              accept="image/*"
              capture="environment"
              onChange={(e) => handleFileUpload(e.target.files)}
            />

            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Camera className="h-4 w-4 mr-2" />
              )}
              Aggiungi foto
            </Button>

            {attachments.length > 0 && (
              <div className="flex gap-2 flex-wrap mt-2">
                {attachments.map((att, index) => (
                  <div key={index} className="relative">
                    {att.file_type?.startsWith("image/") ? (
                      <img
                        src={att.file_url}
                        alt={att.file_name}
                        className="w-16 h-16 object-cover rounded"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-muted rounded flex items-center justify-center">
                        <ImageIcon className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    <button
                      onClick={() => removeAttachment(index)}
                      className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!problemType || !description.trim() || requestAssistance.isPending}
              className="flex-1 bg-orange-600 hover:bg-orange-700"
            >
              {requestAssistance.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <AlertTriangle className="h-4 w-4 mr-2" />
              )}
              Invia Richiesta
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
