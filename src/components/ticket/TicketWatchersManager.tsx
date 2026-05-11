import { useState } from 'react';
import { Eye, EyeOff, Plus, X, Bell, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useTicketWatchers, useAddTicketWatcher, useRemoveTicketWatcher, useUpdateWatcherPreferences } from '@/hooks/useTicketWatchers';
import { useEmployees } from '@/hooks/useEmployees';
import { toast } from 'sonner';

interface TicketWatchersManagerProps {
  ticketId: string;
}

export function TicketWatchersManager({ ticketId }: TicketWatchersManagerProps) {
  const [open, setOpen] = useState(false);
  const { data: watchers, isLoading } = useTicketWatchers(ticketId);
  const { data: employees } = useEmployees();
  const addWatcher = useAddTicketWatcher();
  const removeWatcher = useRemoveTicketWatcher();
  const updatePreferences = useUpdateWatcherPreferences();

  const watcherEmployeeIds = watchers?.map(w => w.employee_id) || [];
  const availableEmployees = employees?.filter(e => !watcherEmployeeIds.includes(e.id)) || [];

  const handleAddWatcher = async (employeeId: string) => {
    try {
      await addWatcher.mutateAsync({ ticketId, employeeId });
      toast.success('Osservatore aggiunto');
      setOpen(false);
    } catch (error) {
      toast.error('Errore nell\'aggiunta dell\'osservatore');
    }
  };

  const handleRemoveWatcher = async (watcherId: string, employeeId: string) => {
    try {
      await removeWatcher.mutateAsync({ ticketId, employeeId });
      toast.success('Osservatore rimosso');
    } catch (error) {
      toast.error('Errore nella rimozione dell\'osservatore');
    }
  };

  const handleToggleNotification = async (watcherId: string, type: 'email' | 'app', value: boolean, currentWatcher: { notification_email: boolean; notification_app: boolean }) => {
    try {
      await updatePreferences.mutateAsync({
        id: watcherId,
        notificationEmail: type === 'email' ? value : currentWatcher.notification_email,
        notificationApp: type === 'app' ? value : currentWatcher.notification_app,
      });
    } catch (error) {
      toast.error('Errore nell\'aggiornamento delle notifiche');
    }
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || '??';
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Osservatori</span>
          <Badge variant="secondary" className="text-xs">
            {watchers?.length || 0}
          </Badge>
        </div>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="sm">
              <Plus className="h-4 w-4 mr-1" />
              Aggiungi
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-0" align="end">
            <Command>
              <CommandInput placeholder="Cerca dipendente..." />
              <CommandList>
                <CommandEmpty>Nessun dipendente trovato</CommandEmpty>
                <CommandGroup>
                  {availableEmployees.map(employee => (
                    <CommandItem
                      key={employee.id}
                      onSelect={() => handleAddWatcher(employee.id)}
                      className="cursor-pointer"
                    >
                      <Avatar className="h-6 w-6 mr-2">
                        <AvatarFallback className="text-xs">
                          {getInitials(employee.first_name, employee.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <span>{employee.first_name} {employee.last_name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Caricamento...</div>
      ) : watchers && watchers.length > 0 ? (
        <div className="space-y-2">
          {watchers.map(watcher => (
            <div
              key={watcher.id}
              className="flex items-center justify-between p-2 rounded-lg bg-muted/50"
            >
              <div className="flex items-center gap-2">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="text-xs">
                    {getInitials(watcher.employee?.first_name, watcher.employee?.last_name)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm">
                  {watcher.employee?.first_name} {watcher.employee?.last_name}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <Mail className={`h-3.5 w-3.5 ${watcher.notification_email ? 'text-primary' : 'text-muted-foreground'}`} />
                  <Switch
                    checked={watcher.notification_email}
                    onCheckedChange={(checked) => handleToggleNotification(watcher.id, 'email', checked, watcher)}
                    className="scale-75"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <Bell className={`h-3.5 w-3.5 ${watcher.notification_app ? 'text-primary' : 'text-muted-foreground'}`} />
                  <Switch
                    checked={watcher.notification_app}
                    onCheckedChange={(checked) => handleToggleNotification(watcher.id, 'app', checked, watcher)}
                    className="scale-75"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => handleRemoveWatcher(watcher.id, watcher.employee_id)}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-2">
          Nessun osservatore
        </p>
      )}
    </div>
  );
}
