import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Loader2, UserPlus, Wrench } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';

interface TransferToChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
}

export function TransferToChatDialog({ open, onOpenChange, conversationId }: TransferToChatDialogProps) {
  const [selectedTechId, setSelectedTechId] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);
  const { toast } = useToast();

  const { data: technicians, isLoading } = useQuery({
    queryKey: ['technicians-for-transfer'],
    queryFn: async () => {
      const { data, error } = await (supabase
        .from('employees')
        .select('id, first_name, last_name, user_id, company_role')
        .or('is_technician.eq.true,company_role.eq.tecnico') as any)
        .eq('is_active', true);
      if (error) throw error;
      return (data || []) as Array<{ id: string; first_name: string; last_name: string; user_id: string | null; company_role: string }>;
    },
    enabled: open,
  });

  const handleTransfer = async () => {
    if (!selectedTechId) return;
    setTransferring(true);

    try {
      const tech = technicians?.find(t => t.id === selectedTechId);
      if (!tech?.user_id) throw new Error('Tecnico senza user_id');

      // Update conversation with assigned technician
      const { error: updateError } = await supabase
        .from('customer_ai_conversations')
        .update({ assigned_technician_id: tech.user_id })
        .eq('id', conversationId);

      if (updateError) throw updateError;

      // Send system message
      const { error: msgError } = await supabase
        .from('customer_ai_messages')
        .insert({
          conversation_id: conversationId,
          role: 'system',
          content: `Chat trasferita al tecnico ${tech.first_name} ${tech.last_name}`,
        });

      if (msgError) throw msgError;

      toast({
        title: 'Chat trasferita',
        description: `Assegnata a ${tech.first_name} ${tech.last_name}`,
      });

      onOpenChange(false);
      setSelectedTechId(null);
    } catch (error) {
      toast({
        title: 'Errore',
        description: 'Impossibile trasferire la chat',
        variant: 'destructive',
      });
    } finally {
      setTransferring(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Trasferisci a Tecnico
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[300px]">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : technicians?.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nessun tecnico disponibile</p>
          ) : (
            <div className="space-y-2">
              {technicians?.map((tech) => (
                <button
                  key={tech.id}
                  onClick={() => setSelectedTechId(tech.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                    selectedTechId === tech.id
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-accent'
                  }`}
                >
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-primary/10">
                      <Wrench className="h-4 w-4 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="text-sm font-medium">{tech.first_name} {tech.last_name}</p>
                    <p className="text-xs text-muted-foreground">Tecnico</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleTransfer} disabled={!selectedTechId || transferring}>
            {transferring && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Trasferisci
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
