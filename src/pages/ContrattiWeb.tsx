import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus,
  Search,
  FileSignature,
  Loader2,
  Eye,
  Pencil,
  Trash2,
  Download,
  FileCheck,
  Play,
} from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { cn } from "@/lib/utils";
import {
  useWebsiteContracts,
  useDeleteWebsiteContract,
  useSignWebsiteContract,
  useActivateWebsiteContract,
  CONTRACT_STATUS_CONFIG,
  type WebsiteContract,
} from "@/hooks/useWebsiteContracts";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { downloadWebsiteContractPdf } from "@/lib/websiteContractPdfGenerator";
import { WebsiteContractFormDialog } from "@/components/website/WebsiteContractFormDialog";
import { WebsiteContractDetailSheet } from "@/components/website/WebsiteContractDetailSheet";

export default function ContrattiWeb() {
  const { data: contracts = [], isLoading } = useWebsiteContracts();
  const deleteContract = useDeleteWebsiteContract();
  const signContract = useSignWebsiteContract();
  const activateContract = useActivateWebsiteContract();
  const { currentCompany } = useCompanyContext();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<WebsiteContract | null>(null);
  const [detailContract, setDetailContract] = useState<WebsiteContract | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Filter contracts
  const filteredContracts = useMemo(() => {
    let result = [...contracts];

    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      result = result.filter(
        (c) =>
          c.contract_number.toLowerCase().includes(searchLower) ||
          c.clients?.company_name?.toLowerCase().includes(searchLower)
      );
    }

    if (statusFilter !== "all") {
      result = result.filter((c) => c.status === statusFilter);
    }

    return result;
  }, [contracts, searchTerm, statusFilter]);

  // Stats
  const stats = useMemo(() => {
    const total = contracts.length;
    const active = contracts.filter((c) => c.status === "attivo").length;
    const pending = contracts.filter((c) => c.status === "bozza" || c.status === "inviato").length;
    const totalValue = contracts.reduce((sum, c) => {
      return sum + Number(c.website_price || 0) + Number(c.annual_assistance_price || 0);
    }, 0);
    return { total, active, pending, totalValue };
  }, [contracts]);

  const handleView = (contract: WebsiteContract) => {
    setDetailContract(contract);
    setDetailOpen(true);
  };

  const handleEdit = (contract: WebsiteContract) => {
    setDetailOpen(false);
    setEditingContract(contract);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    if (deleteId) {
      await deleteContract.mutateAsync(deleteId);
      setDeleteId(null);
      setDetailOpen(false);
    }
  };

  const handleSign = async (id: string) => {
    await signContract.mutateAsync(id);
  };

  const handleActivate = async (id: string) => {
    await activateContract.mutateAsync(id);
  };

  const handleDownloadPdf = (contract: WebsiteContract) => {
    downloadWebsiteContractPdf({
      contract,
      companyInfo: {
        name: currentCompany?.name || "CN SOLUTION SRL",
        address: currentCompany?.address || "Via Example, 123 - Napoli",
        vat: currentCompany?.vat_number || "IT12345678901",
        email: currentCompany?.email || "info@example.com",
        pec: currentCompany?.pec || "pec@example.com",
      },
    });
  };

  const handleNewContract = () => {
    setEditingContract(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <FileSignature className="h-6 w-6 md:h-7 md:w-7 text-primary" />
            </div>
            Contratti Siti Web
          </h1>
          <p className="text-muted-foreground mt-1 text-sm md:text-base">
            Gestisci i contratti di sviluppo e assistenza siti web
          </p>
        </div>
        <Button size="lg" className="shadow-lg" onClick={handleNewContract}>
          <Plus className="mr-2 h-5 w-5" />
          Nuovo Contratto
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Totale Contratti
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Contratti Attivi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">{stats.active}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              In Attesa
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">{stats.pending}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Valore Totale
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              €{stats.totalValue.toLocaleString("it-IT")}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca contratto o cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Stato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti gli stati</SelectItem>
                {Object.entries(CONTRACT_STATUS_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Contracts List */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
        </div>
      ) : filteredContracts.length === 0 ? (
        <Card className="py-16">
          <div className="text-center">
            <FileSignature className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium mb-2">Nessun contratto trovato</h3>
            <p className="text-muted-foreground mb-6">
              {searchTerm || statusFilter !== "all"
                ? "Prova a modificare i filtri di ricerca"
                : "Inizia creando il tuo primo contratto"}
            </p>
            {!searchTerm && statusFilter === "all" && (
              <Button onClick={handleNewContract}>
                <Plus className="mr-2 h-4 w-4" />
                Crea Contratto
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contratto</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Valore</TableHead>
                    <TableHead className="text-center">Stato</TableHead>
                    <TableHead className="text-right">Azioni</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContracts.map((contract) => {
                    const statusConfig = CONTRACT_STATUS_CONFIG[contract.status];
                    const totalValue =
                      Number(contract.website_price || 0) +
                      Number(contract.annual_assistance_price || 0);

                    return (
                      <TableRow
                        key={contract.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleView(contract)}
                      >
                        <TableCell>
                          <div className="font-mono text-sm">
                            {contract.contract_number}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {format(new Date(contract.created_at), "dd MMM yyyy", {
                              locale: it,
                            })}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {contract.clients?.company_name || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {contract.contract_type === "sviluppo_assistenza"
                              ? "Sviluppo + Assistenza"
                              : "Solo Assistenza"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          €{totalValue.toLocaleString("it-IT")}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge className={cn("text-xs", statusConfig.color)}>
                            {statusConfig.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div
                            className="flex justify-end gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleView(contract)}
                              title="Visualizza"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => handleDownloadPdf(contract)}
                              title="Scarica PDF"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            {contract.status === "bozza" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleEdit(contract)}
                                title="Modifica"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {contract.status === "inviato" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-blue-600"
                                onClick={() => handleSign(contract.id)}
                                title="Registra Firma"
                              >
                                <FileCheck className="h-4 w-4" />
                              </Button>
                            )}
                            {contract.status === "firmato" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-emerald-600"
                                onClick={() => handleActivate(contract.id)}
                                title="Attiva"
                              >
                                <Play className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y">
              {filteredContracts.map((contract) => {
                const statusConfig = CONTRACT_STATUS_CONFIG[contract.status];
                const totalValue =
                  Number(contract.website_price || 0) +
                  Number(contract.annual_assistance_price || 0);

                return (
                  <div
                    key={contract.id}
                    className="p-4 hover:bg-muted/50 cursor-pointer"
                    onClick={() => handleView(contract)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="font-mono text-sm">
                          {contract.contract_number}
                        </div>
                        <div className="font-medium mt-1">
                          {contract.clients?.company_name || "-"}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {format(new Date(contract.created_at), "dd MMM yyyy", {
                            locale: it,
                          })}
                        </div>
                      </div>
                      <Badge className={cn("text-xs shrink-0", statusConfig.color)}>
                        {statusConfig.label}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t">
                      <span className="font-bold">
                        €{totalValue.toLocaleString("it-IT")}
                      </span>
                      <div
                        className="flex gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleDownloadPdf(contract)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {contract.status === "bozza" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => handleEdit(contract)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Form Dialog */}
      <WebsiteContractFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        contract={editingContract}
      />

      {/* Detail Sheet */}
      <WebsiteContractDetailSheet
        contract={detailContract}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={handleEdit}
        onDelete={(id) => setDeleteId(id)}
        onSign={handleSign}
        onActivate={handleActivate}
        onDownloadPdf={handleDownloadPdf}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina Contratto</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare questo contratto? L'azione non può
              essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
