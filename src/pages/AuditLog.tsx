import { useState, useMemo } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  History, 
  Search, 
  Filter, 
  Download, 
  Plus, 
  Pencil, 
  Trash2,
  User,
  Clock,
  ChevronDown,
  ChevronUp,
  Database,
  X,
  BarChart3,
  FileSpreadsheet
} from "lucide-react";
import { exportToExcel } from '@/utils/exportUtils';
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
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
  invoice_lines: "Righe Fattura",
  products: "Prodotti",
  employees: "Dipendenti",
  purchase_orders: "Ordini Acquisto",
  suppliers: "Fornitori",
  billing_schedules: "Piano Fatturazione",
  consumables: "Materiali",
  warehouse_movements: "Movimenti Magazzino",
};

const actionConfig: Record<string, { 
  icon: typeof Plus; 
  label: string; 
  color: string;
  bgColor: string;
}> = {
  INSERT: { 
    icon: Plus, 
    label: "Creato", 
    color: "text-green-600",
    bgColor: "bg-green-100 dark:bg-green-900/30"
  },
  UPDATE: { 
    icon: Pencil, 
    label: "Modificato", 
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30"
  },
  DELETE: { 
    icon: Trash2, 
    label: "Eliminato", 
    color: "text-red-600",
    bgColor: "bg-red-100 dark:bg-red-900/30"
  },
};

const fieldLabels: Record<string, string> = {
  company_name: "Ragione Sociale",
  vat_number: "P.IVA",
  fiscal_code: "Codice Fiscale",
  status: "Stato",
  legal_address: "Indirizzo Legale",
  installation_address: "Indirizzo Installazione",
  decision_maker_name: "Decisore",
  tech_contact_name: "Contatto Tecnico",
  brand: "Marca",
  model: "Modello",
  serial_number: "Matricola",
  counter_mono: "Contatore B/N",
  counter_color: "Contatore Colore",
  monthly_fee: "Canone Mensile",
  included_copies_bw: "Copie B/N Incluse",
  included_copies_color: "Copie Colore Incluse",
  contract_type: "Tipo Contratto",
  notes: "Note",
  subject: "Oggetto",
  priority: "Priorità",
  assigned_to: "Assegnato a",
  total_amount: "Totale",
  invoice_number: "Numero Fattura",
  quantity: "Quantità",
  unit_price: "Prezzo Unitario",
  name: "Nome",
  email: "Email",
  phone: "Telefono",
};

const formatFieldName = (field: string): string => {
  return fieldLabels[field] || field.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
};

const formatValue = (value: unknown): string => {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Sì" : "No";
  if (typeof value === "number") {
    if (Number.isInteger(value)) return value.toLocaleString("it-IT");
    return value.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
      try {
        return format(new Date(value), "dd/MM/yyyy", { locale: it });
      } catch {
        return value;
      }
    }
    return value;
  }
  return JSON.stringify(value);
};

interface AuditLogItemProps {
  log: AuditLogType;
}

const AuditLogItem = ({ log }: AuditLogItemProps) => {
  const [expanded, setExpanded] = useState(false);
  const config = actionConfig[log.action];
  const Icon = config.icon;

  const changedFields = log.changed_fields || [];
  const hasChanges = changedFields.length > 0 && log.action === "UPDATE";

  return (
    <div className="border-b last:border-b-0 py-4">
      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${config.bgColor}`}>
          <Icon className={`h-5 w-5 ${config.color}`} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <Badge variant="outline" className={config.color}>
              {config.label}
            </Badge>
            <Badge variant="secondary">
              {tableLabels[log.table_name] || log.table_name}
            </Badge>
            {hasChanges && (
              <span className="text-xs text-muted-foreground">
                {changedFields.length} camp{changedFields.length === 1 ? "o" : "i"} modificat{changedFields.length === 1 ? "o" : "i"}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {format(new Date(log.created_at), "dd MMM yyyy, HH:mm:ss", { locale: it })}
            </span>
            {log.user_email && (
              <span className="flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                {log.user_email}
              </span>
            )}
            <span className="flex items-center gap-1 font-mono text-xs">
              <Database className="h-3 w-3" />
              {log.record_id.slice(0, 8)}...
            </span>
          </div>

          {(hasChanges || log.action === "INSERT") && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 mt-2"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Nascondi dettagli" : "Mostra dettagli"}
              {expanded ? (
                <ChevronUp className="h-4 w-4 ml-1" />
              ) : (
                <ChevronDown className="h-4 w-4 ml-1" />
              )}
            </Button>
          )}

          {expanded && hasChanges && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-2">
              {changedFields.map((field) => {
                const oldValue = log.old_data?.[field];
                const newValue = log.new_data?.[field];
                
                return (
                  <div key={field} className="text-sm">
                    <span className="font-medium text-foreground">
                      {formatFieldName(field)}:
                    </span>
                    <div className="flex items-center gap-2 mt-0.5 ml-2">
                      <span className="text-red-600 line-through text-xs bg-red-100 dark:bg-red-900/30 px-1.5 py-0.5 rounded">
                        {formatValue(oldValue)}
                      </span>
                      <span className="text-muted-foreground">→</span>
                      <span className="text-green-600 text-xs bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 rounded">
                        {formatValue(newValue)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {expanded && log.action === "INSERT" && log.new_data && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {Object.entries(log.new_data)
                .filter(([key]) => !["id", "created_at", "updated_at", "company_id"].includes(key))
                .filter(([, value]) => value !== null && value !== "")
                .slice(0, 10)
                .map(([key, value]) => (
                  <div key={key} className="flex gap-1">
                    <span className="text-muted-foreground">{formatFieldName(key)}:</span>
                    <span className="font-medium truncate">{formatValue(value)}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default function AuditLog() {
  const [tableName, setTableName] = useState<string>("all");
  const [action, setAction] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [page, setPage] = useState(1);
  const limit = 50;

  const { data: logs, isLoading } = useAuditLogsPaginated({
    tableName: tableName && tableName !== "all" ? tableName : undefined,
    action: action && action !== "all" ? action as "INSERT" | "UPDATE" | "DELETE" : undefined,
    dateFrom,
    dateTo,
    searchQuery,
    page,
    limit,
  });

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    return logs;
  }, [logs]);

  const hasFilters = (tableName && tableName !== "all") || (action && action !== "all") || dateFrom || dateTo || searchQuery;

  const clearFilters = () => {
    setTableName("all");
    setAction("all");
    setDateFrom(undefined);
    setDateTo(undefined);
    setSearchQuery("");
    setPage(1);
  };

  const exportToCSV = () => {
    if (!filteredLogs.length) return;
    
    const headers = ["Data", "Utente", "Tabella", "Azione", "Record ID", "Campi Modificati"];
    const rows = filteredLogs.map(log => [
      format(new Date(log.created_at), "yyyy-MM-dd HH:mm:ss"),
      log.user_email || "",
      tableLabels[log.table_name] || log.table_name,
      actionConfig[log.action]?.label || log.action,
      log.record_id,
      (log.changed_fields || []).join(", ")
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `audit_log_${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
  };

  const handleExportExcel = () => {
    if (!filteredLogs.length) return;
    const data = filteredLogs.map(log => ({
      'Data': format(new Date(log.created_at), "yyyy-MM-dd HH:mm:ss"),
      'Utente': log.user_email || '',
      'Tabella': log.table_name,
      'Azione': log.action,
      'Record ID': log.record_id,
      'Campi Modificati': (log.changed_fields || []).join(', '),
    }));
    exportToExcel(data, `audit_log_${format(new Date(), 'yyyy-MM-dd')}`, 'Audit Log');
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            <History className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Registro Attività</h1>
            <p className="text-sm text-muted-foreground">
              Cronologia completa delle modifiche ai dati
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportToCSV} variant="outline" disabled={!filteredLogs.length}>
            <Download className="h-4 w-4 mr-2" />
            CSV
          </Button>
          <Button onClick={handleExportExcel} variant="outline" disabled={!filteredLogs.length}>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filtri
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-6 px-2 ml-2">
                <X className="h-3 w-3 mr-1" />
                Pulisci
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Ricerca</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Email utente..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Tabella</Label>
              <Select value={tableName} onValueChange={setTableName}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutte le tabelle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le tabelle</SelectItem>
                  {Object.entries(tableLabels).map(([key, label]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Azione</Label>
              <Select value={action} onValueChange={setAction}>
                <SelectTrigger>
                  <SelectValue placeholder="Tutte le azioni" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tutte le azioni</SelectItem>
                  <SelectItem value="INSERT">Creazione</SelectItem>
                  <SelectItem value="UPDATE">Modifica</SelectItem>
                  <SelectItem value="DELETE">Eliminazione</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Da</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    {dateFrom ? format(dateFrom, "dd/MM/yyyy") : "Seleziona data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dateFrom}
                    onSelect={setDateFrom}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">A</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    {dateTo ? format(dateTo, "dd/MM/yyyy") : "Seleziona data"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dateTo}
                    onSelect={setDateTo}
                    locale={it}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span>Risultati</span>
            {filteredLogs.length > 0 && (
              <Badge variant="secondary">{filteredLogs.length} record</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex gap-4 py-4 border-b">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-64" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-12">
              <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Nessun log trovato</p>
              {hasFilters && (
                <Button variant="link" onClick={clearFilters}>
                  Prova a rimuovere i filtri
                </Button>
              )}
            </div>
          ) : (
            <>
              <ScrollArea className="h-[600px]">
                <div className="pr-4">
                  {filteredLogs.map((log) => (
                    <AuditLogItem key={log.id} log={log} />
                  ))}
                </div>
              </ScrollArea>
              
              {/* Pagination */}
              <div className="flex items-center justify-between pt-4 border-t mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Precedente
                </Button>
                <span className="text-sm text-muted-foreground">
                  Pagina {page}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(p => p + 1)}
                  disabled={filteredLogs.length < limit}
                >
                  Successiva
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
