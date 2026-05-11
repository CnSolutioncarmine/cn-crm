import { format, differenceInDays, isPast } from "date-fns";
import { it } from "date-fns/locale";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  FileText, 
  MoreVertical,
  Euro,
  Send,
  Eye
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";

interface CustomerLedgerTableProps {
  entries: any[];
  isLoading: boolean;
  searchQuery: string;
}

export function CustomerLedgerTable({ entries, isLoading, searchQuery }: CustomerLedgerTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  const filteredEntries = entries.filter(entry => 
    entry.client?.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    entry.document_number?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredEntries.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEntries.map(e => e.id));
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12"></TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead>Scadenza</TableHead>
                <TableHead>Importo</TableHead>
                <TableHead>Pagato</TableHead>
                <TableHead>Saldo</TableHead>
                <TableHead>Stato</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[1, 2, 3, 4, 5].map(i => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  if (filteredEntries.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">Nessuna scadenza trovata</h3>
          <p className="text-muted-foreground">
            {searchQuery ? "Prova a modificare la ricerca" : "Non ci sono scadenze aperte"}
          </p>
        </CardContent>
      </Card>
    );
  }

  const getStatusBadge = (entry: any) => {
    if (entry.status === 'chiuso') {
      return <Badge className="bg-green-500">Pagato</Badge>;
    }
    
    const dueDate = new Date(entry.due_date);
    const today = new Date();
    const daysOverdue = differenceInDays(today, dueDate);
    
    if (daysOverdue > 60) {
      return <Badge variant="destructive">Scaduto +60gg</Badge>;
    } else if (daysOverdue > 30) {
      return <Badge variant="destructive">Scaduto +30gg</Badge>;
    } else if (daysOverdue > 0) {
      return <Badge variant="destructive">Scaduto</Badge>;
    } else if (daysOverdue > -7) {
      return <Badge className="bg-amber-500">In scadenza</Badge>;
    }
    return <Badge variant="secondary">A scadere</Badge>;
  };

  return (
    <Card>
      <CardContent className="p-0">
        {selectedIds.length > 0 && (
          <div className="p-3 bg-muted/50 border-b flex items-center justify-between">
            <span className="text-sm">{selectedIds.length} selezionati</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <Send className="h-4 w-4 mr-2" />
                Invia Sollecito
              </Button>
              <Button variant="outline" size="sm">
                <Euro className="h-4 w-4 mr-2" />
                Registra Incasso
              </Button>
            </div>
          </div>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <Checkbox
                  checked={selectedIds.length === filteredEntries.length && filteredEntries.length > 0}
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Scadenza</TableHead>
              <TableHead className="text-right">Importo</TableHead>
              <TableHead className="text-right">Pagato</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEntries.map((entry) => {
              const isOverdue = entry.status !== 'chiuso' && isPast(new Date(entry.due_date));
              
              return (
                <TableRow 
                  key={entry.id}
                  className={isOverdue ? "bg-destructive/5" : ""}
                >
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(entry.id)}
                      onCheckedChange={() => toggleSelect(entry.id)}
                    />
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{entry.client?.company_name}</p>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{entry.document_number}</p>
                      <p className="text-sm text-muted-foreground">
                        {entry.document_date 
                          ? format(new Date(entry.document_date), "dd/MM/yyyy", { locale: it })
                          : "-"
                        }
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className={isOverdue ? "text-destructive font-medium" : ""}>
                    {entry.due_date 
                      ? format(new Date(entry.due_date), "dd/MM/yyyy", { locale: it })
                      : "-"
                    }
                  </TableCell>
                  <TableCell className="text-right">
                    €{entry.amount?.toLocaleString() || 0}
                  </TableCell>
                  <TableCell className="text-right text-green-600">
                    €{entry.paid_amount?.toLocaleString() || 0}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    €{entry.balance?.toLocaleString() || 0}
                  </TableCell>
                  <TableCell>
                    {getStatusBadge(entry)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem>
                          <Eye className="h-4 w-4 mr-2" />
                          Dettaglio
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Euro className="h-4 w-4 mr-2" />
                          Registra Incasso
                        </DropdownMenuItem>
                        <DropdownMenuItem>
                          <Send className="h-4 w-4 mr-2" />
                          Invia Sollecito
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
