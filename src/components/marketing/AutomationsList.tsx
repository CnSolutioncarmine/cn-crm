import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  MoreHorizontal, 
  Search, 
  Trash2, 
  Edit,
  Zap,
  UserPlus,
  Target,
  Ticket,
  FileText,
  Cake,
  Settings
} from "lucide-react";
import { useMarketingAutomations, useUpdateMarketingAutomation, useDeleteMarketingAutomation } from "@/hooks/useMarketing";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Skeleton } from "@/components/ui/skeleton";

interface AutomationsListProps {
  onEdit: (automation?: any) => void;
}

const triggerIcons: Record<string, any> = {
  new_client: UserPlus,
  new_opportunity: Target,
  ticket_closed: Ticket,
  contract_expiring: FileText,
  birthday: Cake,
  custom: Settings,
};

const triggerLabels: Record<string, string> = {
  new_client: "Nuovo Cliente",
  new_opportunity: "Nuova Opportunità",
  ticket_closed: "Ticket Chiuso",
  contract_expiring: "Contratto in Scadenza",
  birthday: "Compleanno",
  custom: "Personalizzato",
};

export function AutomationsList({ onEdit }: AutomationsListProps) {
  const [search, setSearch] = useState("");
  const { data: automations, isLoading } = useMarketingAutomations();
  const updateAutomation = useUpdateMarketingAutomation();
  const deleteAutomation = useDeleteMarketingAutomation();

  const filteredAutomations = automations?.filter(automation =>
    automation.name.toLowerCase().includes(search.toLowerCase()) ||
    automation.description?.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggleActive = (id: string, currentStatus: boolean) => {
    updateAutomation.mutate({ id, is_active: !currentStatus });
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Automazioni</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Automazioni Marketing</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Cerca automazioni..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredAutomations?.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Zap className="mx-auto h-12 w-12 mb-4 opacity-50" />
            <p>Nessuna automazione trovata</p>
            <p className="text-sm">Crea la tua prima automazione per inviare email automatiche</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Automazione</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Esecuzioni</TableHead>
                <TableHead>Ultima Esecuzione</TableHead>
                <TableHead>Attiva</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAutomations?.map((automation) => {
                const TriggerIcon = triggerIcons[automation.trigger_type] || Zap;
                return (
                  <TableRow key={automation.id}>
                    <TableCell>
                      <div className="font-medium">{automation.name}</div>
                      {automation.description && (
                        <div className="text-sm text-muted-foreground truncate max-w-xs">
                          {automation.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <TriggerIcon className="h-4 w-4 text-muted-foreground" />
                        <span>{triggerLabels[automation.trigger_type]}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {automation.execution_count} volte
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {automation.last_executed_at
                        ? format(new Date(automation.last_executed_at), "dd MMM yyyy HH:mm", { locale: it })
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={automation.is_active}
                        onCheckedChange={() => handleToggleActive(automation.id, automation.is_active)}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onEdit(automation)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Modifica
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => deleteAutomation.mutate(automation.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Elimina
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
