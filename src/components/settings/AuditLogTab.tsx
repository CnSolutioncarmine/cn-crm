import { useState, useMemo } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import {
  Activity,
  Plus,
  Edit,
  Trash2,
  ChevronDown,
  ChevronRight,
  Search,
  Calendar,
  Filter,
  User,
  Database,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuditLogsPaginated, AuditLog as AuditLogType } from "@/hooks/useAuditLogs";
import { cn } from "@/lib/utils";

const tableLabels: Record<string, string> = {
  clients: "Clienti",
  machines: "Macchine",
  contracts: "Contratti",
  tickets: "Ticket",
  invoices: "Fatture",
  employees: "Dipendenti",
  quotes: "Preventivi",
  consumables: "Consumabili",
  companies: "Aziende",
  users: "Utenti",
};

const actionConfig: Record<string, { label: string; icon: typeof Plus; color: string }> = {
  INSERT: {
    label: "Creazione",
    icon: Plus,
    color: "text-green-600 bg-green-100 dark:bg-green-900/30",
  },
  UPDATE: {
    label: "Modifica",
    icon: Edit,
    color: "text-blue-600 bg-blue-100 dark:bg-blue-900/30",
  },
  DELETE: {
    label: "Eliminazione",
    icon: Trash2,
    color: "text-red-600 bg-red-100 dark:bg-red-900/30",
  },
};

interface AuditLogItemProps {
  log: AuditLogType;
}

const AuditLogItem = ({ log }: AuditLogItemProps) => {
  const [expanded, setExpanded] = useState(false);
  const config = actionConfig[log.action];
  const Icon = config?.icon || Activity;

  const getRecordLabel = () => {
    if (log.new_data) {
      const data = log.new_data as Record<string, any>;
      return (
        data.company_name ||
        data.name ||
        data.serial_number ||
        data.contract_number ||
        data.ticket_number ||
        data.invoice_number ||
        log.record_id.substring(0, 8)
      );
    }
    if (log.old_data) {
      const data = log.old_data as Record<string, any>;
      return (
        data.company_name ||
        data.name ||
        data.serial_number ||
        data.contract_number ||
        data.ticket_number ||
        data.invoice_number ||
        log.record_id.substring(0, 8)
      );
    }
    return log.record_id.substring(0, 8);
  };

  const renderChangedFields = () => {
    if (log.action === "UPDATE" && log.changed_fields && log.changed_fields.length > 0) {
      return (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Campi modificati:</p>
          <div className="flex flex-wrap gap-1">
            {log.changed_fields.map((field) => (
              <Badge key={field} variant="outline" className="text-xs">
                {field}
              </Badge>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  const renderDataDiff = () => {
    if (!log.old_data && !log.new_data) return null;

    return (
      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {log.old_data && (
          <div className="space-y-1">
            <p className="font-medium text-red-600">Prima:</p>
            <pre className="bg-red-50 dark:bg-red-900/20 p-2 rounded overflow-auto max-h-40 text-xs">
              {JSON.stringify(log.old_data, null, 2)}
            </pre>
          </div>
        )}
        {log.new_data && (
          <div className="space-y-1">
            <p className="font-medium text-green-600">Dopo:</p>
            <pre className="bg-green-50 dark:bg-green-900/20 p-2 rounded overflow-auto max-h-40 text-xs">
              {JSON.stringify(log.new_data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    );
  };

  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <div className="border-l-2 border-muted pl-4 py-3 hover:bg-muted/30 transition-colors">
        <CollapsibleTrigger asChild>
          <div className="flex items-start gap-3 cursor-pointer">
            <div className={cn("p-1.5 rounded-full", config?.color)}>
              <Icon className="w-3 h-3" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm">{config?.label || log.action}</span>
                <Badge variant="secondary" className="text-xs">
                  {tableLabels[log.table_name] || log.table_name}
                </Badge>
                <span className="text-sm text-muted-foreground truncate">
                  {getRecordLabel()}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {log.user_email || "Sistema"}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatDistanceToNow(new Date(log.created_at), {
                    addSuffix: true,
                    locale: it,
                  })}
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
              {expanded ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </Button>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="ml-8 mt-2 pb-2 border-t border-dashed pt-2">
            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                <span className="font-medium">Data:</span>{" "}
                {format(new Date(log.created_at), "dd/MM/yyyy HH:mm:ss", { locale: it })}
              </p>
              <p>
                <span className="font-medium">Record ID:</span> {log.record_id}
              </p>
              {log.ip_address && (
                <p>
                  <span className="font-medium">IP:</span> {log.ip_address}
                </p>
              )}
            </div>
            {renderChangedFields()}
            {renderDataDiff()}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

export function AuditLogTab() {
  const [tableName, setTableName] = useState<string>("all");
  const [action, setAction] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const limit = 50;

  const { data: logs, isLoading } = useAuditLogsPaginated({
    tableName: tableName && tableName !== "all" ? tableName : undefined,
    action: action && action !== "all" ? (action as "INSERT" | "UPDATE" | "DELETE") : undefined,
    limit,
  });

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    if (!searchQuery) return logs;

    const query = searchQuery.toLowerCase();
    return logs.filter(
      (log) =>
        log.user_email?.toLowerCase().includes(query) ||
        log.record_id.toLowerCase().includes(query) ||
        log.table_name.toLowerCase().includes(query) ||
        JSON.stringify(log.new_data)?.toLowerCase().includes(query) ||
        JSON.stringify(log.old_data)?.toLowerCase().includes(query)
    );
  }, [logs, searchQuery]);

  const tables = ["all", "clients", "machines", "contracts", "tickets", "invoices", "employees"];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5" />
            Registro Attività
          </CardTitle>
          <CardDescription>
            Cronologia di tutte le modifiche nel sistema
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cerca per utente, record..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={tableName} onValueChange={setTableName}>
              <SelectTrigger className="w-full sm:w-40">
                <Database className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Tabella" />
              </SelectTrigger>
              <SelectContent>
                {tables.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t === "all" ? "Tutte" : tableLabels[t] || t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={action} onValueChange={setAction}>
              <SelectTrigger className="w-full sm:w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Azione" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte</SelectItem>
                <SelectItem value="INSERT">Creazione</SelectItem>
                <SelectItem value="UPDATE">Modifica</SelectItem>
                <SelectItem value="DELETE">Eliminazione</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Results count */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              {filteredLogs.length} {filteredLogs.length === 1 ? "risultato" : "risultati"}
            </span>
          </div>

          {/* Logs List */}
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="flex items-start gap-3 p-3">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="w-48 h-4" />
                    <Skeleton className="w-32 h-3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Nessuna attività trovata</p>
              <p className="text-sm mt-1">Prova a modificare i filtri di ricerca</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="pr-4">
                {filteredLogs.map((log) => (
                  <AuditLogItem key={log.id} log={log} />
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
