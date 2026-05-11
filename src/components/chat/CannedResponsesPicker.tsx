import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Zap, Search, Plus, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { CannedResponsesManager } from './CannedResponsesManager';

interface CannedResponse {
  id: string;
  title: string;
  content: string;
  category: string | null;
  shortcut: string | null;
  usage_count: number;
}

interface CannedResponsesPickerProps {
  onSelect: (content: string) => void;
  disabled?: boolean;
  className?: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  reset: '🔄',
  warranty: '📋',
  maintenance: '🔧',
  error: '⚠️',
  toner: '🎨',
  greeting: '👋',
  closing: '✅',
  default: '💬',
};

const CATEGORY_LABELS: Record<string, string> = {
  reset: 'Reset',
  warranty: 'Garanzia',
  maintenance: 'Manutenzione',
  error: 'Errori',
  toner: 'Toner',
  greeting: 'Saluti',
  closing: 'Chiusura',
};

export function CannedResponsesPicker({ 
  onSelect, 
  disabled,
  className 
}: CannedResponsesPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [managerOpen, setManagerOpen] = useState(false);
  const { user } = useAuthContext();

  const { data: responses = [], isLoading } = useQuery({
    queryKey: ['canned-responses', user?.id],
    queryFn: async () => {
      if (!user) return [];
      
      // Get company_id from employees table
      const { data: empData } = await supabase
        .from('employees')
        .select('company_id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (!empData?.company_id) return [];
      
      const { data, error } = await supabase
        .from('canned_responses')
        .select('*')
        .eq('company_id', empData.company_id)
        .eq('is_active', true)
        .order('usage_count', { ascending: false });

      if (error) throw error;
      return data as CannedResponse[];
    },
    enabled: !!user,
  });

  const filteredResponses = responses.filter(r => 
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.content.toLowerCase().includes(search.toLowerCase()) ||
    r.shortcut?.toLowerCase().includes(search.toLowerCase())
  );

  const groupedResponses = filteredResponses.reduce((acc, response) => {
    const category = response.category || 'default';
    if (!acc[category]) acc[category] = [];
    acc[category].push(response);
    return acc;
  }, {} as Record<string, CannedResponse[]>);

  const handleSelect = async (response: CannedResponse) => {
    onSelect(response.content);
    setOpen(false);
    setSearch('');

    // Increment usage count
    await supabase
      .from('canned_responses')
      .update({ usage_count: response.usage_count + 1 })
      .eq('id', response.id);
  };

  const handleOpenManager = () => {
    setOpen(false);
    setManagerOpen(true);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("h-9 w-9 text-muted-foreground hover:text-foreground", className)}
            disabled={disabled}
            title="Risposte rapide"
          >
            <Zap className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start" side="top">
          <div className="border-b p-2">
            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Zap className="h-4 w-4" />
                <span>Risposte Rapide</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleOpenManager}
                title="Gestisci risposte"
              >
                <Settings className="h-4 w-4" />
              </Button>
            </div>
            <div className="relative mt-2">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cerca o digita /..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8"
              />
            </div>
          </div>
          
          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="p-4 text-center text-muted-foreground text-sm">
                Caricamento...
              </div>
            ) : Object.keys(groupedResponses).length === 0 ? (
              <div className="p-4 text-center">
                <p className="text-muted-foreground text-sm mb-3">
                  {search ? 'Nessuna risposta trovata' : 'Nessuna risposta configurata'}
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleOpenManager}
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Crea risposta
                </Button>
              </div>
            ) : (
              <>
                {Object.entries(groupedResponses).map(([category, items]) => (
                  <div key={category} className="p-2">
                    <div className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-muted-foreground uppercase">
                      <span>{CATEGORY_ICONS[category] || CATEGORY_ICONS.default}</span>
                      <span>{CATEGORY_LABELS[category] || category}</span>
                    </div>
                    {items.map((response) => (
                      <button
                        key={response.id}
                        onClick={() => handleSelect(response)}
                        className="w-full text-left px-2 py-2 rounded-md hover:bg-muted transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm">{response.title}</span>
                          {response.shortcut && (
                            <Badge variant="outline" className="text-xs">
                              {response.shortcut}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                          {response.content}
                        </p>
                      </button>
                    ))}
                  </div>
                ))}
                {/* Add new button at bottom */}
                <div className="p-2 border-t">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={handleOpenManager}
                    className="w-full gap-2 justify-start text-muted-foreground"
                  >
                    <Plus className="h-4 w-4" />
                    Aggiungi risposta rapida
                  </Button>
                </div>
              </>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      <CannedResponsesManager 
        open={managerOpen} 
        onOpenChange={setManagerOpen}
      />
    </>
  );
}
