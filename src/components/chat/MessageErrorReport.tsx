import { useState } from 'react';
import { Flag, Loader2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface MessageErrorReportProps {
  messageId: string;
  messageContent: string;
  conversationId?: string | null;
  companyId?: string | null;
}

const issueTypes = [
  { value: 'incorrect_info', label: 'Informazione errata' },
  { value: 'wrong_coverage', label: 'Copertura contratto sbagliata' },
  { value: 'rude_response', label: 'Risposta inappropriata' },
  { value: 'other', label: 'Altro' },
];

export function MessageErrorReport({
  messageId,
  messageContent,
  conversationId,
  companyId,
}: MessageErrorReportProps) {
  const [open, setOpen] = useState(false);
  const [issueType, setIssueType] = useState<string>('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!issueType) {
      toast.error('Seleziona il tipo di problema');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('ai_message_error_reports')
        .insert({
          message_id: messageId,
          message_content: messageContent.slice(0, 2000), // Limit content length
          conversation_id: conversationId,
          company_id: companyId,
          issue_type: issueType,
          customer_description: description.trim() || null,
        });

      if (error) throw error;

      setSubmitted(true);
      toast.success('Grazie per la segnalazione!');
      
      // Close after a delay
      setTimeout(() => {
        setOpen(false);
      }, 1500);
    } catch (error) {
      console.error('Error submitting report:', error);
      toast.error('Errore durante l\'invio');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      // Reset state when closing
      setIssueType('');
      setDescription('');
      setSubmitted(false);
    }
  };

  if (submitted) {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 text-emerald-500"
        disabled
      >
        <Check className="h-3 w-3" />
      </Button>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-950/50 rounded-full"
          title="Segnala errore"
        >
          <Flag className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sm">Segnala un problema</h4>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => setOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          <RadioGroup value={issueType} onValueChange={setIssueType}>
            {issueTypes.map((type) => (
              <div key={type.value} className="flex items-center space-x-2">
                <RadioGroupItem value={type.value} id={type.value} />
                <Label htmlFor={type.value} className="text-sm cursor-pointer">
                  {type.label}
                </Label>
              </div>
            ))}
          </RadioGroup>

          <Textarea
            placeholder="Descrivi cosa non è corretto (opzionale)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="text-sm"
            maxLength={500}
          />

          <Button
            className="w-full"
            size="sm"
            onClick={handleSubmit}
            disabled={isSubmitting || !issueType}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Invio...
              </>
            ) : (
              'Invia Segnalazione'
            )}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
