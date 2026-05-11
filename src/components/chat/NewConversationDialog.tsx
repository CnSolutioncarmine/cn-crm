import React, { useState } from 'react';
import { useCreateConversation, ChatType, ConversationType } from '@/hooks/useChat';
import { useEmployees } from '@/hooks/useEmployees';
import { useAuthContext } from '@/contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Search, MessageSquare, Users, Hash, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NewConversationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chatType: ChatType;
  onSuccess?: (conversationId: string) => void;
}

export function NewConversationDialog({
  open,
  onOpenChange,
  chatType,
  onSuccess,
}: NewConversationDialogProps) {
  const [conversationType, setConversationType] = useState<'direct' | 'group' | 'channel'>('direct');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');

  const { user } = useAuthContext();
  const { data: employees, isLoading } = useEmployees();
  const createConversation = useCreateConversation();

  const filteredEmployees = employees?.filter(emp => {
    if (emp.user_id === user?.id) return false;
    if (!search) return true;
    const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
    return fullName.includes(search.toLowerCase());
  });

  const handleUserToggle = (userId: string) => {
    if (conversationType === 'direct') {
      setSelectedUsers([userId]);
    } else {
      setSelectedUsers(prev =>
        prev.includes(userId)
          ? prev.filter(id => id !== userId)
          : [...prev, userId]
      );
    }
  };

  const handleCreate = async () => {
    if (selectedUsers.length === 0) return;

    try {
      const result = await createConversation.mutateAsync({
        chatType,
        conversationType: conversationType as ConversationType,
        name: conversationType !== 'direct' ? name : undefined,
        description: conversationType === 'channel' ? description : undefined,
        memberIds: selectedUsers,
      });

      onSuccess?.(result.id);
      handleClose();
    } catch (error) {
      console.error('Error creating conversation:', error);
    }
  };

  const handleClose = () => {
    setSelectedUsers([]);
    setName('');
    setDescription('');
    setSearch('');
    setConversationType('direct');
    onOpenChange(false);
  };

  const getSelectedEmployee = (userId: string) => {
    return employees?.find(e => e.user_id === userId);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuova conversazione</DialogTitle>
        </DialogHeader>

        <Tabs value={conversationType} onValueChange={(v) => {
          setConversationType(v as 'direct' | 'group' | 'channel');
          setSelectedUsers([]);
        }}>
          <TabsList className="w-full">
            <TabsTrigger value="direct" className="flex-1">
              <MessageSquare className="h-4 w-4 mr-1" />
              Diretta
            </TabsTrigger>
            <TabsTrigger value="group" className="flex-1">
              <Users className="h-4 w-4 mr-1" />
              Gruppo
            </TabsTrigger>
            <TabsTrigger value="channel" className="flex-1">
              <Hash className="h-4 w-4 mr-1" />
              Canale
            </TabsTrigger>
          </TabsList>

          <div className="mt-4 space-y-4">
            {/* Group/Channel Name */}
            {conversationType !== 'direct' && (
              <div className="space-y-2">
                <Label htmlFor="name">
                  Nome {conversationType === 'group' ? 'gruppo' : 'canale'}
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={conversationType === 'group' ? 'Es. Team Marketing' : 'Es. annunci-aziendali'}
                />
              </div>
            )}

            {/* Channel Description */}
            {conversationType === 'channel' && (
              <div className="space-y-2">
                <Label htmlFor="description">Descrizione</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrivi lo scopo del canale..."
                  rows={2}
                />
              </div>
            )}

            {/* Selected Users */}
            {selectedUsers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedUsers.map(userId => {
                  const emp = getSelectedEmployee(userId);
                  if (!emp) return null;
                  return (
                    <Badge key={userId} variant="secondary" className="gap-1">
                      {emp.first_name} {emp.last_name}
                      <X
                        className="h-3 w-3 cursor-pointer"
                        onClick={() => handleUserToggle(userId)}
                      />
                    </Badge>
                  );
                })}
              </div>
            )}

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca colleghi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Users List */}
            <ScrollArea className="h-64">
              {isLoading ? (
                <p className="text-center text-muted-foreground py-4">Caricamento...</p>
              ) : filteredEmployees?.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nessun utente trovato</p>
              ) : (
                <div className="space-y-1">
                  {filteredEmployees?.map(emp => {
                    if (!emp.user_id) return null;
                    const isSelected = selectedUsers.includes(emp.user_id);

                    return (
                      <button
                        key={emp.id}
                        onClick={() => emp.user_id && handleUserToggle(emp.user_id)}
                        className={cn(
                          "w-full flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors",
                          isSelected && "bg-muted"
                        )}
                      >
                        {conversationType !== 'direct' && (
                          <Checkbox checked={isSelected} />
                        )}
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">
                            {emp.first_name[0]}{emp.last_name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 text-left">
                          <p className="font-medium text-sm">
                            {emp.first_name} {emp.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">{emp.job_title || emp.company_role}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </div>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Annulla
          </Button>
          <Button
            onClick={handleCreate}
            disabled={
              selectedUsers.length === 0 ||
              (conversationType !== 'direct' && !name.trim()) ||
              createConversation.isPending
            }
          >
            {createConversation.isPending ? 'Creazione...' : 'Crea'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
