import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Search, 
  Plus, 
  Download, 
  Building2, 
  Mail, 
  Eye,
  Edit,
  Trash2,
  Loader2,
  Phone,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useClientsPaginated, useClientStatusCounts, type ClientStatus } from "@/hooks/useClients";
import { ClientFormDialog } from "@/components/clienti/ClientFormDialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuthContext } from "@/contexts/AuthContext";
import { useIsCompact } from "@/hooks/use-tablet";
import { useDebounce } from "@/hooks/use-debounce";

const PAGE_SIZE = 50;

const statusConfig: Record<ClientStatus, { bg: string; text: string; dot: string; label: string }> = {
  lead: { bg: "bg-status-lead/10", text: "text-status-lead", dot: "bg-status-lead", label: "Lead" },
  prospect: { bg: "bg-status-prospect/10", text: "text-status-prospect", dot: "bg-status-prospect", label: "Prospect" },
  attivo: { bg: "bg-status-active/10", text: "text-status-active", dot: "bg-status-active", label: "Attivo" },
  sospeso: { bg: "bg-status-suspended/10", text: "text-status-suspended", dot: "bg-status-suspended", label: "Sospeso" },
  cessato: { bg: "bg-status-ceased/10", text: "text-status-ceased", dot: "bg-status-ceased", label: "Cessato" },
};

const Clienti = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<ClientStatus | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [page, setPage] = useState(0);
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  const { employee } = useAuthContext();
  const isCommerciale = employee?.company_role === 'commerciale';

  const debouncedSearch = useDebounce(searchQuery, 500);

  // Reset page when debounced search changes
  useEffect(() => {
    setPage(0);
  }, [debouncedSearch]);

  // Reset page when filters change
  const handleStatusChange = (status: ClientStatus | null) => {
    setSelectedStatus(status);
    setPage(0);
  };

  const { data: result, isLoading } = useClientsPaginated({
    search: debouncedSearch,
    status: selectedStatus,
    page,
    pageSize: PAGE_SIZE,
  });

  const { data: statusCounts } = useClientStatusCounts();

  const clients = result?.data ?? [];
  const totalCount = result?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  if (isLoading && clients.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Filters Bar */}
      <div className="space-y-3">
        {/* Search and Actions Row */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cerca per nome, P.IVA, codice, telefono, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(""); setPage(0); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          
          {!isMobile && (
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4" />
              Esporta
            </Button>
          )}
          <Button variant="accent" size={isMobile ? "icon" : "sm"} onClick={() => navigate("/clienti/nuovo")}>
            <Plus className="w-4 h-4" />
            {!isMobile && <span className="ml-1">Nuovo Cliente</span>}
          </Button>
        </div>
        
      {/* Status Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
          <Button 
            variant={selectedStatus === null ? "default" : "outline"} 
            size="sm"
            onClick={() => handleStatusChange(null)}
            className="shrink-0"
          >
            Tutti
            <Badge variant="secondary" className="ml-1.5 px-1.5 py-0 text-[10px] min-w-[20px] justify-center">
              {statusCounts?.total ?? "…"}
            </Badge>
          </Button>
          {Object.entries(statusConfig).map(([key, config]) => (
            <Button
              key={key}
              variant={selectedStatus === key ? "default" : "outline"}
              size="sm"
              onClick={() => handleStatusChange(key as ClientStatus)}
              className="gap-1.5 shrink-0"
            >
              <span className={cn("w-2 h-2 rounded-full", config.dot)} />
              {config.label}
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px] min-w-[20px] justify-center">
                {statusCounts?.[key as ClientStatus] ?? 0}
              </Badge>
            </Button>
          ))}
        </div>
      </div>

      <ClientFormDialog open={isFormOpen} onOpenChange={setIsFormOpen} />

      {/* Mobile Card List */}
      {isCompact ? (
        <div className="space-y-3">
          {clients.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Nessun cliente trovato
            </div>
          ) : (
            clients.map((client) => (
              <div
                key={client.id}
                onClick={() => navigate(`/clienti/${client.id}`)}
                className="bg-card rounded-xl p-4 shadow-sm border border-border active:bg-muted/50 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {client.erp_external_id && <span className="font-mono text-xs text-muted-foreground mr-1.5">{client.erp_external_id}</span>}
                        {client.company_name}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">
                        {client.decision_maker_name || client.sector || "—"}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant="outline"
                      className={cn(
                        "text-[10px] px-2 py-0.5",
                        statusConfig[client.status].bg,
                        statusConfig[client.status].text
                      )}
                    >
                      {statusConfig[client.status].label}
                    </Badge>
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="bg-popover">
                        <DropdownMenuItem onClick={() => navigate(`/clienti/${client.id}`)}>
                          <Eye className="w-4 h-4 mr-2" />
                          Visualizza
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/clienti/${client.id}`)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Modifica
                        </DropdownMenuItem>
                        {client.decision_maker_phone && (
                          <DropdownMenuItem>
                            <Phone className="w-4 h-4 mr-2" />
                            Chiama
                          </DropdownMenuItem>
                        )}
                        {client.decision_maker_email && (
                          <DropdownMenuItem>
                            <Mail className="w-4 h-4 mr-2" />
                            Email
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem className="text-destructive">
                          <Trash2 className="w-4 h-4 mr-2" />
                          Elimina
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                
                {(client.decision_maker_phone || client.decision_maker_email) && (
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
                    {client.decision_maker_phone && (
                      <Button variant="outline" size="sm" className="flex-1 h-9">
                        <Phone className="w-4 h-4 mr-2" />
                        Chiama
                      </Button>
                    )}
                    {client.decision_maker_email && (
                      <Button variant="outline" size="sm" className="flex-1 h-9">
                        <Mail className="w-4 h-4 mr-2" />
                        Email
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          
          {/* Mobile pagination */}
          <PaginationBar page={page} totalPages={totalPages} totalCount={totalCount} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      ) : (
        /* Desktop Table */
        <div className="bg-card rounded-xl shadow-card overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Codice</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Azienda</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Contatto</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stato</th>
                  <th className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">P.IVA</th>
                  <th className="text-right px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {clients.length === 0 ? (
                    <tr>
                     <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                       Nessun cliente trovato
                     </td>
                   </tr>
                ) : (
                  clients.map((client) => (
                    <tr 
                      key={client.id}
                      onClick={() => navigate(`/clienti/${client.id}`)}
                      className="hover:bg-muted/50 transition-colors group cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono text-sm text-muted-foreground">{client.erp_external_id || "—"}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="font-medium text-foreground group-hover:text-primary transition-colors">
                              {client.company_name}
                            </p>
                            <p className="text-sm text-muted-foreground">{client.sector || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {client.decision_maker_name || "—"}
                          </p>
                          {client.decision_maker_email && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Mail className="w-3 h-3" />
                              {client.decision_maker_email}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
                          statusConfig[client.status].bg,
                          statusConfig[client.status].text
                        )}>
                          <span className={cn("w-1.5 h-1.5 rounded-full", statusConfig[client.status].dot)} />
                          {statusConfig[client.status].label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-foreground">
                          {client.vat_number || "—"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => navigate(`/clienti/${client.id}`)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => navigate(`/clienti/${client.id}`)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          <PaginationBar page={page} totalPages={totalPages} totalCount={totalCount} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};

function PaginationBar({ page, totalPages, totalCount, pageSize, onPageChange }: {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}) {
  const from = page * pageSize + 1;
  const to = Math.min((page + 1) * pageSize, totalCount);

  return (
    <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/30">
      <p className="text-sm text-muted-foreground">
        {totalCount === 0 ? "Nessun risultato" : `${from}–${to} di ${totalCount} clienti`}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="w-4 h-4 mr-1" />
          Precedente
        </Button>
        <span className="text-sm text-muted-foreground px-2">
          {page + 1} / {totalPages}
        </span>
        <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)}>
          Successivo
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  );
}

export default Clienti;
