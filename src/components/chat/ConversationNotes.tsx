import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StickyNote, Plus, Trash2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface ConversationNote {
  id: string;
  content: string;
  employee_name: string | null;
  created_by: string | null;
  created_at: string;
}

interface ConversationNotesProps {
  conversationId: string;
  className?: string;
}

export function ConversationNotes({ conversationId, className }: ConversationNotesProps) {
  const [newNote, setNewNote] = useState('');
  const { employee, user } = useAuthContext();
  const queryClient = useQueryClient();

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['conversation-notes', conversationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('conversation_notes')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as ConversationNote[];
    },
    enabled: !!conversationId,
  });

  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      // Get company_id from employees table
      let companyId: string | null = null;
      if (user) {
        const { data: empData } = await supabase
          .from('employees')
          .select('company_id')
          .eq('user_id', user.id)
          .maybeSingle();
        companyId = empData?.company_id || null;
      }

      const { data, error } = await supabase
        .from('conversation_notes')
        .insert({
          conversation_id: conversationId,
          company_id: companyId,
          content,
          created_by: user?.id,
          employee_name: employee ? `${employee.first_name} ${employee.last_name}` : null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation-notes', conversationId] });
      setNewNote('');
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      const { error } = await supabase
        .from('conversation_notes')
        .delete()
        .eq('id', noteId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversation-notes', conversationId] });
    },
  });

  const handleAddNote = () => {
    if (!newNote.trim()) return;
    addNoteMutation.mutate(newNote.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleAddNote();
    }
  };

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header */}
      <div className="flex items-center gap-2 p-3 border-b">
        <StickyNote className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium text-sm">Note Interne</span>
        <span className="text-xs text-muted-foreground">({notes.length})</span>
      </div>

      {/* Notes list */}
      <ScrollArea className="flex-1 p-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : notes.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            <StickyNote className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>Nessuna nota per questa conversazione</p>
            <p className="text-xs mt-1">Le note sono visibili solo agli operatori</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((note) => (
              <div 
                key={note.id} 
                className="group relative bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800/50 rounded-lg p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="h-6 w-6 flex-shrink-0">
                      <AvatarFallback className="text-xs bg-yellow-200 dark:bg-yellow-800">
                        {note.employee_name?.[0]?.toUpperCase() || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <span className="text-xs font-medium truncate block">
                        {note.employee_name || 'Operatore'}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {format(new Date(note.created_at), "dd MMM 'alle' HH:mm", { locale: it })}
                      </span>
                    </div>
                  </div>
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    onClick={() => deleteNoteMutation.mutate(note.id)}
                    disabled={deleteNoteMutation.isPending}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
                
                <p className="text-sm mt-2 whitespace-pre-wrap">{note.content}</p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Add note input */}
      <div className="p-3 border-t">
        <Textarea
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Aggiungi una nota privata... (Ctrl+Enter per inviare)"
          className="min-h-[60px] text-sm resize-none"
        />
        <div className="flex justify-between items-center mt-2">
          <span className="text-xs text-muted-foreground">
            Solo operatori possono vedere queste note
          </span>
          <Button
            size="sm"
            onClick={handleAddNote}
            disabled={!newNote.trim() || addNoteMutation.isPending}
          >
            {addNoteMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Plus className="h-4 w-4 mr-1" />
                Aggiungi
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
