import { format } from "date-fns";
import { it } from "date-fns/locale";
import { 
  Plus, 
  Pencil, 
  Trash2, 
  User, 
  Clock,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditLog } from "@/hooks/useAuditLogs";

interface AuditTimelineProps {
  logs: AuditLog[];
  isLoading?: boolean;
  title?: string;
  maxHeight?: string;
}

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
    bgColor: "bg-green-100"
  },
  UPDATE: { 
    icon: Pencil, 
    label: "Modificato", 
    color: "text-blue-600",
    bgColor: "bg-blue-100"
  },
  DELETE: { 
    icon: Trash2, 
    label: "Eliminato", 
    color: "text-red-600",
    bgColor: "bg-red-100"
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
  decision_maker_email: "Email Decisore",
  decision_maker_phone: "Telefono Decisore",
  tech_contact_name: "Contatto Tecnico",
  admin_contact_name: "Contatto Amministrativo",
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
  sector: "Settore",
  pec: "PEC",
  sdi: "SDI",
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
    // Try to parse as date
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
  log: AuditLog;
}

const AuditLogItem = ({ log }: AuditLogItemProps) => {
  const [expanded, setExpanded] = useState(false);
  const config = actionConfig[log.action];
  const Icon = config.icon;

  const changedFields = log.changed_fields || [];
  const hasChanges = changedFields.length > 0 && log.action === "UPDATE";

  return (
    <div className="relative pl-8 pb-6 last:pb-0">
      {/* Timeline line */}
      <div className="absolute left-[11px] top-8 bottom-0 w-0.5 bg-border last:hidden" />
      
      {/* Timeline dot */}
      <div className={`absolute left-0 top-1 w-6 h-6 rounded-full flex items-center justify-center ${config.bgColor}`}>
        <Icon className={`h-3 w-3 ${config.color}`} />
      </div>

      <div className="bg-muted/30 rounded-lg p-3 border">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={config.color}>
                {config.label}
              </Badge>
              {hasChanges && (
                <span className="text-xs text-muted-foreground">
                  {changedFields.length} {changedFields.length === 1 ? "campo" : "campi"} modificat{changedFields.length === 1 ? "o" : "i"}
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {format(new Date(log.created_at), "dd MMM yyyy, HH:mm", { locale: it })}
              </span>
              {log.user_email && (
                <span className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {log.user_email}
                </span>
              )}
            </div>
          </div>

          {hasChanges && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>

        {expanded && hasChanges && (
          <div className="mt-3 pt-3 border-t space-y-2">
            {changedFields.map((field) => {
              const oldValue = log.old_data?.[field];
              const newValue = log.new_data?.[field];
              
              return (
                <div key={field} className="text-sm">
                  <span className="font-medium text-foreground">
                    {formatFieldName(field)}:
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-red-600 line-through text-xs">
                      {formatValue(oldValue)}
                    </span>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-green-600 text-xs">
                      {formatValue(newValue)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {log.action === "INSERT" && log.new_data && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 mt-2"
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

        {expanded && log.action === "INSERT" && log.new_data && (
          <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-2 text-xs">
            {Object.entries(log.new_data)
              .filter(([key]) => !["id", "created_at", "updated_at", "company_id"].includes(key))
              .filter(([, value]) => value !== null && value !== "")
              .map(([key, value]) => (
                <div key={key}>
                  <span className="text-muted-foreground">{formatFieldName(key)}:</span>
                  <span className="ml-1 font-medium">{formatValue(value)}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AuditTimeline = ({ 
  logs, 
  isLoading, 
  title = "Cronologia Modifiche",
  maxHeight = "400px"
}: AuditTimelineProps) => {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-6 w-6 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!logs || logs.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-6">
            Nessuna modifica registrata
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          {title}
          <Badge variant="secondary">{logs.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea style={{ maxHeight }}>
          <div className="pr-4">
            {logs.map((log) => (
              <AuditLogItem key={log.id} log={log} />
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
